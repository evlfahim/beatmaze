// WebAudio beat sink. Thin layer over core BeatScheduler; no core logic here.
import { BeatScheduler } from '../core/audio';

export interface BeatSink {
  start(): void;
  stop(): void;
  setMuted(muted: boolean): void;
  setBpm(bpm: number): void;
  readonly muted: boolean;
  available: boolean;
}

// No-audio fallback: scheduler still runs, nothing is played.
export class NullBeatSink implements BeatSink {
  muted = false;
  readonly available = false;
  scheduler: BeatScheduler;
  constructor(scheduler: BeatScheduler) { this.scheduler = scheduler; }
  start(): void {}
  stop(): void {}
  setMuted(m: boolean): void { this.muted = m; this.scheduler.setMuted(m); }
  setBpm(bpm: number): void { this.scheduler.setBpm(bpm); }
}

// WebAudio-backed sink with lookahead scheduling (latency-safe).
export interface WebAudioBeatSinkOptions {
  // Host-provided clock (same clock used for reveal/move/scheduler). Defaults to the audio clock.
  nowMs?: () => number;
}

export class WebAudioBeatSink implements BeatSink {
  muted = false;
  available: boolean;
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private nextIndex = 0;
  private lookaheadMs = 120;
  private timerMs = 40;
  private master: GainNode | null = null;
  private nowMs: () => number;

  scheduler: BeatScheduler;
  constructor(scheduler: BeatScheduler, opts: WebAudioBeatSinkOptions = {}) {
    this.scheduler = scheduler;
    this.nowMs = opts.nowMs ?? (() => (this.ctx ? this.ctx.currentTime * 1000 : 0));
    const Ctor = typeof window !== 'undefined'
      ? (window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext)
      : undefined;
    this.available = typeof Ctor === 'function';
    if (this.available) {
      try {
        this.ctx = new Ctor!();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.5;
        this.master.connect(this.ctx.destination);
      } catch {
        this.ctx = null;
        this.master = null;
        this.available = false;
      }
    }
  }

  start(): void {
    if (!this.ctx) {
      const Ctor = typeof window !== 'undefined'
        ? (window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext)
        : undefined;
      if (typeof Ctor !== 'function') { this.available = false; return; }
      try {
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.5;
        this.master.connect(this.ctx.destination);
      } catch {
        this.ctx = null;
        this.master = null;
        this.available = false;
        return;
      }
    }
    this.available = true;
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    // Do NOT override scheduler.startMs here: the host owns the beat clock origin.
    this.nextIndex = 0;
    this.stopTimer();
    this.timer = window.setInterval(() => this.tick(), this.timerMs);
  }

  stop(): void {
    this.stopTimer();
    if (this.ctx) {
      if (this.ctx.state !== 'closed') void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.master = null;
    this.available = false;
  }

  setMuted(m: boolean): void {
    this.muted = m;
    this.scheduler.setMuted(m);
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.5, this.ctx.currentTime, 0.01);
  }

  setBpm(bpm: number): void {
    this.scheduler.setBpm(bpm);
  }

  private stopTimer(): void {
    if (this.timer !== null) { window.clearInterval(this.timer); this.timer = null; }
  }

  private tick(): void {
    if (!this.ctx) return;
    const nowMs = this.nowMs();
    const horizon = nowMs + this.lookaheadMs;
    while (true) {
      const t = this.scheduler.beatTime(this.nextIndex);
      if (t >= horizon) break;
      if (t >= nowMs - 1) this.scheduleNote(t);
      this.nextIndex++;
    }
  }

  private scheduleNote(beatMs: number): void {
    if (!this.ctx || !this.master) return;
    // Convert host-clock beat time to audio-clock time
    const t = this.ctx.currentTime + (beatMs - this.nowMs()) / 1000;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 440;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.6, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.2);
  }
}
