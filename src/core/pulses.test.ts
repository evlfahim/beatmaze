import { describe, it, expect } from 'vitest';
import { generateMaze } from './maze.js';
import {
  beatIntervalMs,
  pulseTimes,
  revealWindow,
  isInRevealWindow,
  visibleCells,
  revealedCells,
  beatPhase,
} from './pulses.js';

describe('beatIntervalMs', () => {
  it('computes interval from bpm', () => {
    expect(beatIntervalMs(120)).toBeCloseTo(500);
    expect(beatIntervalMs(60)).toBeCloseTo(1000);
  });
  it('throws on non-positive bpm', () => {
    expect(() => beatIntervalMs(0)).toThrow();
  });
});

describe('pulseTimes', () => {
  it('schedules evenly spaced pulses', () => {
    const pulses = pulseTimes(120, 4, 100);
    expect(pulses.map(p => p.timeMs)).toEqual([100, 600, 1100, 1600]);
    expect(pulses.map(p => p.index)).toEqual([0, 1, 2, 3]);
  });
});

describe('revealWindow', () => {
  it('is active right after a beat', () => {
    const w = revealWindow(100, 120, 300, 0);
    expect(w.active).toBe(true);
    expect(w.pulseIndex).toBe(0);
    expect(w.progress).toBeCloseTo(100 / 300);
  });
  it('is inactive after the window closes', () => {
    const w = revealWindow(450, 120, 300, 0);
    expect(w.active).toBe(false);
    expect(w.progress).toBe(1);
  });
  it('clamps progress', () => {
    const w = revealWindow(-50, 120, 300, 0);
    expect(w.progress).toBe(0);
  });
});

describe('isInRevealWindow', () => {
  it('checks window membership', () => {
    const p = { index: 0, timeMs: 100 };
    expect(isInRevealWindow(150, p, 100)).toBe(true);
    expect(isInRevealWindow(200, p, 100)).toBe(false);
    expect(isInRevealWindow(100, p, 100)).toBe(true);
  });
});

describe('visibleCells', () => {
  it('returns diamond-shaped cells clamped to bounds', () => {
    const maze = generateMaze('t', 'easy');
    const cells = visibleCells(maze, 0, 0, 2);
    expect(cells.length).toBeGreaterThan(0);
    for (const c of cells) {
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.y).toBeGreaterThanOrEqual(0);
      expect(Math.abs(c.x - 0) + Math.abs(c.y - 0)).toBeLessThanOrEqual(2);
    }
  });
});

describe('revealedCells', () => {
  it('returns cells only during active window', () => {
    const maze = generateMaze('t', 'easy');
    const player = { x: 1, y: 1 };
    const active = revealedCells(maze, player, 100, 120, 300, 1, 0);
    const inactive = revealedCells(maze, player, 1400, 120, 300, 1, 0);
    expect(active.length).toBeGreaterThan(0);
    expect(inactive).toEqual([]);
  });
});

describe('beatPhase', () => {
  it('cycles 0..1 within a beat', () => {
    expect(beatPhase(0, 120, 0)).toBe(0);
    expect(beatPhase(250, 120, 0)).toBeCloseTo(0.5);
    expect(beatPhase(500, 120, 0)).toBeCloseTo(0);
  });
  it('returns 0 before start', () => {
    expect(beatPhase(-10, 120, 0)).toBe(0);
  });
});
