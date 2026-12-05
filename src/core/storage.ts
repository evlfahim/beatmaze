// Local best-score persistence. Pure TypeScript; storage injected (no DOM deps).

export interface BestScore {
  score: number;
  combo: number;
  moves: number;
  seed: string;
  difficulty: string;
  updatedAt: number;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const STORAGE_PREFIX = 'beatmaze:best:';

export function bestKey(seed: string, difficulty: string): string {
  return `${STORAGE_PREFIX}${difficulty}:${seed}`;
}

export function loadBest(storage: StorageLike, seed: string, difficulty: string): BestScore | null {
  try {
    const raw = storage.getItem(bestKey(seed, difficulty));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BestScore>;
    if (typeof parsed.score !== 'number' || !isFinite(parsed.score)) return null;
    return {
      score: parsed.score,
      combo: typeof parsed.combo === 'number' ? parsed.combo : 0,
      moves: typeof parsed.moves === 'number' ? parsed.moves : 0,
      seed: typeof parsed.seed === 'string' ? parsed.seed : seed,
      difficulty: typeof parsed.difficulty === 'string' ? parsed.difficulty : difficulty,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0,
    };
  } catch {
    return null;
  }
}

// Returns the best score (existing or new) and whether it improved.
export function saveBest(
  storage: StorageLike,
  seed: string,
  difficulty: string,
  entry: { score: number; combo: number; moves: number },
  now = Date.now(),
): { best: BestScore; improved: boolean } {
  const prev = loadBest(storage, seed, difficulty);
  const improved = !prev || entry.score > prev.score;
  const best: BestScore = improved
    ? { score: entry.score, combo: entry.combo, moves: entry.moves, seed, difficulty, updatedAt: now }
    : prev;
  try {
    storage.setItem(bestKey(seed, difficulty), JSON.stringify(best));
  } catch {
    // storage full/unavailable — non-fatal
  }
  return { best, improved };
}
