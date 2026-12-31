# Phase 11.3 art direction (applied so far)
- Camera: top-down orthographic with a 25-50 degree tilt baked into sprites (as in Sumo, Pool, Ping Pong); no runtime 3D.
- Light: key from top-left, soft fill, glossy specular on plastics, no hard baked cast shadows on rotating sprites (shadows are separate soft sprites drawn in Godot).
- Materials: glossy plastic mallets/pucks, brushed steel stadium, satin armour, scaled snake skins.
- Collision truth: every sprite is sized so its drawn body equals the collision radius (Air Hockey 27 / 13 units, Spinner 100 px = radius).
- Performance rules used: static scenery in its own canvas layer (drawn once), per-frame layer holds only moving things, one textured quad per object, one Line2D per snake, shared cached control skins.
- Palette: unchanged brand colours for HUD (red/blue duel, gold accent); game worlds keep their own palettes.
- Known inconsistency: the six 3D-rendered thumbnails from 11.2.1 still look softer than the 21 vector thumbnails. Unifying them is scheduled after the gameplay batches.
