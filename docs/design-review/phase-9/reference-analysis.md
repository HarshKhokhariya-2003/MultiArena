# Phase 9 reference analysis

**What was and was not studied.** No gameplay video could be decoded or watched in this environment (AVFoundation cannot open the MP4, there is no ffmpeg or yt-dlp, and YouTube search pages cannot be opened). Nothing here claims to describe video content. The design was driven by the Phase 8.3 screenshots supplied by the user (chess board, game grid), the existing 8.1–8.3 visual system, and general knowledge of tournament and 3D mobile chess/checkers apps. Reference material is not bundled.

Design decisions taken from that material (all artwork is original):
- A readable, tabletop board with a visible frame and thickness, soft contact shadows and a gloss sweep; top view as default, a perspective view as an option.
- Turned Staunton-style silhouettes with cylindrical shading; for checkers, stacked discs with a visible side wall and a crowned king.
- Compact player strips (avatar, name, captured material / piece count, clock) above and below the board and a small action bar; the arena takes the remaining space.
- One-colour highlights: selection, last move, legal-move dots, capture rings, check glow.
