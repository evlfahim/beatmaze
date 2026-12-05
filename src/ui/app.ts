// BeatMaze UI adapter. Thin layer over src/core; no core logic lives here.
import { generateMaze, neighbors, type Difficulty, type Maze } from '../core/maze.js';
import { beatIntervalMs, beatPhase, revealedCells } from '../core/pulses.js';
import { initialScoreState, applyHit, type ScoreState } from '../core/scoring.js';
import { BeatScheduler } from '../core/audio.js';
import { loadBest, saveBest, type StorageLike } from '../core/storage.js';
import { NullBeatSink, WebAudioBeatSink, type BeatSink } from './audio';

const BPM = 100;
const REVEAL_WINDOW_MS = 450;
const REVEAL_RADIUS = 2;

export interface AppOptions {
  root: HTMLElement;
  bpm?: number;
  now?: () => number;
  storage?: StorageLike | null;
}

interface GameState {
  maze: Maze;
  player: { x: number; y: number };
  score: ScoreState;
  startMs: number;
  won: boolean;
  moves: number;
  lastGrade: string;
  lastDelta: number;
}

export function initApp(opts: AppOptions): () => void {
  const { root } = opts;
  const storage = opts.storage === undefined
    ? (typeof localStorage !== 'undefined' ? localStorage : null)
    : opts.storage;
  const bpm = opts.bpm ?? BPM;
  const now = opts.now ?? (() => performance.now());
  const interval = beatIntervalMs(bpm);

  root.innerHTML = `
    <div class="bm-shell">
      <header class="bm-header">
        <h1>BeatMaze</h1>
        <div class="bm-controls">
          <label>Seed <input id="bm-seed" type="text" value="beatmaze" maxlength="32" /></label>
          <span id="bm-best" class="bm-best" title="Best score for this seed/difficulty">Best: —</span>
          <label>Difficulty
            <select id="bm-diff">
              <option value="easy">Easy</option>
              <option value="medium" selected>Medium</option>
              <option value="hard">Hard</option>
            </select>
          </label>
          <button id="bm-restart" type="button">Restart</button>
          <button id="bm-mute" type="button" aria-pressed="false">Sound: on</button>
        </div>
      </header>
      <div class="bm-hud">
        <div class="bm-stat"><span class="bm-label">Score</span><span id="bm-score">0</span></div>
        <div class="bm-stat"><span class="bm-label">Combo</span><span id="bm-combo">0</span></div>
        <div class="bm-stat"><span class="bm-label">Level</span><span id="bm-level">1</span></div>
        <div class="bm-stat"><span class="bm-label">Best combo</span><span id="bm-maxcombo">0</span></div>
        <div class="bm-stat bm-grade"><span class="bm-label">Last hit</span><span id="bm-grade">—</span></div>
      </div>
      <div class="bm-stage">
        <canvas id="bm-canvas" width="640" height="480" aria-label="BeatMaze maze"></canvas>
        <div class="bm-beat"><div id="bm-beatbar"></div></div>
      </div>
      <p class="bm-hint">Move with Arrow keys / WASD, touch swipe, or gamepad (D-pad / left stick). Each move is graded against the beat — hit on the pulse for Perfect. Reach the glowing exit.</p>
      <p id="bm-status" class="bm-status" role="status"></p>
    </div>`;

  const canvas = root.querySelector<HTMLCanvasElement>('#bm-canvas')!;
  const ctx = canvas.getContext('2d')!;
  const seedInput = root.querySelector<HTMLInputElement>('#bm-seed')!;
  const diffSelect = root.querySelector<HTMLSelectElement>('#bm-diff')!;
  const restartBtn = root.querySelector<HTMLButtonElement>('#bm-restart')!;
  const muteBtn = root.querySelector<HTMLButtonElement>('#bm-mute')!;
  const scoreEl = root.querySelector<HTMLSpanElement>('#bm-score')!;
  const comboEl = root.querySelector<HTMLSpanElement>('#bm-combo')!;
  const levelEl = root.querySelector<HTMLSpanElement>('#bm-level')!;
  const maxComboEl = root.querySelector<HTMLSpanElement>('#bm-maxcombo')!;
  const gradeEl = root.querySelector<HTMLSpanElement>('#bm-grade')!;
  const beatBar = root.querySelector<HTMLDivElement>('#bm-beatbar')!;
  const statusEl = root.querySelector<HTMLParagraphElement>('#bm-status')!;
  const bestEl = root.querySelector<HTMLSpanElement>('#bm-best')!;

  const scheduler = new BeatScheduler({ bpm });
  const sink: BeatSink = (() => {
    try {
      const w = new WebAudioBeatSink(scheduler, { nowMs: now });
      return w.available ? w : new NullBeatSink(scheduler);
    } catch {
      return new NullBeatSink(scheduler);
    }
  })();

  let game: GameState;

  function currentSeed() { return seedInput.value.trim() || 'beatmaze'; }
  function currentDifficulty() { return diffSelect.value as Difficulty; }

  function persistPrefs() {
    if (!storage) return;
    try {
      storage.setItem('beatmaze:prefs', JSON.stringify({ seed: currentSeed(), difficulty: currentDifficulty() }));
    } catch { /* non-fatal */ }
  }

  function loadPrefs() {
    if (!storage) return;
    try {
      const raw = storage.getItem('beatmaze:prefs');
      if (!raw) return;
      const p = JSON.parse(raw) as { seed?: string; difficulty?: string };
      if (typeof p.seed === 'string' && p.seed) seedInput.value = p.seed;
      if (p.difficulty === 'easy' || p.difficulty === 'medium' || p.difficulty === 'hard') diffSelect.value = p.difficulty;
    } catch { /* non-fatal */ }
  }

  function refreshBest() {
    if (!storage) { bestEl.textContent = 'Best: —'; return; }
    const best = loadBest(storage, currentSeed(), currentDifficulty());
    bestEl.textContent = best ? `Best: ${best.score} (${best.moves} moves)` : 'Best: —';
  }

  function newGame() {
    const difficulty = currentDifficulty();
    const seed = currentSeed();
    persistPrefs();
    const maze = generateMaze(seed, difficulty);
    game = {
      maze,
      player: { ...maze.start },
      score: initialScoreState(),
      startMs: now(),
      won: false,
      moves: 0,
      lastGrade: '—',
      lastDelta: 0,
    };
    statusEl.textContent = '';
    refreshBest();
    scheduler.setStartMs(now());
    sink.start();
    render();
  }

  function nearestBeatDelta(t: number): number {
    const rel = t - game.startMs;
    const idx = Math.round(rel / interval);
    return t - (game.startMs + idx * interval);
  }

  function tryMove(dx: number, dy: number) {
    if (game.won) return;
    const { maze, player } = game;
    const nx = player.x + dx, ny = player.y + dy;
    const open = neighbors(maze, player.x, player.y).some((n) => n.x === nx && n.y === ny);
    if (!open) return;
    const t = now();
    const delta = nearestBeatDelta(t);
    const { state, result } = applyHit(game.score, delta);
    game.score = state;
    game.player = { x: nx, y: ny };
    game.moves++;
    game.lastGrade = result.grade;
    game.lastDelta = result.deltaMs;
    if (nx === maze.end.x && ny === maze.end.y) {
      game.won = true;
      const { best, improved } = storage
        ? saveBest(storage, currentSeed(), currentDifficulty(), { score: game.score.score, combo: game.score.maxCombo, moves: game.moves })
        : { best: null, improved: false };
      statusEl.textContent = `Solved in ${game.moves} moves — score ${game.score.score}${improved ? ' — new best!' : ''}${best ? ` (best ${best.score})` : ''}`;
      refreshBest();
    }
    render();
  }

  function render() {
    const { maze, player, score } = game;
    const t = now();
    const phase = beatPhase(t, bpm, game.startMs);
    beatBar.style.transform = `scaleX(${phase})`;

    scoreEl.textContent = String(score.score);
    comboEl.textContent = String(score.combo);
    levelEl.textContent = String(score.level);
    maxComboEl.textContent = String(score.maxCombo);
    gradeEl.textContent = game.lastGrade === '—' ? '—' : `${game.lastGrade} (${Math.round(game.lastDelta)}ms)`;
    gradeEl.className = `bm-grade-${game.lastGrade}`;

    const cell = Math.floor(Math.min(canvas.width / maze.cols, canvas.height / maze.rows));
    const ox = Math.floor((canvas.width - cell * maze.cols) / 2);
    const oy = Math.floor((canvas.height - cell * maze.rows) / 2);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#14141c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const revealed = new Set(revealedCells(maze, player, t, bpm, REVEAL_WINDOW_MS, REVEAL_RADIUS, game.startMs).map((c) => c.y * maze.cols + c.x));

    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        const px = ox + x * cell, py = oy + y * cell;
        const isEnd = x === maze.end.x && y === maze.end.y;
        const isStart = x === maze.start.x && y === maze.start.y;
        const isPlayer = x === player.x && y === player.y;
        const key = y * maze.cols + x;
        ctx.fillStyle = isPlayer ? '#ffd166' : isEnd ? '#06d6a0' : revealed.has(key) ? '#2a2a3a' : '#1b1b26';
        ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
        if (isStart) {
          ctx.fillStyle = '#118ab2';
          ctx.fillRect(px + cell * 0.3, py + cell * 0.3, cell * 0.4, cell * 0.4);
        }
        if (isEnd) {
          ctx.fillStyle = '#06d6a0';
          ctx.beginPath();
          ctx.arc(px + cell / 2, py + cell / 2, cell * 0.28, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // walls
    ctx.strokeStyle = '#4a4a5e';
    ctx.lineWidth = 2;
    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        const px = ox + x * cell, py = oy + y * cell;
        const w = maze.walls[y * maze.cols + x];
        ctx.beginPath();
        if (w & 1) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
        if (w & 2) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
        if (w & 4) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
        if (w & 8) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
        ctx.stroke();
      }
    }
  }

  function onKey(e: KeyboardEvent) {
    const k = e.key.toLowerCase();
    const map: Record<string, [number, number]> = {
      arrowup: [0, -1], w: [0, -1],
      arrowdown: [0, 1], s: [0, 1],
      arrowleft: [-1, 0], a: [-1, 0],
      arrowright: [1, 0], d: [1, 0],
    };
    if (map[k]) {
      e.preventDefault();
      tryMove(map[k][0], map[k][1]);
    } else if (k === 'r') {
      newGame();
    }
  }

  function onTouch(e: TouchEvent) {
    const t = e.changedTouches[0];
    if (!t) return;
    const rect = canvas.getBoundingClientRect();
    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    const dx = t.clientX - cx, dy = t.clientY - cy;
    if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
    if (Math.abs(dx) > Math.abs(dy)) tryMove(dx > 0 ? 1 : -1, 0);
    else tryMove(0, dy > 0 ? 1 : -1);
  }

  loadPrefs();
  restartBtn.addEventListener('click', newGame);
  muteBtn.addEventListener('click', () => {
    const m = !sink.muted;
    sink.setMuted(m);
    muteBtn.textContent = m ? 'Sound: off' : 'Sound: on';
    muteBtn.setAttribute('aria-pressed', String(m));
  });
  diffSelect.addEventListener('change', newGame);
  seedInput.addEventListener('change', newGame);
  window.addEventListener('keydown', onKey);
  canvas.addEventListener('touchstart', onTouch, { passive: true });

  // Gamepad: poll getGamepads each frame; edge-triggered on D-pad / left stick.
  const padPrev = new Set<string>();
  function pollGamepad() {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    let pads: (Gamepad | null)[];
    try { pads = navigator.getGamepads(); } catch { return; }
    const pad = pads.find((p) => p && p.connected);
    const active = new Set<string>();
    if (pad) {
      const axes = pad.axes;
      const buttons = pad.buttons;
      const stickX = axes[0] ?? 0, stickY = axes[1] ?? 0;
      const dead = 0.45;
      if (stickY < -dead) active.add('up');
      else if (stickY > dead) active.add('down');
      if (stickX < -dead) active.add('left');
      else if (stickX > dead) active.add('right');
      // D-pad / face buttons: 12-15 dpad, 0/1/2/3 face (up/down/left/right)
      // Standard mapping: 0=A(down) 1=B(right) 2=X(left) 3=Y(up); 12-15 = dpad
      if (buttons[12]?.pressed || buttons[3]?.pressed) active.add('up');
      if (buttons[13]?.pressed || buttons[0]?.pressed) active.add('down');
      if (buttons[14]?.pressed || buttons[2]?.pressed) active.add('left');
      if (buttons[15]?.pressed || buttons[1]?.pressed) active.add('right');
    }
    for (const dir of active) {
      if (padPrev.has(dir)) continue;
      if (dir === 'up') tryMove(0, -1);
      else if (dir === 'down') tryMove(0, 1);
      else if (dir === 'left') tryMove(-1, 0);
      else if (dir === 'right') tryMove(1, 0);
    }
    padPrev.clear();
    for (const d of active) padPrev.add(d);
  }

  let raf = 0;
  const loop = () => { pollGamepad(); render(); raf = requestAnimationFrame(loop); };

  newGame();
  raf = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey);
    canvas.removeEventListener('touchstart', onTouch);
    sink.stop();
  };
}
