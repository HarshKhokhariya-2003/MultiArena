# Design system (phase 8.2)

- **Shell palette** (`colors`): background #F5F1E8, card #FFFFFF, text/ink #242A35, muted #667085, accent gold #F4BD45 (text uses accentDark #A8720F), player one #EF5148, player two #397EEB.
- **Game palette** (`gameColors`): dark navy surroundings for arenas, HUD, overlays and controls; imported as `colors` inside `src/games/**`.
- **Typography:** Lilita One (display, SIL OFL, bundled) for the shell; condensed system face for in-game HUD.
- **Surfaces:** flat "sticker" geometry (ink outline plus hard offset plate), no blur.
- **Controls:** shared layered joystick and action buttons with icons and cooldown rings (phase 8.1).
- **Player identity:** red / blue plus avatar and shape marks.
- No new dependencies. All art is original and code-drawn.
