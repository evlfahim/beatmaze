import { describe, it, expect } from 'vitest';
import { BeatMazePlugin } from './adapter';

describe('BeatMazePlugin adapter', () => {
  it('generates a solvable maze and exposes state', () => {
    const p = new BeatMazePlugin({ seed: 'demo', difficulty: 'easy' });
    expect(p.maze.cols).toBeGreaterThan(0);
    expect(p.solution()).not.toBeNull();
    expect(p.scoreState.score).toBe(0);
    expect(p.intervalMs).toBeCloseTo(600);
  });

  it('moves, hits, and saves best with injected storage', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
    const p = new BeatMazePlugin({ seed: 'demo', difficulty: 'easy', storage });
    const r = p.hit(10);
    expect(r.grade).toBe('perfect');
    expect(p.scoreState.score).toBeGreaterThan(0);
    const best = p.saveBest(123);
    expect(best?.score).toBeGreaterThan(0);
    expect(store.size).toBe(1);
  });
});

describe('BeatMazePlugin move() grading', () => {
  it('grades timing and updates score when timeMs is provided', () => {
    const p = new BeatMazePlugin({ seed: 'demo', difficulty: 'easy', bpm: 100 });
    p.setStartMs(1000);
    // try each direction until one moves
    let moved = false;
    for (const d of ['N','E','S','W'] as const) {
      if (p.move(d, 1000)) { moved = true; break; }
    }
    expect(moved).toBe(true);
    expect(p.scoreState.score).toBeGreaterThan(0);
    expect(p.scoreState.perfects + p.scoreState.goods).toBeGreaterThan(0);
  });

  it('does not grade when timeMs is omitted', () => {
    const p = new BeatMazePlugin({ seed: 'demo', difficulty: 'easy' });
    for (const d of ['N','E','S','W'] as const) {
      if (p.move(d)) break;
    }
    expect(p.scoreState.score).toBe(0);
  });
});

describe('clock consistency', () => {
  it('reveals cells when startMs is passed via constructor', () => {
    const p = new BeatMazePlugin({ seed: 'demo', difficulty: 'easy', bpm: 100, startMs: 1000 });
    // at exactly the beat, reveal window is active
    const cells = p.reveal(1000, 300, 2);
    expect(cells.length).toBeGreaterThan(0);
  });

  it('reveals nothing before the beat clock origin', () => {
    const p = new BeatMazePlugin({ seed: 'demo', difficulty: 'easy', bpm: 100, startMs: 1000 });
    expect(p.reveal(500, 300, 2)).toEqual([]);
  });
});
