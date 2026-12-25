# Checkers visual review

Screenshots in `screenshots/` (Android emulator).
- `after-move.png`, `forced-capture-state.png` — American 8×8 on Classic Wood with Traditional Wooden pieces: after a move and the computer's reply, with the "Capture is mandatory" status.
- `theme-pieces-0…4.png` — Neon+Crystal (10×10, perspective), Marble+Metallic, Championship+Championship pieces (persp.), Metallic Arena+Polished Red/Black (10×10), Royal Walnut+Marble.

Seen and judged OK: discs have visible thickness, both sides contrast on every board, 10×10 layout and numbering are correct, perspective is usable.
Known weaknesses: kings (stacked disc + crown) were not captured on the emulator — the king art is only unit-test-free vector code I have not looked at; capture highlights ("movable") are subtle; empty space above/below the board in portrait; no dedicated capture/crown animation beyond slide, arc and fade.
Not verified visually: multi-jump step selection, king crowning, replay, result and pause sheets.
