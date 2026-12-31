# casual2 sprites (Memory Match, Rock Paper Scissors, Quick Tap)

Original assets. Blender 5.3.1 (Cycles) renders: Memory Match card bodies, RPS hands, Quick Tap pads. Pillow/NumPy procedural: all stage/table backgrounds and nine-patch panels, card-back artwork and face icons (the icons are the game's own shape lists redrawn), fx/glow/sparkle/burst/ripple sprites, gloss bands and shadows. No third-party assets, no textures downloaded.
Per-game details (files, sizes, anchors, frame layout): `memory_match/README.md`, `rps/README.md`, `quick_tap/README.md`.
Build scripts: `art-src/blender/casual2_*.py`. Order: `casual2_bg.py`; Memory Match `casual2_mm_tex.py` -> Blender `casual2_mm_cards.py` -> `casual2_mm_faces.py` -> `casual2_mm_post.py <scratch>`; RPS Blender `casual2_rps_hands.py` -> `casual2_post.py <scratch> rps`; Quick Tap Blender `casual2_qt_pads.py` -> `casual2_post.py <scratch> qt`.
Sizes on disk: memory_match 5.8 MB, rps 6.2 MB, quick_tap 5.7 MB.
Not yet imported into Godot (no .import files, no .gd/.tscn changes made by this task).
