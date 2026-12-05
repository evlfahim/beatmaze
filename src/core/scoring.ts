// Timing accuracy, combo, and level progression. Pure TypeScript.

export type TimingGrade = 'perfect' | 'good' | 'miss';

export interface TimingResult {
  grade: TimingGrade;
  deltaMs: number;
  points: number;
}

export interface ScoreState {
  score: number;
  combo: number;
  maxCombo: number;
  perfects: number;
  goods: number;
  misses: number;
  level: number;
  xp: number; // xp toward next level
}

export const PERFECT_MS = 60;
export const GOOD_MS = 140;
export const BASE_POINTS: Record<TimingGrade, number> = { perfect: 100, good: 50, miss: 0 };
export const XP_PER_LEVEL = 1000;

// Grade a hit by absolute timing delta from the beat
export function gradeTiming(deltaMs: number): TimingGrade {
  const d = Math.abs(deltaMs);
  if (d <= PERFECT_MS) return 'perfect';
  if (d <= GOOD_MS) return 'good';
  return 'miss';
}

// Combo multiplier: 1 + floor(combo/10)*0.5, capped at 5x
export function comboMultiplier(combo: number): number {
  const mult = 1 + Math.floor(Math.max(0, combo) / 10) * 0.5;
  return Math.min(5, mult);
}

export function scoreHit(deltaMs: number, combo: number): TimingResult {
  const grade = gradeTiming(deltaMs);
  const base = BASE_POINTS[grade];
  const points = Math.round(base * comboMultiplier(combo));
  return { grade, deltaMs, points };
}

export function initialScoreState(): ScoreState {
  return { score: 0, combo: 0, maxCombo: 0, perfects: 0, goods: 0, misses: 0, level: 1, xp: 0 };
}

// Apply a hit to the state; returns a new state (immutable)
export function applyHit(state: ScoreState, deltaMs: number): { state: ScoreState; result: TimingResult } {
  const result = scoreHit(deltaMs, state.combo);
  const next: ScoreState = { ...state };
  if (result.grade === 'miss') {
    next.combo = 0;
    next.misses++;
  } else {
    next.combo++;
    next.maxCombo = Math.max(next.maxCombo, next.combo);
    if (result.grade === 'perfect') next.perfects++;
    else next.goods++;
  }
  next.score += result.points;
  next.xp += result.points;
  while (next.xp >= xpForLevel(next.level)) {
    next.xp -= xpForLevel(next.level);
    next.level++;
  }
  return { state: next, result };
}

// Level progression: xp needed for next level
export function xpForLevel(level: number): number {
  return XP_PER_LEVEL + (level - 1) * 250;
}

// Progression helper: apply xp with scaling requirement
export function applyXp(state: ScoreState, xp: number): ScoreState {
  const next = { ...state, xp: state.xp + xp };
  while (next.xp >= xpForLevel(next.level)) {
    next.xp -= xpForLevel(next.level);
    next.level++;
  }
  return next;
}
