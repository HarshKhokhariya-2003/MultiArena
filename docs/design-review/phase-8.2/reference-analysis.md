# Reference analysis

**Reference:** "2 Player Games: the Challenge" (Google Play). Used only as a benchmark for simplicity and flow. No artwork, sounds, branding, characters or code were copied.

## What could and could not be analysed
- The reference clip was downloaded locally (`docs/design-reference/reference.mp4`, ~356 KB, 6.95 s). That folder is git-ignored so the proprietary video is not published.
- **It could not be decoded.** `ffmpeg` is not installed, macOS AVFoundation refused the file ("Cannot Open"), and the Android emulator reported "Can't play video". **No frames were extracted, so no frame-by-frame analysis is claimed.**
- The official app was not installed or run (no safe download source was used).
- The design principles below come from the Phase 8.2 brief and the earlier screenshots and description supplied for the reference; they are not a measured analysis.

## Principles applied
- Few taps from menu to match: Collection -> game -> "1 Player vs AI" / "2 Players" starts immediately with remembered players and difficulty (setup moved behind "Customize match").
- Bright, flat, playful tiles with large artwork and minimal text; a light warm canvas rather than a dark dashboard.
- Gameplay screens keep the arena dominant: dark surroundings, a single slim scoreboard, no game title.
- Red (player one) vs blue (player two) identity, with shape marks so colour is never the only cue.
