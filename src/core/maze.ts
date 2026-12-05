// Seeded maze generation. Pure TypeScript, no DOM/audio deps.

export interface Maze {
  cols: number;
  rows: number;
  // cells[y][x] = 0 open, 1 wall? Use walls bitmask instead.
  walls: Uint8Array; // per-cell bitmask: N=1,E=2,S=4,W=8
  start: { x: number; y: number };
  end: { x: number; y: number };
  seed: number;
}

export type Difficulty = 'easy' | 'medium' | 'hard';

export const DIFFICULTY_SIZE: Record<Difficulty, { cols: number; rows: number }> = {
  easy: { cols: 9, rows: 7 },
  medium: { cols: 13, rows: 11 },
  hard: { cols: 17, rows: 15 },
};

// mulberry32: small deterministic PRNG
export function hashSeed(seed: string | number): number {
  if (typeof seed === 'number') return seed >>> 0;
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const N = 1, E = 2, S = 4, W = 8;

export function generateMaze(seed: string | number, difficulty: Difficulty = 'medium'): Maze {
  const { cols, rows } = DIFFICULTY_SIZE[difficulty];
  const s = hashSeed(seed);
  const rand = mulberry32(s);
  const walls = new Uint8Array(cols * rows);
  for (let i = 0; i < walls.length; i++) walls[i] = N | E | S | W;

  const idx = (x: number, y: number) => y * cols + x;
  const visited = new Uint8Array(cols * rows);
  const stack: Array<[number, number]> = [[0, 0]];
  visited[idx(0, 0)] = 1;

  while (stack.length > 0) {
    const [cx, cy] = stack[stack.length - 1];
    const neighbors: Array<{ x: number; y: number; dir: number; opp: number }> = [];
    if (cy > 0 && !visited[idx(cx, cy - 1)]) neighbors.push({ x: cx, y: cy - 1, dir: N, opp: S });
    if (cx < cols - 1 && !visited[idx(cx + 1, cy)]) neighbors.push({ x: cx + 1, y: cy, dir: E, opp: W });
    if (cy < rows - 1 && !visited[idx(cx, cy + 1)]) neighbors.push({ x: cx, y: cy + 1, dir: S, opp: N });
    if (cx > 0 && !visited[idx(cx - 1, cy)]) neighbors.push({ x: cx - 1, y: cy, dir: W, opp: E });

    if (neighbors.length === 0) {
      stack.pop();
      continue;
    }
    const pick = neighbors[Math.floor(rand() * neighbors.length)];
    walls[idx(cx, cy)] &= ~pick.dir;
    walls[idx(pick.x, pick.y)] &= ~pick.opp;
    visited[idx(pick.x, pick.y)] = 1;
    stack.push([pick.x, pick.y]);
  }

  // Remove a few extra walls to create loops (more on hard)
  const extra = difficulty === 'easy' ? 2 : difficulty === 'medium' ? 5 : 9;
  for (let i = 0; i < extra; i++) {
    const x = Math.floor(rand() * cols);
    const y = Math.floor(rand() * rows);
    const dir = rand() < 0.5 ? 'h' : 'v';
    if (dir === 'h' && x < cols - 1) {
      walls[idx(x, y)] &= ~E;
      walls[idx(x + 1, y)] &= ~W;
    } else if (dir === 'v' && y < rows - 1) {
      walls[idx(x, y)] &= ~S;
      walls[idx(x, y + 1)] &= ~N;
    }
  }

  return {
    cols,
    rows,
    walls,
    start: { x: 0, y: 0 },
    end: { x: cols - 1, y: rows - 1 },
    seed: s,
  };
}

export function hasWall(maze: Maze, x: number, y: number, dir: 'N' | 'E' | 'S' | 'W'): boolean {
  const bit = dir === 'N' ? N : dir === 'E' ? E : dir === 'S' ? S : W;
  return (maze.walls[y * maze.cols + x] & bit) !== 0;
}

export function neighbors(maze: Maze, x: number, y: number): Array<{ x: number; y: number; dir: 'N' | 'E' | 'S' | 'W' }> {
  const out: Array<{ x: number; y: number; dir: 'N' | 'E' | 'S' | 'W' }> = [];
  if (y > 0 && !hasWall(maze, x, y, 'N')) out.push({ x, y: y - 1, dir: 'N' });
  if (x < maze.cols - 1 && !hasWall(maze, x, y, 'E')) out.push({ x: x + 1, y, dir: 'E' });
  if (y < maze.rows - 1 && !hasWall(maze, x, y, 'S')) out.push({ x, y: y + 1, dir: 'S' });
  if (x > 0 && !hasWall(maze, x, y, 'W')) out.push({ x: x - 1, y, dir: 'W' });
  return out;
}

// BFS shortest path from start to end; returns list of cells or null
export function solveMaze(maze: Maze): Array<{ x: number; y: number }> | null {
  const key = (x: number, y: number) => y * maze.cols + x;
  const prev = new Map<number, number>();
  const seen = new Set<number>([key(maze.start.x, maze.start.y)]);
  const queue: Array<{ x: number; y: number }> = [{ ...maze.start }];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.x === maze.end.x && cur.y === maze.end.y) {
      const path: Array<{ x: number; y: number }> = [];
      let k = key(cur.x, cur.y);
      let node = cur;
      while (true) {
        path.push(node);
        const p = prev.get(k);
        if (p === undefined) break;
        node = { x: p % maze.cols, y: Math.floor(p / maze.cols) };
        k = p;
      }
      return path.reverse();
    }
    for (const nb of neighbors(maze, cur.x, cur.y)) {
      const k = key(nb.x, nb.y);
      if (!seen.has(k)) {
        seen.add(k);
        prev.set(k, key(cur.x, cur.y));
        queue.push({ x: nb.x, y: nb.y });
      }
    }
  }
  return null;
}
