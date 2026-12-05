# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-05

### Added
- Procedural seeded maze generation (mulberry32 PRNG) with Easy/Medium/Hard difficulty levels
- Beat-synced pulses that reveal hidden corridors around the player
- Timing accuracy scoring (Perfect ≤ 60 ms / Good ≤ 140 ms / Miss) with combo multiplier (capped at 5×)
- XP and level progression with scaling thresholds
- Deterministic seeds for replayable runs
- Keyboard (arrows/WASD), touch swipe, and gamepad (D-pad / face buttons / left stick) controls
- Local best-score persistence per seed+difficulty (localStorage, no accounts)
- Optional WebAudio beat track with mute toggle and latency-safe scheduling
- Pure TypeScript core (`src/core/`) separated from the UI adapter
- Plugin entry point (`src/plugin.ts`) shipping ESM + CJS builds with an adapter example
- Local best-score persistence and seed/difficulty controls
