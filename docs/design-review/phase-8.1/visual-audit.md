# Phase 8.1 visual audit (in progress)

Screenshots: `before/<game>/` and `after/<game>/` (Android emulator Pixel_9_Pro, 1280x2856). No physical device was used.

| Game | Before problems | After (verified on emulator) |
|---|---|---|
| Ping Pong | flat table, faint scores, plain bats | thick table with net, rubber paddles, shaded ball with trail |
| Air Hockey | flat rink | metal frame, air holes, glossy surface, raised mallets, thick puck |
| Spinner Battle | HUD overlapped controls, small arena | bowl arena, layered tops, sparks, shake, meters |
| Sumo Battle | flat shapes | clay ring, detailed wrestlers, meters |
| Sword Duel | flat floor, line fighters | stone/timber floors, armoured fighters, swing arcs, meters (latest capture not yet reviewed) |
| Snake Battle | flat checker field | lawn with hedge, shaded fruit, icon power-ups, boost meters |
| Racing Cars | flat car, plain HUD | shaded cars with lights, shaded trees, glass dashboard HUD |
| Penalty Shootout | duplicate score panel, flat pitch | compact kick strip, lit pitch and crowd |
| Basketball | flat court | lit hardwood, glass backboard, shaded ball |
| Connect Four / Five in a Row / Tic Tac Toe | flat pieces | shaded pieces, bevelled frame |

Not yet done: home, collection and result screens, audio overhaul, performance measurements, recordings.
All art is original and drawn in code; no external assets were added.

## Assets, sources, licenses
No external art or audio was added. Every visual is drawn in code (Skia/SVG) and is original. No new dependencies were added.

## Known limitations
- Racing Cars is slow on the emulator (see performance-report.md).
- Sword Duel fighters of both players share a blue cape; the coloured ring tells them apart.
- Result screen got an entrance animation only; it was not captured on screen.
- Audio overhaul, haptics, recordings and quality-tier screenshots were not done in this phase.
