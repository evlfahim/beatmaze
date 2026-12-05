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
