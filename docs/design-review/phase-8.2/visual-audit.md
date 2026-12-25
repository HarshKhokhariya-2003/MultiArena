# Phase 8.2 visual audit

Emulator: Pixel_9_Pro (Android), debug build. Before: `before/`; after: `after/`.

## Before problems (from `before/*.png`)
- Whole shell used a dark navy dashboard theme; the brief asked for a light, warm, playful arcade look.
- Starting a match took Collection -> details -> setup (scroll) -> Start.
- Game screens carried a game title bar that cost space.
- Several game-only screens depended on the shell colours.

## What changed (verified in `after/` screenshots)
- New light palette (warm canvas, dark ink, red/blue players, gold) in `src/theme/colors.ts`; a separate dark `gameColors` palette is used under `src/games` so arenas and HUDs stay readable.
- Headings on the canvas are dark ink; titles on bright tiles/buttons keep the white-with-ink-drop sticker style (`stickerOnColor`).
- Contrast fixes: gold text -> darker gold on cream, favourite heart, rule numbers, category pill, tournament hero text, secondary/danger/ghost buttons.
- Details screen: two large Quick Start buttons (1 Player vs AI / 2 Players) directly under the description, "Customize match" opens the old setup.
- Gameplay HUD: game title removed; status bar switches to light content during play.
- Light status bar handling per screen (dark icons on the shell, light icons in games).

## Screens captured
Home, collection, details, settings, profile, tournament, Ping Pong / Spinner Battle / Racing Cars gameplay via the new quick start.
Not re-captured after the redesign: splash (the debug bundle download covered it), match setup, result, pause, statistics, customization, and the remaining games' quick-start flow.
