// Beat-synced reveal rules. Pure TypeScript, no DOM/audio deps.

import type { Maze } from './maze.js';

export interface Pulse {
  index: number;
  timeMs: number;
}

export interface RevealWindow {
  pulseIndex: number;
  startMs: number;
  endMs: number;
  active: boolean;
  progress: number; // 0..1 through the window
}

// Beat period in ms for a given BPM
export function beatIntervalMs(bpm: number): number {
  if (bpm <= 0) throw new Error('bpm must be > 0');
  return 60000 / bpm;
}

// Schedule of pulse times starting at startMs
export function pulseTimes(bpm: number, count: number, startMs = 0): Pulse[] {
  const interval = beatIntervalMs(bpm);
  const out: Pulse[] = [];
  for (let i = 0; i < count; i++) out.push({ index: i, timeMs: startMs + i * interval });
  return out;
}

// Window for the pulse nearest to (or at) timeMs.
// A pulse "reveals" for windowMs after its beat.
export function revealWindow(timeMs: number, bpm: number, windowMs: number, startMs = 0): RevealWindow {
  const interval = beatIntervalMs(bpm);
  const rel = timeMs - startMs;
  if (rel < 0) {
    return { pulseIndex: -1, startMs: startMs, endMs: startMs + windowMs, active: false, progress: 0 };
  }
  const idx = Math.floor(rel / interval);
  const startMsT = startMs + idx * interval;
  const endMs = startMsT + windowMs;
  const active = timeMs >= startMsT && timeMs < endMs;
  const progress = active ? (timeMs - startMsT) / windowMs : timeMs < startMsT ? 0 : 1;
  return {
    pulseIndex: idx,
    startMs: startMsT,
    endMs,
    active,
    progress: Math.max(0, Math.min(1, progress)),
  };
}

// True if timeMs falls inside the reveal window of pulse index i
export function isInRevealWindow(timeMs: number, pulse: Pulse, windowMs: number): boolean {
  return timeMs >= pulse.timeMs && timeMs < pulse.timeMs + windowMs;
}

// Cells within Manhattan distance radius of (x,y), clamped to maze bounds
export function visibleCells(maze: Maze, x: number, y: number, radius: number): Array<{ x: number; y: number }> {
  const out: Array<{ x: number; y: number }> = [];
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (Math.abs(dx) + Math.abs(dy) > radius) continue;
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
      out.push({ x: nx, y: ny });
    }
  }
  return out;
}

// Revealed cells at timeMs: cells within radius of player during an active window
export function revealedCells(
  maze: Maze,
  player: { x: number; y: number },
  timeMs: number,
  bpm: number,
  windowMs: number,
  radius: number,
  startMs = 0,
): Array<{ x: number; y: number }> {
  const win = revealWindow(timeMs, bpm, windowMs, startMs);
  if (!win.active) return [];
  return visibleCells(maze, player.x, player.y, radius);
}

// Pulse phase 0..1 within the current beat (for animation)
export function beatPhase(timeMs: number, bpm: number, startMs = 0): number {
  const interval = beatIntervalMs(bpm);
  const rel = timeMs - startMs;
  if (rel < 0) return 0;
  return (rel % interval) / interval;
}
