# Benchmark games (Ping Pong, Sumo Battle, Pool) — checkpoint notes

Physics, rules and AI are untouched. Only drawing, HUD and controls changed.

## Shared pieces
- `ui/control_art.gd` (`ControlArt`): round_button (pressed/disabled/cooldown/active), joystick, dpad, power_slider, spin_selector, pad, score_plate, vector icons. Painters only; each game keeps its own TouchRouter, so multi-touch behaviour is unchanged.
- `GameBase.safe` (from `SafeArea`) is used by the Pool HUD (starts below the cutout, right of the pause button) and the Ping Pong / Sumo top plates.

## Ping Pong
Blender table (cloth 912x1680 px mapped onto the physics ARENA), net, red/blue paddles, ball, baked shadows. Centre circle removed. Compact name+score plates. Ball sprite rotates with `ball_angle`.

## Sumo Battle
Blender dohyo (inner radius 386 px = RING_RADIUS) and 7 animation sets per wrestler chosen from engine state. Dust sprites, soft shadow, new joystick/Charge/Guard buttons with cooldown sweep. HUD chip clamped under the safe top inset.
Known limits: no rig, face points to camera so it reads upside-down when facing away; legs mostly hidden; sprite frames are not synced to exact engine timers (visual only).

## Pool
Blender table (cloth rect 832x1664 px at 96,192 mapped onto TW x TL), 16 ball sprites, cue sprite, shadows. HUD rebuilt: two compact player cards + label strip + status strip below `safe.y`; table top moves down on devices with a larger cutout. Spin selector and horizontal power slider use ControlArt.
Known limits: ball sprites do not roll/rotate (they translate only); the old procedural rolling numbers were dropped. Cue is drawn over the control panel edge when aiming from the bottom.

## Evidence
- Emulator (Pixel_9_Pro AVD, cold boot): `benchmarks/*.png`, `main-app/after/*.png`.
- Recordings (720x1280, screenrecord): `recordings/{pool,sumo,pingpong}-gameplay.mp4`. The first Pool recording attempt at full size failed (codec) and fell back to 720x1280. Inputs were scripted with adb swipes, so they show the game running, not skilled play.
- Tests: full suite `TESTS_DONE tests=478 failed=0`; smoke `SMOKE_DONE fails=0 games=27 ready=27`.
- Not done: physical device, hardware multi-touch, iOS, listening to sounds, frame-time/memory measurements (no performance-report yet), Sumo guard-button move and bigger sprites (applied after the last full test run; deployed, not re-screenshotted).
