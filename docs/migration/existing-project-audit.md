# Existing React Native project audit (Stage A)

Taken from the repository on branch `main` (commit 509a1d3) on 2026-12-26.

## Platform
React Native 0.89.1 (new architecture), React 19.3, TypeScript strict, Skia 2.14, Reanimated 4.8, Zustand 5 with persisted stores, Jest. Android `applicationId` `com.multiarena` (minSdk 24, targetSdk 37). iOS bundle id is still the template default `org.reactjs.native.example.$(PRODUCT_NAME)`; it has never been set to a production id. The Godot build uses `com.multiarena.godot`, so it installs next to the React Native app.

## Games implemented (19 playable, 8 planned, not built)
Source lines (non-test) and test files, from `src/games/*`:

| Game | Source lines | Test files |
| --- | ---: | ---: |
| Ping Pong | 963 | 1 |
| Air Hockey | 1222 | 1 |
| Spinner Battle | 1143 | 1 |
| Sumo Battle | 969 | 1 |
| Sword Duel | 1125 | 1 |
| Snake Battle | 1592 | 1 |
| Racing Cars | 2372 | 1 |
| Penalty Shootout | 1909 | 2 |
| Basketball Shoot | 1374 | 1 |
| Tic Tac Toe | 227 | 2 |
| Connect Four | 289 | 2 |
| Five in a Row | 652 | 4 |
| Chess | 1953 | 3 |
| Checkers | 1141 | 4 |
| Pool | 2283 | 3 |
| Mini Golf | 1821 | 2 |
| Memory Match | 3544 | 8 |
| Rock Paper Scissors | 2096 | 7 |
| Quick Tap | 3441 | 7 |
| Shared (engine, AI, audio, UI) | 9607 | 19 |

Not built: Dots and Boxes, Naval Battle, Barrier Battle, Hungry Hippos, Triple Match, Number Clash, Line Them Up, Tug of War (registry entries only).

## State and persistence
Zustand stores persisted through a storage wrapper (AsyncStorage on device): settings, players, favourites, match history, game stats, racing records, sports, strategy, board games, tutorial, casual (Phase 11). Audio is generated WAV files under `assets/audio/*` (script `scripts/generateSounds.py`). Fonts under `assets/fonts`.

## Verified state at audit time
`tsc` clean, ESLint 0 errors, Jest 76 suites / 1333 tests passing, Android debug and iOS simulator builds succeeding (Phase 11 report). Pool, Mini Golf, chess and checkers rules and AI are covered by tests; most action games have a single smoke-level test file.

## Known limitations carried into the migration
Visual quality is the reason for this migration (user feedback); physics and AI for Pool, Mini Golf, Chess, Checkers and the casual games have the deepest tests and are the safest ports. No physical-device testing has ever been done on the React Native build. Stage A did not re-run the games for the baseline screenshots (Phase 8.3/9/10/11 screenshots already exist under `docs/design-review/`).

The per-game rules, physics, AI and asset inventory (feature-parity matrix) is not yet written; it is the first task of Stage C because it needs each game's registry options read in full.
