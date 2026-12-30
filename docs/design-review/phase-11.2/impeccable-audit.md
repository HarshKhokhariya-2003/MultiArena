# Impeccable audit (Stage A, in progress)

Method: native/adaptive critique of rendered screenshots; no detector or browser used.

## Findings from the current build (baseline screenshots in main-app/before/)
1. One font (Lilita One) with thick outlines is used for everything, including settings and instructions. Needs a display + readable-sans pair.
2. Red/blue diagonal backdrop is on every shell screen and every game; games lack independent palettes.
3. Home: featured-game card takes about 45 percent of the screen; thumbnails are flat diagrams.
4. Collection: thumbnails are simple symbols, not game art.
5. Setup: every option is a full-width button; instructions take over half the screen.
6. Each game draws its own HUD in its own file; no shared safe-area logic, so top HUDs can sit under camera cutouts.
7. Controls are flat circles; no control library.
8. Fixes already done in the pre-11.2 pass: HUD badge styling, splash animation, icon pipeline (kept as evidence only).

## Not yet done
Per-game audit with before screenshots, safe-area measurement, reference analysis.
