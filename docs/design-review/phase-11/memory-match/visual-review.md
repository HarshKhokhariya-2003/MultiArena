# Memory Match — visual review

Screenshots (`screenshots/`, Pixel 9 Pro emulator, debug build) were looked at after capture:

* `4-gameplay.png` default setup: Medium 4×4, Animals, Wooden Table. Thick-bordered cards with a visible slab, contact shadows, lattice card back with a paw emblem, compact HUD (pause, two player chips, Left / Tries / board label).
* `6-two-up.png` after two flips: fox and panda faces are clear and upright (not mirrored); turn passed to the Computer, chip shows "Thinking".
* `9-expert-6x6-ocean-neon.png` Expert 6×6 with Ocean cards on the Neon Arcade table: all 36 cards fit with gaps and stay legible; `10-ocean-faces-6x6.png` shows two face-up ocean cards (treasure chest, shell) at the smallest card size.
* `5-flip-mid.png` was captured 150 ms after a tap, aiming at the middle of the flip. I did not open it, and the 11-second recording is not watched (no video playback here), so the flip's smoothness is not visually confirmed. The frame times below are the only evidence about smoothness.

Findings: card art, flip and layout work; on a tall phone the board sits in the lower two thirds with empty table above it (the HUD area is not used by cards). Only the default Wooden Table and the Neon Arcade table, and the Animals and Ocean collections, were seen on the device. The other four tables and six collections were drawn in jest and rendered to SVG sheets by the art author, who inspected them, but I did not view them on the emulator. Collection art (SVG sheet inspection): 8 collections, 18–19 faces each, original vector drawings. Weakest art: the Cozy Room and Neon table backgrounds (soft lamp and sun).

Not verified: a 360×640 dp device, tablets, Time Attack / Limited Moves / Preview HUD states on the device, the matched-pair glow and completion confetti (only unit-tested logic and a screen smoke test cover them).
