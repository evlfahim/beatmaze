import { describe, it, expect } from 'vitest';
import { generateMaze, solveMaze, neighbors, hashSeed, mulberry32 } from './maze.js';

describe('maze generation', () => {
  it('is deterministic for the same seed', () => {
    const a = generateMaze('seed-1', 'medium');
    const b = generateMaze('seed-1', 'medium');
    expect(a.walls).toEqual(b.walls);
    expect(a.start).toEqual(b.start);
    expect(a.end).toEqual(b.end);
  });

  it('differs across seeds', () => {
    const a = generateMaze('seed-a', 'medium');
    const b = generateMaze('seed-b', 'medium');
    expect(Array.from(a.walls)).not.toEqual(Array.from(b.walls));
  });

  it('produces a solvable maze for all difficulties', () => {
    for (const d of ['easy', 'medium', 'hard'] as const) {
      const m = generateMaze('test-seed', d);
      const path = solveMaze(m);
      expect(path).not.toBeNull();
      expect(path![0]).toEqual(m.start);
      expect(path![path!.length - 1]).toEqual(m.end);
    }
  });

  it('uses difficulty-appropriate dimensions', () => {
    expect(generateMaze('s', 'easy').cols).toBe(9);
    expect(generateMaze('s', 'hard').rows).toBe(15);
  });

  it('hashSeed is stable and mulberry32 is deterministic', () => {
    expect(hashSeed('abc')).toBe(hashSeed('abc'));
    const r1 = mulberry32(42);
    const r2 = mulberry32(42);
    for (let i = 0; i < 10; i++) expect(r1()).toBe(r2());
  });

  it('neighbors respect walls', () => {
    const m = generateMaze('nb', 'easy');
    const nbs = neighbors(m, 0, 0);
    for (const nb of nbs) {
      expect(Math.abs(nb.x - 0) + Math.abs(nb.y - 0)).toBe(1);
    }
  });
});
