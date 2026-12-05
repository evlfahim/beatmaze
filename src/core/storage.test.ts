import { describe, it, expect } from 'vitest';
import { loadBest, saveBest, bestKey, type StorageLike } from './storage.js';

function memStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => (data.has(k) ? data.get(k)! : null),
    setItem: (k, v) => { data.set(k, v); },
    removeItem: (k) => { data.delete(k); },
  };
}

describe('storage', () => {
  it('returns null when no best exists', () => {
    expect(loadBest(memStorage(), 's', 'easy')).toBeNull();
  });

  it('saves and loads a best score', () => {
    const s = memStorage();
    saveBest(s, 'seed1', 'medium', { score: 500, combo: 12, moves: 30 }, 1234);
    const best = loadBest(s, 'seed1', 'medium');
    expect(best).toMatchObject({ score: 500, combo: 12, moves: 30, seed: 'seed1', difficulty: 'medium', updatedAt: 1234 });
  });

  it('keeps the higher score and reports improvement', () => {
    const s = memStorage();
    const first = saveBest(s, 'seed1', 'easy', { score: 100, combo: 2, moves: 10 }, 1);
    expect(first.improved).toBe(true);
    const second = saveBest(s, 'seed1', 'easy', { score: 50, combo: 1, moves: 5 }, 2);
    expect(second.improved).toBe(false);
    expect(second.best.score).toBe(100);
    const third = saveBest(s, 'seed1', 'easy', { score: 250, combo: 4, moves: 8 }, 3);
    expect(third.improved).toBe(true);
    expect(third.best.score).toBe(250);
  });

  it('keys bests by seed and difficulty', () => {
    const s = memStorage();
    saveBest(s, 'a', 'easy', { score: 10, combo: 1, moves: 1 });
    saveBest(s, 'a', 'hard', { score: 20, combo: 1, moves: 1 });
    saveBest(s, 'b', 'easy', { score: 30, combo: 1, moves: 1 });
    expect(loadBest(s, 'a', 'easy')!.score).toBe(10);
    expect(loadBest(s, 'a', 'hard')!.score).toBe(20);
    expect(loadBest(s, 'b', 'easy')!.score).toBe(30);
    expect(bestKey('a', 'easy')).not.toBe(bestKey('a', 'hard'));
  });

  it('returns null on corrupt JSON', () => {
    const s = memStorage();
    s.setItem(bestKey('x', 'easy'), 'not json{');
    expect(loadBest(s, 'x', 'easy')).toBeNull();
  });

  it('returns null on invalid shape', () => {
    const s = memStorage();
    s.setItem(bestKey('x', 'easy'), JSON.stringify({ score: 'lots' }));
    expect(loadBest(s, 'x', 'easy')).toBeNull();
  });

  it('does not throw when storage throws', () => {
    const throwing: StorageLike = {
      getItem: () => { throw new Error('denied'); },
      setItem: () => { throw new Error('denied'); },
      removeItem: () => {},
    };
    expect(loadBest(throwing, 'a', 'easy')).toBeNull();
    expect(() => saveBest(throwing, 'a', 'easy', { score: 1, combo: 1, moves: 1 })).not.toThrow();
  });
});
