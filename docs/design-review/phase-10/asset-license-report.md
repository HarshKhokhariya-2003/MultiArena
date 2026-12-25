# Phase 10 — asset licence report

Every asset added in this phase is original and created inside the repository. No third-party artwork, fonts, audio or models were added, and no reference-app material was used.

| Asset | How it is produced | Licence |
| --- | --- | --- |
| Pool table, felt, wood, pockets, cushions, diamonds | Drawn at run time with Skia from code (`PoolRender.ts`) | Original |
| Pool balls (numbers, stripes, shading) | SkSL shader + vector numeral patches (`SphereBall.ts`, `PoolRender.ts`) | Original |
| Eight cues | Drawn at run time (`PoolCues.ts`, `drawCue`) | Original |
| Mini Golf holes, ramps, water, walls, scenery (trees, palms, cacti, pillars, towers, clouds…) | Drawn at run time (`GolfRender.ts`) | Original |
| Twelve golf balls, six putters | Drawn at run time (`BALL_DESIGNS`, `PUTTERS`) | Original |
| Pool sounds (`assets/audio/pool/*.wav`, 12 files) | Synthesised by `scripts/generateSounds.py` (deterministic) | Original |
| Mini Golf sounds (`assets/audio/miniGolf/*.wav`, 13 files) | Synthesised by `scripts/generateSounds.py` | Original |

No new npm dependencies were added.
