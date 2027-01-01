# Home screen review

**Kept:** header (crest, wordmark, sound/favourites/profile/settings), fanned showcase of real game art, Play Again row, route buttons.

**Changed (`scenes/home/home.gd`, `ui/arena_theme.gd`, `ui/chamfer_box.gd`, `ui/glyph.gd`):**
- All Button variations in the app now use a chamfered hardware-style surface (`ChamferBox`: lit top edge, base slab, sinks when pressed, dimmed when disabled), replacing the flat rounded rectangles on every screen that uses the theme.
- Mode buttons carry icons from one new family (`Glyph`): ONE PLAYER (person), TWO PLAYERS (two people), QUICK PLAY (bolt), ALL GAMES (grid).
- New category strip (Sports, Action, Board, Strategy, Reaction, Puzzle) with real game counts computed from the catalogue; a tap opens the games list filtered to that category (`Collection` now reads a `cat` argument).
- Showcase card gets three tags: category, "1P - 2P" and "TAP TO PLAY". Note: every game on the showcase supports both one and two players, which is true of the catalogue, so the 1P/2P tag is static text.
- The empty band between the showcase and the buttons is now filled by the category strip.

**Not done:** a unique visual identity per game card, a "featured" concept beyond the existing rotation, larger Play Again thumbnails.

Screenshot: `screenshots/after/home-after.png` (before: `screenshots/before/splash-and-home-before.png`).
