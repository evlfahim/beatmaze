import { describe, it, expect } from 'vitest';
import {
  gradeTiming, comboMultiplier, scoreHit, initialScoreState, applyHit,
  xpForLevel, applyXp, PERFECT_MS, GOOD_MS, XP_PER_LEVEL,
} from './scoring.js';

describe('gradeTiming', () => {
  it('grades perfect within PERFECT_MS', () => {
    expect(gradeTiming(0)).toBe('perfect');
    expect(gradeTiming(PERFECT_MS)).toBe('perfect');
    expect(gradeTiming(-PERFECT_MS)).toBe('perfect');
  });
  it('grades good within GOOD_MS', () => {
    expect(gradeTiming(PERFECT_MS + 1)).toBe('good');
    expect(gradeTiming(GOOD_MS)).toBe('good');
  });
  it('grades miss beyond GOOD_MS', () => {
    expect(gradeTiming(GOOD_MS + 1)).toBe('miss');
    expect(gradeTiming(500)).toBe('miss');
  });
});

describe('comboMultiplier', () => {
  it('is 1x at combo 0', () => expect(comboMultiplier(0)).toBe(1));
  it('increases every 10 combo', () => {
    expect(comboMultiplier(10)).toBe(1.5);
    expect(comboMultiplier(20)).toBe(2);
  });
  it('caps at 5x', () => expect(comboMultiplier(100)).toBe(5));
});

describe('scoreHit', () => {
  it('awards base points scaled by multiplier', () => {
    expect(scoreHit(0, 0).points).toBe(100);
    expect(scoreHit(0, 10).points).toBe(150);
    expect(scoreHit(100, 0).points).toBe(50);
    expect(scoreHit(200, 0).points).toBe(0);
  });
});

describe('applyHit', () => {
  it('increments combo and score on good hit', () => {
    const { state, result } = applyHit(initialScoreState(), 10);
    expect(result.grade).toBe('perfect');
    expect(state.combo).toBe(1);
    expect(state.score).toBe(100);
    expect(state.perfects).toBe(1);
  });
  it('resets combo on miss', () => {
    let s = initialScoreState();
    s = applyHit(s, 0).state;
    s = applyHit(s, 0).state;
    s = applyHit(s, 500).state;
    expect(s.combo).toBe(0);
    expect(s.misses).toBe(1);
    expect(s.maxCombo).toBe(2);
  });
  it('levels up when xp threshold reached', () => {
    let s = initialScoreState();
    for (let i = 0; i < 11; i++) s = applyHit(s, 0).state;
    expect(s.level).toBeGreaterThan(1);
  });
});

describe('xpForLevel / applyXp', () => {
  it('scales requirement with level', () => {
    expect(xpForLevel(1)).toBe(XP_PER_LEVEL);
    expect(xpForLevel(2)).toBe(XP_PER_LEVEL + 250);
  });
  it('applyXp levels up and carries remainder', () => {
    const s = applyXp(initialScoreState(), XP_PER_LEVEL + 100);
    expect(s.level).toBe(2);
    expect(s.xp).toBe(100);
  });
});
