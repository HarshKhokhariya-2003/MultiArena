# hungry_hippos (original, Blender-rendered; Pillow for neck texture/fx)
Coordinates: game centre `_c`, bowl R=470, MR=24, BASE=540, REACH=445. All sprites are 1 px = 1 game unit unless noted. Sprites face "up" (towards the bowl
centre) as drawn for the BOTTOM hippo (p1, red). The top hippo (p2, blue) is the same picture mirrored about the bowl centre line (`flip_v`), exactly like the current code.

| file | size | anchor / use |
|---|---|---|
| `head_p{1,2}_{open0..open5,happy,sad}.png` | 320x320 each (16 files) | **pivot (160,215)** = head centre (cranium) -> game `(0, tip_y + 105)`; the open mouth centre is ~(160,118), i.e. place the pivot ~105 px behind `tip_y` so the mouth sits on the catch point (`CAP_R` 70). `open0` = shut, `open1..open4` = 20/40/60/80 %, `open5` = fully open (lunge). Map: `out` -> open5, `hold` -> open5..open0 over `HOLD_T`, `back` -> open0..open4 over 0.2 s, ready/idle -> open4 (0.75). `happy` (mouth ~60 %, squinting eyes, blush) after a catch / when leading, `sad` (mouth shut, droopy lids, tears) when the rival scores / losing at the end. Light from upper-left (not mirrored for the top hippo; flip is fine). |
| `body_p{1,2}.png` | 480x320 | centre (240,160) = game `(0, BASE+100)` body ellipse centre (body ~ 390 wide). Neck joins at the top edge. Draw before the neck/head, behind the bowl rim. |
| `neck_p{1,2}.png` | 180x64 | seamless vertically. Draw as a vertical strip centred on x=0, from the body (`BASE+60`) up to `tip_y`, scaled to 144 units wide (0.8) with texture repeat (period 64 px = 51 units) or stretch. Head overlaps its top. |
| `marble_0..6.png`, `marble_gold.png` | 96x96 | marble diameter 76 px of 96; game MR=24 -> draw 96 px canvas at 60x60 units (scale 0.625, 1.6 px per unit). `marble_i` matches `MARBLE_COLORS[i]`. Gold has a raised star. Use `scale 0.72` for tray marbles as the code does. |
| `marble_shadow.png` | 96x96 | soft shadow, draw under marble offset (+3,+6) units. |
| `bowl_{wood,candy,ice}.png` | 1120x1120 | 1 px = 1 unit, bowl centre (560,560). Floor radius 470 (= R), rim outer radius ~522 (R+52). Includes a baked soft drop shadow (lower right) and printed guide rings. wood = green felt + walnut rim, candy = pink glossy floor with sprinkles + white rim, ice = glossy light-blue floor + blue rim (ids = `HhConfig.ARENAS`). Replaces the circle draws in `_paint_static` (background gradient `bg_top/bg_bottom` stays code-drawn). |
| `tray_p{1,2}.png` | 960x270 | the score tray rect `Rect2(60, 285|2095, vp.x-120, 270)`; red/blue rim, dark glass floor with 3x15 marble dimples at the code's marble positions (x=56+62c, y=50+54r). |
| `chomp_burst_strip.png` | 8 frames of 256x256 | 0.5 s one-shot at the catch position (replaces `burst`), tint by modulate. |
| `gold_sparkle_strip.png` | 6 frames of 192x192 | 0.4 s loop-free sparkle over gold catches. |

Memory (uncompressed): 28 MB total, of which each bowl is 5 MB (load only the chosen arena), heads 12 x 0.4 MB... load both players' heads (6.5 MB).
Not provided: score/"+3" text (game font), per-hippo ears/tail animation (heads and body are separate rigid sprites; neck stretch gives the lunge).
