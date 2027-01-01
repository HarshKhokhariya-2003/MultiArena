# Visual comparison (before / after)

Before images are from the installed 11.3.3 build; after images from the final 11.4 debug build on the Pixel 9 Pro emulator (1080x2409 viewport).

| Screen | Before | After |
|---|---|---|
| Launch and Home | `before/splash-and-home-before.png` | `after/splash-sequence.png`, `after/home-after.png` |
| All 27 gameplay screens | `before/gameplay-contact-sheet-before.png` | `after/gameplay-contact-sheet-27.png` |
| Result (Tic Tac Toe, P1 win) | generic centred navy card over a dark scrim (earlier 11.3.3 result captures in `phase-11.3/session-5/screenshots/`) | `after/result-ttt-p1-wins.png` |
| Pause | plain rounded card | `after/pause-sheet.png` |
| HUD plates (Chess, Sumo, Pool) | rounded slabs | `after/hud-chess-sumo-pool.png` |

What visibly changed: chamfered button and plate shape language (Home buttons, category tiles, pause sheet, result card, 12 games' HUD plates), glyph icons on buttons, category strip on Home, tags on the showcase, a result card that leaves the board visible, player plates with the winner outlined in gold, VICTORY/DEFEAT framing against the computer.

What did not change: all game art, boards, tracks, physics, rules, controls layout. 15 games' HUDs and every game's controls layout look as before (bezel ring on round buttons excepted).

Screens not re-captured in this phase: the 27 setup screens, collection, settings, profile (they pick up the new button style through the theme but were not re-inspected individually), other screen sizes, landscape. Result screens were only captured for Tic Tac Toe (P1 win); the draw, AI victory/defeat, override (racing/golf) variants are covered by unit tests on titles only, not by screenshots.
