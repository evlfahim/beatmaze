// Beat scheduler logic. Pure TypeScript, no DOM/audio deps.

export interface BeatSchedulerOptions {
  bpm: number;
  startMs?: number;
}

// Pure beat-time scheduler: computes beat times and mute state.
// The UI layer feeds it a clock and an audio sink.
export class BeatScheduler {
  bpm: number;
  startMs: number;
  muted: boolean;

  constructor(opts: BeatSchedulerOptions) {
    if (opts.bpm <= 0) throw new Error('bpm must be > 0');
    this.bpm = opts.bpm;
    this.startMs = opts.startMs ?? 0;
    this.muted = false;
  }

  get intervalMs(): number {
    return 60000 / this.bpm;
  }

  setBpm(bpm: number): void {
    if (bpm <= 0) throw new Error('bpm must be > 0');
    this.bpm = bpm;
  }

  setStartMs(startMs: number): void {
    this.startMs = startMs;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  beatTime(index: number): number {
    return this.startMs + index * this.intervalMs;
  }

  // Next beat index at or after timeMs
  nextBeatIndex(timeMs: number): number {
    const rel = timeMs - this.startMs;
    if (rel <= 0) return 0;
    return Math.ceil(rel / this.intervalMs - 1e-9);
  }

  // Beats in [fromMs, toMs)
  beatsBetween(fromMs: number, toMs: number): number[] {
    const out: number[] = [];
    let i = this.nextBeatIndex(fromMs);
    while (this.beatTime(i) < toMs) {
      if (this.beatTime(i) >= fromMs) out.push(this.beatTime(i));
      i++;
    }
    return out;
  }

  // Beats due in the lookahead window [nowMs, nowMs + lookaheadMs)
  dueBeats(nowMs: number, lookaheadMs: number): number[] {
    return this.beatsBetween(nowMs, nowMs + lookaheadMs);
  }
}
