// Minimal plugin adapter example: wraps the pure BeatMaze core for embedding
// in a host app (browser page, Electron shell, Sentry workshop plugin).
// No DOM or audio dependencies — the host injects clock/storage.
import {
  generateMaze,
  neighbors,
  solveMaze,
  beatIntervalMs,
  revealedCells,
  initialScoreState,
  applyHit,
  BeatScheduler,
  saveBest,
  type Difficulty,
  type Maze,
  type ScoreState,
  type StorageLike,
  type BestScore,
} from '../src/plugin.js';

export interface BeatMazePluginOptions {
  seed: string;
  difficulty: Difficulty;
  bpm?: number;
  storage?: StorageLike | null;
  // Beat clock origin in the host's timeMs units. If omitted, the host must call setStartMs()
  // before calling move()/reveal()/hit() with host-clock times.
  startMs?: number;
}

export class BeatMazePlugin {
  readonly maze: Maze;
  readonly bpm: number;
  readonly scheduler: BeatScheduler;
  private score: ScoreState = initialScoreState();
  private player: { x: number; y: number };
  private moves = 0;
  private storage: StorageLike | null;
  private seedStr: string;
  private difficulty: Difficulty;

  constructor(opts: BeatMazePluginOptions) {
    this.seedStr = String(opts.seed);
    this.difficulty = opts.difficulty;
    this.maze = generateMaze(opts.seed, opts.difficulty);
    this.bpm = opts.bpm ?? 100;
    this.scheduler = new BeatScheduler({ bpm: this.bpm, startMs: opts.startMs ?? 0 });
    this.player = { ...this.maze.start };
    this.storage = opts.storage ?? null;
  }

  get playerPos() {
    return { ...this.player };
  }

  get scoreState(): ScoreState {
    return { ...this.score };
  }

  get intervalMs(): number {
    return beatIntervalMs(this.bpm);
  }

  // Set the beat clock origin (host should call this with its clock at run start).
  // All timeMs arguments to move()/reveal()/hit() must be on the same clock.
  setStartMs(startMs: number): void {
    this.scheduler.setStartMs(startMs);
  }

  // Revealed cells at timeMs (empty when outside a reveal window)
  reveal(timeMs: number, windowMs: number, radius: number) {
    return revealedCells(this.maze, this.player, timeMs, this.bpm, windowMs, radius, this.scheduler.startMs);
  }

  // Nearest-beat timing delta for timeMs (same convention as the UI)
  private nearestBeatDelta(timeMs: number): number {
    const interval = this.intervalMs;
    const rel = timeMs - this.scheduler.startMs;
    const idx = Math.round(rel / interval);
    return timeMs - (this.scheduler.startMs + idx * interval);
  }

  // Move player if the direction is open; returns true on a successful move.
  // When timeMs is provided, the move is graded against the beat and the score is updated.
  move(dir: 'N' | 'E' | 'S' | 'W', timeMs?: number): boolean {
    const nb = neighbors(this.maze, this.player.x, this.player.y).find((n) => n.dir === dir);
    if (!nb) return false;
    if (timeMs !== undefined) {
      this.hit(this.nearestBeatDelta(timeMs));
    }
    this.player = { x: nb.x, y: nb.y };
    this.moves++;
    return true;
  }

  // Record a timing hit (deltaMs from the beat)
  hit(deltaMs: number) {
    const { state, result } = applyHit(this.score, deltaMs);
    this.score = state;
    return result;
  }

  isSolved(): boolean {
    return this.player.x === this.maze.end.x && this.player.y === this.maze.end.y;
  }

  // Shortest path for hints/tests
  solution() {
    return solveMaze(this.maze);
  }

  // Persist best score for this seed/difficulty (if storage injected)
  saveBest(now = Date.now()): BestScore | null {
    if (!this.storage) return null;
    const { best } = saveBest(this.storage, this.seedStr, this.difficulty, {
      score: this.score.score,
      combo: this.score.maxCombo,
      moves: this.moves,
    }, now);
    return best;
  }
}
