# Phase 11 — asset licence report

Everything shipped for Phase 11 is original and bundled locally. No third-party artwork, fonts, sounds, videos or screenshots were copied, downloaded or bundled, and no remote URLs are used.

| Asset | Source |
| --- | --- |
| 8 card collections (150 faces), card backs and fronts, 6 table environments | Drawn in code with Skia paths (`src/games/memoryMatch/collections/*.ts`, `CardArt.ts`, `MemoryEnvironments.ts`). Original designs; no copyrighted characters or logos. |
| 6 hand collections, 5 poses (plus fist), 6 arenas, rules chart | Parametric vector hand model and arena drawings (`rockPaperScissors/components/HandArt.ts`, `EnvArt.ts`, `RulesChart.tsx`). |
| Quick Tap pads, signals, targets, 6 environments | Skia vector drawing (`quickTap/components/*`). |
| 26 sound effects (`assets/audio/memory`, `rps`, `quickTap`) | Synthesised by `scripts/generateSounds.py` (sine/noise synthesis, deterministic). No samples. |
| Thumbnails | Existing in-app scene drawings in `thumbnailScenes.tsx`; unchanged. |

Dependencies added or changed: none.
The reference videos and app were not bundled (they could not be downloaded or decoded; see `reference-analysis.md`).
