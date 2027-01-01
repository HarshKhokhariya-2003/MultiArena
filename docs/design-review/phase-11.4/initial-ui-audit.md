# Initial UI audit (Phase 11.4.1)

Method: code survey (ui/, scenes/, per-game HUD functions), emulator captures of the installed build before any change (`screenshots/before/`), the Phase 11.3.3 setup and gameplay contact sheets, and the Impeccable native-screen checklist. Impeccable's automatic project-context step guessed "React Native / iOS" because the repository still contains the old RN app; the audit ignores that guidance (this is a Godot game UI) and uses the brief in the Phase 11.4 task as the direction. No PRODUCT.md exists; the design system below is written as `gaming-design-system.md` instead.

## Launch (worst problem)
Captured timeline on a cold start (emulator, debug build):
1. 0.0-0.5 s: **system launch screen is a pale lavender frame** with the icon (Android's default splash; the app's own boot colour is dark navy). This is the "white flash".
2. About 0.9-2.1 s: **solid black** while the engine boots (two consecutive captures were pure black).
3. 2.1-4.3 s: the in-engine crest reveal, crest only; wordmark and tagline arrive late.
4. Home.
So there are three different backgrounds and roughly a second of black before the branded splash, and the in-engine splash has no real progress feedback.

## Home
- Header is fine (crest, wordmark, four round icon buttons) but floats in a big empty band; about 20% of the screen between the showcase and the route buttons is dead space.
- Four stacked flat rounded rectangles (gold, blue, green, ghost) are the only actions: exactly the "basic rectangular text buttons" the brief rejects. No icons, no player glyphs, no hierarchy between "pick a mode" and "quick play".
- Showcase carousel is good (real art) but every card is the same frame; category, player count and a PLAY call to action are absent from the card.
- "Play again" thumbnails are small (about 150 px) with tiny labels.
- No category navigation on Home at all.

## Controls (library exists, styling is uneven)
`ControlArt` already provides round buttons, joystick, d-pad, pedals, steering, pads. Weaknesses seen in the final gameplay contact sheet:
- Most action buttons are the same flat coloured disc with a small glyph; attack, boost, guard, charge all read as "blue circle".
- Pressed state is mostly a colour shift; there is no depth/travel cue.
- Disabled/cooldown is not visible on Sword Duel, Sumo and Spinner buttons.
- Snake/Sword/Sumo/Racing buttons use different sizes and rim weights.

## Scoreboards and HUD (biggest structural debt)
- **There is no shared HUD component.** Every game implements its own (`_paint_hud`, `_draw_hud`, `_hud_chip`, `_draw_scoreboard`, `_draw_chip`): at least 20 separate implementations with near-duplicate code.
- Board and casual games share one look (coral/blue rounded slab, dark score plate). It is readable but generic and identical across a chess board, a reaction game and a racing game.
- Active-player indication is a gold outline only; there is no match-point or final-round cue anywhere.
- Score changes are instant; no reaction when a player scores.
- Player identity is colour plus "PLAYER 1/2" text; no player number badge or AI marker.
- Small text: sub-labels and hint pills sit at 18-24 px on a 1080 px canvas.

## Result and pause
Result card (navy card, coral/blue title, big gold score, Play Again gold, Home ghost) and pause card (logo, Resume, Restart, Exit, two switches) are clean but plain: same generic card for win/lose/draw, no winner emblem, no score reveal, no AI-specific defeat/victory framing, results card covers the lower board.

## Setup
Reworked in Phase 11.3.2/11.3.3; kept. Start button and mode segment are the same flat slab style as Home and will be restyled by the shared button.

## What is good and is kept
Barlow Condensed display face plus Manrope body; navy, ivory and gold palette; coral and blue reserved for players; the crest; the real game art on cards and previews; the control library and the touch routing (ownership, pause clearance).
