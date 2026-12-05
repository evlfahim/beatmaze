import { describe, it, expect } from 'vitest';
import { BeatScheduler } from './audio.js';

describe('BeatScheduler', () => {
  it('computes interval from bpm', () => {
    const s = new BeatScheduler({ bpm: 120 });
    expect(s.intervalMs).toBe(500);
  });

  it('throws on non-positive bpm', () => {
    expect(() => new BeatScheduler({ bpm: 0 })).toThrow();
  });

  it('computes beat times', () => {
    const s = new BeatScheduler({ bpm: 60, startMs: 1000 });
    expect(s.beatTime(0)).toBe(1000);
    expect(s.beatTime(3)).toBe(4000);
  });

  it('finds next beat index', () => {
    const s = new BeatScheduler({ bpm: 60, startMs: 0 });
    expect(s.nextBeatIndex(0)).toBe(0);
    expect(s.nextBeatIndex(500)).toBe(1);
    expect(s.nextBeatIndex(1000)).toBe(1);
  });

  it('lists beats between times', () => {
    const s = new BeatScheduler({ bpm: 60, startMs: 0 });
    expect(s.beatsBetween(0, 2500)).toEqual([0, 1000, 2000]);
  });

  it('lists due beats in lookahead window', () => {
    const s = new BeatScheduler({ bpm: 60, startMs: 0 });
    expect(s.dueBeats(500, 1500)).toEqual([1000]);
  });

  it('toggles mute', () => {
    const s = new BeatScheduler({ bpm: 100 });
    expect(s.muted).toBe(false);
    expect(s.toggleMute()).toBe(true);
    expect(s.muted).toBe(true);
    expect(s.toggleMute()).toBe(false);
  });

  it('setBpm validates and updates', () => {
    const s = new BeatScheduler({ bpm: 100 });
    expect(() => s.setBpm(0)).toThrow();
    s.setBpm(120);
    expect(s.intervalMs).toBe(500);
  });
});
