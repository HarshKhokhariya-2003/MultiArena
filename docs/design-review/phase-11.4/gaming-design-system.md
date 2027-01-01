# MultiArena gaming design system (Phase 11.4.1)

## Direction: "Arena broadcast"
The app is a sports-broadcast-style arena for two players on one phone. Midnight navy surfaces, ivory type, gold as the single accent, coral and blue reserved for Player 1 and Player 2. Shapes are **chamfered** (cut corners), not pill-rounded: plates look like scoreboard hardware and esports lower-thirds. Gold hairlines and a small light sweep mark what is active.

Physical use scene: two people over one phone, often in a lit room, thumbs down. So: large numerals, high-contrast plates, controls that show travel when pressed.

## Tokens (extend `ui/tokens.gd`)
- Colour: existing Tok palette. Added: `PLATE` (dark glass-less ink plate), `PLATE_EDGE` (gold hairline at 55% alpha), player tints `RED`/`BLUE` with `*_DEEP` shades (40% darker) for plate bodies.
- Type: Barlow Condensed ExtraBold for scores, names, buttons; Manrope Bold for helper text. Minimum 24 px on the 1080 canvas for anything a player must read during play; scores 72-110 px.
- Shape: chamfer = 22% of the short side for plates, 16 px for buttons; never rounded pills for scoreboards.
- Motion: one authored moment per event (score pop 0.22 s ease-out-back, turn slide 0.18 s, button press travel 0.06 s in, 0.12 s out). No decorative loops on hidden screens; `reduce_motion` collapses everything to instant.

## Components (all drawn natively, cached where static)
| Component | File | Used by |
|---|---|---|
| `ArenaButton` (chamfered, bevel, icon, press travel, variants gold/blue/green/red/ghost) | `ui/arena_button.gd` | Home, Collection, Setup start, Pause, Results |
| `Hud` plates: `player_plate`, `duel_bar`, `turn_pill`, `health_bar`, `timer_pill`, `match_dots` | `ui/hud.gd` | all games |
| `ControlArt` (restyled skins, pressed travel, cooldown ring, disabled) | `ui/control_art.gd` | action, racing, sports games |
| `ResultsOverlay`, `PauseOverlay` (restyled) | `ui/*.gd` | all games |
| Splash with real progress | `scenes/splash` | launch |

## HUD variants (mapped per game in `scoreboard-hud-matrix.md`)
1. **Duel plates** (two player plates top, or mirrored top/bottom) for board and casual games.
2. **Sports scoreboard** (centre score bar with timer) for Ping Pong, Air Hockey, Penalty, Basketball.
3. **Combat HUD** (name, health bar, round dots) for Sword Duel, Sumo, Spinner, Snake.
4. **Racing HUD** (place, lap, speed, nitro).
5. **Turn banner** under the plates for board games.
6. **Reaction scoreboard** (score plates plus round pips) for Quick Tap, Tug of War.

## Rules
- Player colour identifies a player everywhere; gold only marks "active / lead / match point".
- A HUD shows only what the game has: no timer in a game without one, no health where there is none.
- Top-player HUD and controls are rotated for the player facing them only in games where players sit opposite.
- Nothing decorative animates while paused or off screen.
