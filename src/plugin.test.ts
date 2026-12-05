import { describe, it, expect } from 'vitest';
import * as plugin from './plugin';

describe('plugin entry point', () => {
  it('exports the core API', () => {
    expect(typeof plugin.generateMaze).toBe('function');
    expect(typeof plugin.neighbors).toBe('function');
    expect(typeof plugin.solveMaze).toBe('function');
    expect(typeof plugin.beatIntervalMs).toBe('function');
    expect(typeof plugin.revealedCells).toBe('function');
    expect(typeof plugin.initialScoreState).toBe('function');
    expect(typeof plugin.applyHit).toBe('function');
    expect(typeof plugin.BeatScheduler).toBe('function');
    expect(typeof plugin.loadBest).toBe('function');
    expect(typeof plugin.saveBest).toBe('function');
  });

  it('exposes constants and types', () => {
    expect(plugin.DIFFICULTY_SIZE.easy.cols).toBeGreaterThan(0);
    expect(plugin.PERFECT_MS).toBeGreaterThan(0);
    expect(plugin.XP_PER_LEVEL).toBeGreaterThan(0);
  });
});
