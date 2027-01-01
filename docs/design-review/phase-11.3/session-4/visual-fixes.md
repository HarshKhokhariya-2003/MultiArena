# Visual fixes (Phase 11.3.2)

All verified on the Pixel 9 Pro emulator (debug build). Screenshots in `screenshots/`.

| Area | Finding | Fix | Evidence |
|---|---|---|---|
| Chess | Legal-move dots too small / low contrast on light squares | Dots 0.42→0.7 of cell with dark underlay; check glow enlarged | chess-legal-dots-6-themes.png, chess-check-select-move.png |
| Chess | Selected piece, capture ring, last move, check, promotion picker, checkmate, clocks, captured strips | Verified (via debug-only FEN hook) on walnut and 5 other themes | chess-*.png |
| Five in a Row | Baked plank seams doubled the grid lines | 0.62 surface overlay on non-glow themes | five-in-a-row-5-themes-extended.png |
| Naval Battle | Miss vs hit distinction, ships, grid, hidden info | Verified: flame hit vs white dot+ring miss, recognisable ships; no `_paint` / script error in logcat | naval-hits-misses.png, naval-placement.png |
| Tic Tac Toe | Status bar low contrast on marble theme | Always-dark pill with ivory text; title pill and "YOUR TURN" outlined | tt.png, tt2.png |
| Quick Tap | Reported faint dark patch near top pad | Not reproduced in wait/go/false-start/too-slow states; both pads symmetric. WAIT/GO timing untouched | qa.png |
| Setup UI | Picture selectors cramped, labels clipped, saved selection off screen | Card sizes, 24 px names, selected card scrolled into view, banner capped on short pages | setup-contact-sheet.png |
