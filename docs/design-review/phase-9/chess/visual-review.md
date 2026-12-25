# Chess visual review

Inspected screenshots (Android emulator Pixel_9_Pro, 1280×2856): `screenshots/`.
- `top-view-after-e4-Nf6.png` — walnut board, Staunton pieces, last-move highlight after e4 / computer's Nf6.
- `perspective.png` — same position in perspective view.
- `theme-pieces-0…5.png` — six board/piece pairings: Walnut+Staunton (top), Marble+Wooden (persp.), Championship+Metallic, Glass+Marble (persp.), Kingdom+Medieval, Neon+Crystal (persp.). Some captures show the first-launch lesson card because the lesson-seen flag was not yet set at capture time.

Seen and judged OK: piece silhouettes are distinct (knight, bishop slit, crown, cross), both colours read on every board, perspective board proportions look right, coordinates are legible.
Known weaknesses: in top view the board is width-limited so there is empty space above and below; the lesson card overlaps the top of the board; Neon board contrast was raised after capture and not re-captured; piece art is vector, not photoreal; "Modern Glass"/"Crystal" translucency is simulated with gradients.
Not verified visually: promotion selector, check glow, castling/capture animation, replay bar, pause/result sheets, clocks (covered only by Jest, not rendered on the emulator). The recordings in `recordings/` were captured with `screenrecord` (it fell back to 720×1280) but I have not been able to watch them.
