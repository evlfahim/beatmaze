# BeatMaze

> BeatMaze turns maze-solving into a rhythm-and-timing puzzle: pulses reveal the path, and hitting the beat opens the way forward.

Task: BeatMaze: browser maze where pulses reveal hidden paths; better than generic mazes by making rhythm the mechanic #game #web _(idea from Jarvis)_

## Why it is better than what exists
- Static mazes with no timing pressure
- Rhythm games with no spatial problem
- Generic puzzle generators with no musical feedback
- Plugins that hard-code UI and logic together

## Features
- Procedural seeded maze generation with difficulty levels
- Beat-synced pulses that reveal hidden corridors
- Timing accuracy scoring (Perfect/Good/Miss) with combo multiplier
- Deterministic seeds for replayable runs and leaderboards
- Keyboard, touch, and gamepad-friendly controls
- Local best-score persistence without accounts
- Optional WebAudio beat track with mute and latency-safe scheduling
- Core logic separated from UI for plugin wrapping

## Stack
Plain web app with TypeScript, Vite, Vitest, and WebAudio; runs locally with npm and no paid services

## Becoming a plugin
Keep src/core pure TypeScript (maze, pulses, scoring, timing) with no DOM/audio dependencies; expose it as an ESM/CJS package and wrap it with a thin UI adapter, so the same core can be embedded in a browser page, Electron shell, or Sentry workshop plugin

## Steps
- [x] 1. npm create vite@latest beatmaze -- --template vanilla-ts && cd beatmaze && npm install && npm install -D vitest
- [x] 2. npm test -- --run
- [x] 3. Add src/core/maze.ts for seeded maze generation and write tests for deterministic output
- [x] 4. npm test -- --run src/core/maze.test.ts
- [x] 5. Add src/core/pulses.ts for beat-synced reveal rules and tests for reveal windows
- [x] 6. npm test -- --run src/core/pulses.test.ts
- [x] 7. Add src/core/scoring.ts for timing accuracy, combo, and level progression with tests
- [x] 8. npm test -- --run src/core/scoring.test.ts
- [x] 9. Add src/ui/app.ts and index.html to render the maze, pulses, score, and controls
- [x] 10. npm run build
- [x] 11. Add WebAudio beat scheduler with mute toggle and a no-audio fallback
- [x] 12. npm run build && npm test -- --run
- [x] 13. Add localStorage best-score persistence and seed/difficulty controls
- [x] 14. npm test -- --run && npm run build
- [x] 15. Add a plugin entry point exporting the core API and a minimal adapter example
- [x] 16. npm run build && npm test -- --run
- [x] 17. Write README.md with run instructions, controls, scoring rules, and plugin wrapping guide
- [x] 18. Add gamepad input (navigator.getGamepads polling or gamepad events) for movement and document it in README
- [x] 19. Make plugin.move() grade timing/update score (or fix README example to call hit(deltaMs)) so the example actually scores
- [ ] 20. Unify clocks: have reveal()/scheduler use the host-provided timeMs consistently or document setStartMs requirement
- [ ] 21. Make plugin entry publishable (remove private or add publish config) and tidy WebAudioBeatSink start/stop state consistency
