# Gameplay controls review (all 27 games)

Method: each game started from the real setup flow on the emulator (1080×2409 viewport) and its first playable screen was captured and inspected (`screenshots/controls-contact-sheet-*.png`).

Result: no overlapping controls, nothing under the status bar/notch, primary controls reachable in the bottom third (two-player games mirror controls for the top player), touch targets visually ≥ about 100 px (≥ 44 dp) in action games, pause button clear of scoreboards.

Observed and left unchanged: Quick Tap false-start state shows duplicated small and large "FALSE START" text near the lamp (cosmetic, timing-sensitive screen, not touched); Chess captured-piece labels under the board are small (text 18 px) but legible; Dots and Boxes / Naval placement hint pills are small text.

Not verified: real multi-touch on hardware (two players pressing simultaneously), landscape orientation (app is portrait-locked), gesture-navigation edge swipes on a physical phone, pressed/disabled states of every button (spot checks only).
