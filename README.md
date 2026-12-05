# BeatMaze

**BeatMaze turns maze-solving into a rhythm-and-timing puzzle: pulses reveal the path, and hitting the beat opens the way forward.**

![BeatMaze desktop](docs/screenshots/desktop.png)
![BeatMaze mobile](docs/screenshots/mobile.png)

## Why BeatMaze?

| | Static mazes | Rhythm games | Generic puzzle generators | BeatMaze |
|---|---|---|---|---|
| Spatial problem | ✅ | ❌ | ✅ | ✅ |
| Timing pressure | ❌ | ✅ | ❌ | ✅ |
| Musical feedback | ❌ | ✅ | ❌ | ✅ |
| Pluggable core | ❌ | ❌ | ❌ | ✅ |

BeatMaze combines the spatial challenge of a maze with the timing pressure of a rhythm game — every move is graded against the beat, and beat-synced pulses reveal the corridors around you.

## Features

- Procedural seeded maze generation with difficulty levels (Easy 9×7, Medium 13×11, Hard 17×15)
- Beat-synced pulses that reveal hidden corridors
- Timing accuracy scoring (Perfect / Good / Miss) with combo multiplier
- Deterministic seeds for replayable runs and leaderboards
- Keyboard, touch, and gamepad-friendly controls
- Local best-score persistence without accounts
- Optional WebAudio beat track with mute and latency-safe scheduling
- Core logic separated from UI for plugin wrapping

## Install and run

Requires Node.js (LTS) and npm. No paid services, no accounts.

```bash
npm install
npm run dev        # local dev server (Vite)
npm run build      # type-check + production build (dist/)
npm run preview    # preview the production build
```

## Tests

```bash
npm test -- --run
```

Tests cover maze determinism, pulse reveal windows, scoring/combo/levels, the beat scheduler, storage tolerance, and the plugin entry point.

## How to play

- The maze is generated deterministically from a **seed** and a **difficulty**.
- Beat-synced **pulses** reveal corridors around the player during the reveal window after each beat.
- Each move is graded against the beat: **Perfect** (≤ 60 ms), **Good** (≤ 140 ms), otherwise **Miss**.
- Reach the glowing exit to finish the run. Best scores are saved locally per seed+difficulty.

### Controls

- **Arrow keys / WASD** — move (each move is a beat hit)
- **Touch swipe** on the canvas — move
- **Gamepad** — D-pad or left stick moves (edge-triggered, polled each frame via `navigator.getGamepads()`); standard mapping: Y/up, A/down, X/left, B/right
- **R** — restart the current run
- **Restart** button — restart
- **Sound: on/off** button — toggle the WebAudio beat track
- **Seed** input + **Difficulty** select — change the maze (persisted in localStorage)

## Scoring rules

- Perfect = 100 base points, Good = 50, Miss = 0.
- Combo multiplier: `1 + floor(combo / 10) * 0.5`, capped at 5×.
- A Miss resets the combo to 0; Perfect/Good increment it.
- Points also grant XP. Level-up thresholds scale: `1000 + (level - 1) * 250` XP per level.
- Best score per seed+difficulty is stored in localStorage (`beatmaze:best:<difficulty>:<seed>`); the header shows the current best and a "new best!" status on improvement.

## Architecture

- `src/core/` — pure TypeScript, no DOM/audio deps:
  - `maze.ts` — seeded maze generation (mulberry32 PRNG), neighbors, solution path
  - `pulses.ts` — beat-synced reveal windows, visible/revealed cells, beat phase
  - `scoring.ts` — timing grades, combo multiplier, XP/level progression
  - `audio.ts` — pure beat scheduler (beat times, mute state)
  - `storage.ts` — best-score load/save with injected storage (tolerant of corrupt data)
- `src/ui/` — thin UI adapter: canvas rendering, HUD, input (keyboard/touch/gamepad), WebAudio sink
- `src/plugin.ts` — plugin entry point re-exporting the core API
- `examples/adapter.ts` — minimal plugin adapter example

## Plugin wrapping

The core is dependency-free and ships as ESM + CJS:

```bash
npm run build:plugin   # emits dist-plugin/ (ESM) and dist-plugin/cjs/ (CJS)
```

```js
// ESM
import { generateMaze, revealedCells, applyHit, BeatScheduler } from 'beatmaze';
// CJS
const { generateMaze } = require('beatmaze');
```

`package.json` exposes `exports` with `types`/`import`/`require`. The host app injects the clock and storage; the core never touches `window`, `document`, or `AudioContext`.

Minimal adapter (see `examples/adapter.ts`):

```ts
import { BeatMazePlugin } from './examples/adapter.js';

const plugin = new BeatMazePlugin({ seed: 'my-seed', difficulty: 'medium', bpm: 100, storage: localStorage });
// All timeMs arguments (move/reveal/hit) must be on the same clock as setStartMs.
// Either pass startMs in the constructor or call setStartMs() once at run start.
plugin.setStartMs(performance.now());
plugin.move('N', performance.now());  // moves AND grades timing against the beat
plugin.reveal(performance.now(), 300, 2); // cells revealed at time
plugin.solution();            // solution path
plugin.saveBest();            // persist best score
```

To embed in a browser page, Electron shell, or Sentry workshop plugin: import the core, render with your own canvas/DOM, feed `performance.now()` (or your clock) into the scheduler/reveal functions, and inject a `StorageLike` for persistence.

**Clock contract:** the core never reads a clock itself. Every `timeMs` argument (`reveal`, `move`, `hit`, `BeatScheduler.beatTime`, `beatPhase`, `revealedCells`) must be on the same clock as the scheduler's `startMs`. The UI passes `performance.now()` everywhere; the WebAudio sink is given the same `nowMs` so beat times and reveal windows agree. If you omit `startMs`, the scheduler defaults to 0 and you must call `setStartMs()` before using host-clock times.

## License

MIT
