# Migration progress

Branch: `godot-migration`. The React Native app is untouched.

| Stage | Status |
| --- | --- |
| A Audit and Godot setup | Done except the items below. Godot 4.8 and templates installed; iOS preset (`com.multiarena.godot`), unsigned device build succeeds, simulator build fails (template limitation, see ios-export.md); feature-parity matrix generated; empty project boots on macOS (headless import and run succeed) and on the Android emulator; debug APK exports and installs. Audit document written. Not done: iOS simulator run, baseline screenshots of the React Native app (earlier phase screenshots exist), reference-video analysis (videos cannot be watched here; same limit as before). |
| B Visual identity and shell | Done and verified on the Android emulator (screenshots in `docs/design-review/phase-11.1/main-app/after/`): design tokens and Theme resource, logo, animated splash, home hub, 27-game collection with category chips and favourites, game setup screen (mode, difficulty, how-to-play), settings (sound, music, vibration, reduce motion, graphics quality), persistence. Tests: 65 assertions pass (registry, save) and every scene loads headless. Not done: sound effects/music (no audio manager yet), real two-finger test, Recently Played strip on home, Profile/Statistics/Tournament screens (see below), tablet and small-screen checks, iOS. No game is playable in Godot yet: START is disabled with an honest label. |
| C Shared engine systems | Done and verified, with gaps listed. Lifecycle, touch router, stick maths, fixed stepper, AI scheduler, audio manager with buses/pool/packs, match statistics, GameBase with countdown/pause/results/background handling. 24 headless tests (167 checks) pass, including an end-to-end match on the developer harness with two simultaneous synthetic touches. Checked on the emulator via the harness: countdown, tap scoring in both halves, pause sheet, results sheet (screenshots in `docs/design-review/phase-11.1/engine/`). Gaps: real two-finger input not tested; sound is only unit-tested (nothing was listened to; the copied WAVs are the old generated ones and still need replacing in Stage D); no frame/physics/AI timing measurements; Statistics and match-history screens not built; lifecycle pause on real app-background not exercised on a device; fixed stepper unused until Stage D. |
| D–H Games | All 27 games rebuilt in Godot (`godot_ready` true for every entry). Details in the sections below. |
| I Feature parity | Profile, statistics, history, Recent filter, Android Back. See Stage I. |
| J Final verification | Done with the gaps listed in Stage J. |

Existing RN features still to carry over: profile, statistics, match history, tutorial, and any tournament/challenge flow. They were not re-read in Stage B.

Resuming: `cd multiarena-godot && godot --path .`; export with the command in `android-export.md`.

## Stage D (Ping Pong and Spinner Battle built; awaiting your review)
* Ping Pong: PPPhysics/PPEngine/PPAI ported from the RN rules and constants; ball sub-stepped (no tunnelling, tested at 30/60/120/240 Hz); AI per difficulty with a human speed limit; playable scene (table, net, shaded paddles, ball shadow/trail/spin mark, impact rings, sparks, shake that respects Reduce motion, scoreboard outside the table); direct-drag control; shared pause/results; setup chips for First to 5/7/11 and Rounds 1/3/5 (remembered per game).
* Sound: six new sounds synthesised by `tools/make_pingpong_sounds.py` (three paddle variants, wall, serve, score). File analysis only: peaks 0.6-0.8, no clipping, de-clicked ends. Nobody has listened to them yet.
* Tests: 37 pass (physics/AI maths, a full AI match, two simultaneous synthetic touches).
* Emulator (single pointer via adb): one-player and two-player matches, setup chips, pause, automatic pause when the app goes to the background and returns, Low/Medium/High compared (Low: no trail, fewer effects; High: table banding and trail). Screenshots in `docs/design-review/phase-11.1/games/ping-pong/after/`.
* Not verified: two real fingers on a device; how the sounds sound; frame timing and battery; table themes from the RN version were not ported (single original look); results screen and multi-round flow only covered by unit/headless tests, not played to the end on the emulator.

### Spinner Battle
* Ported from the RN rules and constants: spinner stats to physics, energy drain, boost (cost, cooldown, attack bonus, speed cap), contact impulse with attack/defence, hit cooldown, ring-out and spin-out, four arenas with different friction/traction/braking, the six spinners. The computer uses the RN decision logic (edge caution, lead, boost, dodge, push-outward) behind a reaction delay, through the same stick and boost inputs, with a speed cap below the human limit on easier levels.
* Scene: raised metal arena wall, concave shaded floor with spokes and edge ticks, per-arena looks (lava glow, neon glow, ice cracks), six distinct spinner designs (blades, core, light), shadows, boost trail, hit rings and sparks, shake (respects Reduce motion), falling animation, RING OUT / SPIN OUT / DOUBLE KO banners, compact HUD chips with energy bar and round pips, floating stick plus a boost button with cooldown ring, mirrored controls and rotated labels for the top player in two-player mode.
* Setup: rounds (best of 1/3/5/7), your spinner, Player 2's spinner (two-player only), arena. The computer picks a random spinner.
* Sounds: new original hit (light/heavy), boost, launch and low-energy sounds synthesised by `tools/make_spinner_sounds.py` (file analysis only, nobody has listened). The engine-hum loop is not played yet.
* Tests: 50 pass. Engine tests (stat scaling, speed limit, ice vs classic, boost cost/cooldown/cap, one hit per contact, attacker strength, ring-out/spin-out/double ring-out, reset) and scene tests (full best-of-3 against the computer, two simultaneous touches steering independently and boosting).
* Behaviour note, not a bug: against an idle player the computer ends a round in about 2 s on Medium/Hard (1.8-2.0 s including the 0.9 s result animation) and 2.3-5.6 s on Easy (measured headless over 20 seeds). A touch that starts during the countdown is ignored until released.
* Not verified: two real fingers; how it sounds; frame timing; Low/Medium/High compared on screen only for Ping Pong; no time-limit or sudden-death option (the RN default is untimed, so they never trigger); a simultaneous elimination is replayed rather than scored as a draw; the engine-hum loop; spinner art at small size has not been judged on a physical phone.
* Fixed along the way: Ping Pong's "Rounds 3" now means best of 3 (first to 2), not first to 3.

## Stage E: Air Hockey (first action game)
* Ported from the RN rules: striker clamp (own half, corner guards, goal posts), striker speed/acceleration limits, hit response with striker mass and impulse cap, goal detection by line crossing, side/end walls with a goal mouth, posts, corner guards, stuck-puck release, shot clock (a puck at rest 6 s is passed to the other half), serve/goal delays, shots and saves statistics. The puck moves in sub-steps (at most about 6 units) so it cannot tunnel through a striker.
* Computer: port of the RN state AI (defend / intercept / attack / recover, bank shots on Hard) with reaction delay and a speed cap on easier levels. Two additions found by testing: it never stands in front of a puck that is near its own goal, and when recovering it goes around a puck instead of shoving it toward its own net (the first version scored own goals).
* Scene: raised table frame with thickness, air-hole texture on High, centre line and circle, goal arcs, glowing posts, corner guards, thick strikers with a raised handle, puck with thickness and trail, hit rings and sparks, goal flash, shake (respects Reduce motion), compact score chips (rotated for the top player in two-player mode). Four tables: Arcade, Neon, Galaxy, Gold (look only). Direct touch: the striker follows the finger.
* Setup: goals to win 3/5/7/10, rounds 1/3/5, table.
* Tests: 69 in total pass (20 new engine checks over 3000 asserts including 20 fast-puck runs, 2 scene tests: AI match to the goal target; two simultaneous synthetic touches).
* Emulator (single pointer only): setup options, one-player play with hit ring, the computer scoring, two-player layout with rotated label, Neon table, full match to the results screen (3 goals), Play Again. No script errors in logcat.
* Not verified: two real fingers, sound quality (reuses the existing four Air Hockey WAVs), frame timing, Galaxy and Gold tables on screen, Low/Medium/High on screen for this game.
* Deviations: no match timer or overtime (untimed like the RN default); the RN "relative" control mode and sensitivity are not ported (direct touch only, as the Phase 8.3 brief asks).

### Sumo Battle (Stage E)
* Ported from the RN rules and constants: wrestler stats to size/mass/speed/power/resistance/stamina, walk acceleration and braking (grip scales both: the Ice Ring slides), Charge (committed dash, 30 stamina, cooldown, recovery), Guard (held, drains stamina, strong resistance, winded when empty), contact impulse with power/resist and caps, stagger, clinch breaker, speed cap, ring-out and simultaneous ring-out (replayed). Computer: port of the RN AI (brace for a charge, edge caution, aim noise, charge when lined up, hold-centre on Hard) with a reaction delay.
* Scene: raised dohyo with straw rope, bale posts, start lines and per-ring decoration (wood dojo, mountain temple, ice, championship crowd); top-down wrestlers drawn by code with a belt in the player colour (red/blue) and the character colour on the knot, topknot, face that changes with the action (fierce, steady, startled, tired), arms and feet that animate, lean on charge, wobble when staggered, shrinking fall on ring-out; dust, hit and guard rings, shake (respects Reduce motion); HUD chips with stamina bar and round pips; floating stick plus Charge (cooldown ring) and Guard (hold) buttons; mirrored controls for the top player.
* Setup: rounds 1/3/5/7, your wrestler, Player 2 (two-player only), ring. The computer picks a random wrestler.
* Sounds: new original body (light/heavy), charge, guard and step sounds from `tools/make_sumo_sounds.py` (checked by file analysis only; nobody has listened).
* Shared fix: the results screen now shows round wins (for example 0:2) when a match has several rounds, instead of the points of the last round. Affects Ping Pong, Spinner Battle and Sumo.
* Tests: 87 pass in total. Sumo adds 39 engine checks (stats, limits, ice, charge, guard, hits, ring-out, replay, clinch, AI vs AI, AI vs idle) and 10 scene checks (best-of-3 against the computer; two simultaneous touches steer, hold Guard, tap Charge).
* Emulator (single pointer only): setup, one-player play, two-player layout with rotated chip and cooldown ring, ring-out banner, results with round tally. No script errors in logcat.
* Not verified: two real fingers on a device, how the sounds sound, frame timing, Temple/Ice/Championship rings and Low/Medium/High on screen for this game, wrestler art at small size on a physical phone.
* Deviations: no round timer or sudden death (the RN default was untimed); a double ring-out is replayed.

### Sword Duel (Stage E)
* Ported from the RN rules and constants: fighter stats to speed/damage/defence/stamina regen/swing speed, the combat state machine (idle, moving, windup, attacking, recovery, blocking, dodging, hit stun, guard break, defeated), light and heavy swings (tap or hold), one hit per swing, reach and arc, clash when two swings meet, block arc and cost, perfect block in the first 0.16 s (attacker staggered), guard break when stamina runs out (chip damage), invulnerable dodge dash with cooldown and cost, stamina regen after a pause, input buffering, knockback and stun. Round timer with health decision, sudden death when level (first damage is final).
* Computer: port of the RN AI (block/dodge a visible swing after a reaction delay, punish recovery and stun, heavy attacks on a blocker). Fix found while testing: the ported spacing left only a few units where the computer would swing, so Hard attacked less than Easy. It now closes to reach and only backs off when crowded. Idle-player knockout times on this build: Easy 28-55 s, Medium 13-28 s, Hard about 10 s.
* Scene: four arenas (courtyard, bamboo temple, desert fortress, moonlight) with a raised floor, tiles or planks, and backdrop; six fighters drawn from above with their own helmets (plume, topknot and headband, horns, hood, crown), cape, shoulders, feet, belt in the player colour; sword with crossguard, windup, swing with trail (gold for heavy), recovery, raised guard, afterimages on dodge, dazed stars on guard break, victory pose; hit/block/perfect/clash/dodge/guard-break effects with sparks, pop-up text (PERFECT!, DODGE, GUARD BREAK), shake (respects Reduce motion); HUD chips with health, stamina, round pips and timer; floating stick plus Attack (hold ring shows when the heavy swing will start), Block and Dodge (cooldown ring) buttons; top player mirrored, and their stick is turned round like the RN version.
* Setup: rounds 1/3/5/7, your fighter, Player 2 (two-player only), arena, round time (no limit/60/90/120). The computer picks a different fighter from yours.
* Sounds: new original swing (light/heavy), hit (light/heavy), block, perfect block, clash, dodge, guard break and knock-out sounds from `tools/make_sword_sounds.py` (checked by file analysis only; nobody has listened).
* Tests: 107 pass in total. Sword adds 50 engine checks (stats, timeline, once-per-swing, heavy, reach, stamina, block, perfect block, guard break, dodge, clash, knockout, timer and sudden death, stalemate replay, floor limits, reset, AI Hard vs Easy, AI vs idle) and 11 scene checks (a best-of-3 against the computer; two simultaneous touches steer both fighters, Block hold/release, Attack, Dodge). One Sumo scene test was relaxed because a Hard computer can legitimately finish round one before the check.
* Emulator (single pointer only): setup (all five option rows fit), one-player and two-player layouts, Moonlight and Courtyard arenas, walking with the stick, swings spending stamina, a hit lowering health, top player's chip and buttons mirrored with Dodge clear of Pause. No script errors in logcat.
* Not verified: two real fingers on a device, how the sounds sound, frame timing, Bamboo and Desert arenas and the other fighters on screen, Low/Medium/High for this game, perfect block / guard break / clash effects on screen (covered by engine tests only), the victory pose.
* Deviations: a double knock-out or a stalled overtime (20 s) replays the round instead of recording a draw; the game-list tile still uses the old simple crossed-swords art.

## Stage E — Snake Battle (Godot)

Ported from the RN rules: `games/snake_battle/` (`sn_data`, `sn_engine`, `sn_ai`, scene). Floating stick + Boost button per player, three modes (Classic, Score Challenge, Power Battle), 8 snake skins, 5 arenas (Garden, Neon, Desert, Frozen, Space) with solid obstacles, fruit (normal/golden/energy/crystal), five power-ups, shield/head-on rules, score-mode respawn and overtime, AI Easy/Medium/Hard. New original sounds from `tools/make_snake_sounds.py`.

**Verified:** 130/130 unit+scene tests (51 engine/AI checks, 5 scene checks), smoke ready=6, Android emulator: setup screen (START now fits — banner shrinks for games with option rows), one-player Garden match (stick steering, fruit, power-up coin, boost ring), two-player Desert layout (mirrored top controls, rotated chip), no script errors in logcat.

**Not verified:** two real fingers at once, sound quality (not listened to), frame timing, Neon/Frozen/Space arenas and most skins on screen, Low/Medium/High comparison, results screen visuals.

**Deviations:** Frozen arena is always slippery (no separate toggle); survivor bonus not shown; score is informational in Classic/Power; double elimination or level overtime replays the round.

Screenshots: `docs/design-review/phase-11.1/games/snake-battle/after/`.

## Stage E — Racing Cars (Godot)

Ported from the RN rules: `games/racing_cars/` (`rc_data` cars/tracks/tuning, `rc_track` geometry, `rc_engine` vehicle model + laps, `rc_ai`, scene). Bicycle-model physics with tyre slip, weight transfer, handbrake drift, nitro, surfaces (asphalt/dirt/snow/ice/grass/sand), wall and car-to-car contact, ordered checkpoints (reversing or skipping never counts a lap), stuck recovery with a +4 s penalty, ranking, finish grace. 10 cars, 6 tracks (Rookie, City, Desert, Forest, Snow, Grand). AI follows the racing line with a curvature speed plan; difficulty changes pace/braking/reaction/overtaking only (no rubber-banding). Modes: Race (vs computer or two players) and solo Time Trial. Five touch buttons per player (steer left/right, gas, brake, nitro; two fingers at once), optional Auto-accelerate. Track is drawn from cached meshes; follow camera (one player) or whole-track shared view (two players). Engine/skid loops and one-shots are new, generated by `tools/make_racing_sounds.py`.

Also: setup screen now scrolls and uses tighter spacing for games with option rows (Racing Cars has six).

**Verified:** 149/149 tests (82 checks on geometry, physics, laps, AI, resolution; 12 scene checks incl. two fingers and two-player independence), smoke ready=7. Both AI cars finish a lap on all 6 tracks with no rescues; hard lap times 15–26 s, easy 22–37 s; hard < medium < easy. Android emulator: setup, one-player Time Trial with follow camera and minimap, two-player shared view with mirrored controls, no script errors in logcat.

**Not verified:** two real fingers on a device, sound quality (loops/one-shots not listened to), frame timing, Desert/City/Snow/Forest/Grand tracks and most cars on screen, Low/Medium/High comparison, results screen.

**Deviations:** Championship mode, ghost replay in Time Trial, the steering-wheel widget, camera/zoom/sensitivity/control-size options and persistent lap records are not ported yet.

Screenshots: `docs/design-review/phase-11.1/games/racing-cars/after/`.

## Stage E — Penalty Shootout (Godot)

Ported from `src/games/penaltyShootout/` (rules, shot physics, goalkeeper, computer players). Code: `multiarena-godot/games/penalty_shootout/` (`pen_data`, `pen_physics`, `pen_keeper`, `pen_engine`, `pen_ai`, scene).

- **Rules:** Classic (5 kicks each), Quick (3), Target Challenge (no keeper, painted targets worth 1–3). Roles swap every kick; early finish when a side cannot be caught; sudden death in pairs; draw after a cap. Ended through a new `MatchLifecycle.finish_match(player)` (-1 = draw) because the winner comes from the shoot-out rules, not a score target.
- **Shot:** swipe from the ball; direction and length set the aim, speed and length set power, a bent swipe curls the ball (Magnus). The same solver and error model apply to people and the computer. Swept collisions against posts, crossbar, nets, ground and the keeper's body parts (capsules).
- **Keeper:** drag to walk, flick to dive (low/middle/high), tap to jump. Human and computer keepers share one physical limit set; difficulty only changes how the computer decides.
- **Two players:** one device, each half of the screen is one player; the picture turns upside down when player 2 shoots. Score cards are drawn upright for each side.
- **Look (new, original):** perspective pitch, stands with a swaying crowd, goal with a net that ripples on impact, drawn goalkeeper built from the collision shapes, spinning footballs (8 designs), 5 stadiums, aim guide with power ring, confetti.
- **Sounds:** regenerated with `tools/make_penalty_sounds.py` (layered, noise-based; looping crowd bed).
- **Setup options:** mode, target kicks, your ball, player 2 ball, goalkeeper kit, stadium, aim guide.

**Verified:** `TESTS_DONE tests=169 failed=0` (before the last lifecycle test; the lifecycle file re-run alone: 39 checks pass), smoke `fails=0 ready=8`. Engine test file: 98 checks (rules, swipe analysis, projection, solver accuracy, goal/miss/post/save, keeper gestures, local flip, target mode, computer-vs-computer shoot-outs finishing). Shot solver measured at about 2 ms in the headless run. On the Android emulator: setup, one-player shot, save, computer goal, aim guide, role swap to keeper, two-player layout; logcat showed no script errors.

**Computer measured in headless runs (not tests):** easy/medium/hard shooters scored 21/27, 23/25, 20/20 against a keeper that does nothing; as keeper against fixed shots at 24 m/s it saved 0/33, 12/25, 12/25 (easy/medium/hard).

**Not verified:** a keeper dive on screen (only unit/scene-tested), Target Challenge and the other stadiums/balls/keeper kits on screen, Low/Medium/High quality, results screen on device, two real fingers, audio quality (not listened to), frame rate, physical device.

**Not ported:** sensitivity option, goalkeeper characters' individual animations, replay.

## Stage E — Basketball Shoot (Godot)

Ported from the React Native game into `multiarena-godot/games/basketball/`: `bb_data.gd` (tuning, 7 positions, 8 balls, 5 courts, AI profiles), `bb_physics.gd` (gravity, drag, backspin lift, swept collisions with a 24-segment rim, bracket, backboard window, floor, walls; perspective lane camera; speed solver), `bb_engine.gd` (rules, swipe handling, aim assist, scoring, modes, stats), `bb_ai.gd` (the computer performs a real swipe measured by the game's own analyser), `basketball_game.gd/.tscn` (scene, HUD, drawing). Modes: Classic (turns, extra shots on a tie), Time Attack (two lanes at once, clock, sudden death), Moving Hoop (swinging hoop, no aim assist). Arcade bonuses (swish, combo) in the non-classic modes. New original sounds: `tools/make_basketball_sounds.py`.

Verified: 188 headless tests pass (engine 86 checks, scene 10 checks, rest unchanged); smoke run `fails=0 games=27 ready=9`; on the Android emulator: setup screen, Classic one-player, a swipe shot (overshot and was scored a miss), the turn passing to the computer, Time Attack with two lanes where the computer lane scored. Computer levels measured in headless play (60 shots each): easy 10, medium 18, hard 44 baskets.

Not verified: Moving Hoop and other courts, balls and shooting spots on screen, the aim guide on screen, two-player layout, results screen on device, audio by ear, frame rate, a physical device, two real fingers.

Known deviation: the hard computer is weaker against the Moving Hoop (about 11 of 40) than on a fixed hoop; the stationary-hoop levels are tuned.

## Stage F — Mini Golf (Godot)

Ported into `multiarena-godot/games/mini_golf/`: `golf_data.gd` (surfaces, 12 balls, course loader), `golf_hole.gd` (parsed hole, wall list built from footprint rims, spatial grid), `golf_sim.gd` (rolling physics, slopes, ramps and launch, windmills, sliders, gates, bumpers, hole capture with lip-outs, water and out-of-bounds), `golf_nav.gd` (route-finding distance field), `golf_rules.gd`, `golf_ai.gd` (time-sliced planner, 5 levels), `mini_golf_game.gd/.tscn`. The 8 courses x 6 holes are exported from the original course files to `resources/golf_courses.json`. Stroke play and match play (early finish), playoff holes, 3 or 6 holes, aim guide (short/full/off), 12 balls, 6 putters. New original sounds: `tools/make_golf_sounds.py`.

Verified: 203 headless tests pass (physics, rules, 48-hole reachability, AI holing out the first hole of every course, whole-scene tests); smoke `fails=0 games=27 ready=10`; Android emulator: setup, first hole of Garden Meadows with the drag-back aim guide and putter, a putt rolling, Ancient Temple hole 1 (gate).

Not verified: the other courses and mechanics on screen (windmills, ramps, water, sand), the computer's turn on device, two players, results screen on device, audio by ear, frame rate, a physical device.

Deviations: no decor (trees, flowers), no slider control mode, no camera zoom, no mid-match save/resume. Each player plays the whole hole in turn and the obstacle clock restarts for each turn; the computer plans for a time about 2.4 s ahead and times its putt to match.

## Stage F — Pool Billiards (Godot)

Ported into `multiarena-godot/games/pool/`: `pool_data.gd` (constants, six table themes, eight cue designs), `pool_sim.gd` (rigid-sphere physics at 240 Hz: sliding-to-rolling cloth friction, ball-ball impulse with throw, cushion impulse exchanging side spin, six pockets with jaws), `pool_rack.gd` (8-ball triangle, 9-ball diamond, foot-spot re-spot), `pool_rules.gd` (8-ball with called 8, open table and group assignment, break rules, ball in hand; 9-ball rotation, push-out, three-foul rule), `pool_predict.gd` (aim guide taken from the same physics), `pool_ai.gd` (five levels, geometric candidates for direct/bank/combination shots, the best verified by physics runs, time-sliced), `pool_game.gd/.tscn` (portrait table, relative-rotation aiming, spin dial, power bar, ball in hand, pocket calling, shot clock, racks). Sounds regenerated with `tools/make_pool_sounds.py`. Setup options: game, racks, table, cue, aim guide, shot clock.

Verified: `TESTS_DONE tests=233 failed=0` (pool engine/rules/AI 242 checks, scene 20 checks); smoke `fails=0 games=27 ready=11`; Android emulator: setup screen, ball in hand and placement, aiming with the physics guide, a break (balls scatter, illegal-break foul shown), the computer's turn, the next human turn.

Not verified: 9-ball and push-out on screen, pocket calling and 8-ball finish on screen, spin/english on screen, other tables and cues, two-player layout, results screen on device, shot clock on device, audio by ear, FPS, a physical phone. The aim guide costs about 40 ms per update on a desktop (throttled to every 140 ms); phone cost not measured.

Deviations: no zoom view, no mid-match save/resume, no aim-lock/precision toggles. Table is drawn portrait (long side up the screen).

## Stage G — Dots and Boxes (Godot)

New game: it was never built in the React Native app, so there was no source to port; designed directly in Godot. `multiarena-godot/games/dots_boxes/`: `dots_board.gd` (rules on a bit mask: 3x3, 4x4 or 5x5 boxes, a completed box is claimed and the same player moves again), `dots_ai.gd` (easy, medium, hard: medium never gives a third side while a safe line exists and opens the smallest chain when forced; hard also double-deals to keep control and solves the position exactly once 13 or fewer lines remain), `dots_data.gd` (four paper themes), `dots_game.gd/.tscn` (slide to choose the nearest free line, lift to draw; lines coloured by who drew them, claim pop animation, best-of 1/3/5 games, two players or computer). Sounds generated with `tools/make_dots_sounds.py`. Setup options: board size, games, paper, who starts.

Verified: engine, solver (against brute force on small positions) and computer (hard beats easy 9+ of 10 and medium 6+ of 10 in simulated 3x3 games) and scene tests pass; full run 249 tests, smoke `fails=0 games=27 ready=12`; Android emulator: setup, drawing lines by tap, computer reply, a claimed box.

Not verified: slide-then-lift preview on a real touch screen, 5x5 board on device, best-of-3/5 flow on device, two-player mode on device, results screen, audio by ear, FPS, a physical phone. The hard computer's play outside the endgame is a heuristic, not a full strategy engine, so a strong human can beat it.

## Stage G — Naval Battle (Godot)

New game: never built in the React Native app, so designed directly in Godot. `multiarena-godot/games/naval_battle/`: `naval_board.gd` (10x10 or 8x8 waters, classic/quick/armada fleets, legal placement, random fleets, firing with hit/sunk reporting), `naval_ai.gd` (easy: random; medium: checkerboard hunting then follows a hit along its line; hard: counts every legal position of the surviving ships and fires at the likeliest square), `naval_data.gd` (four water themes), `naval_game.gd/.tscn` (drag a ship to move it, tap to turn it, Shuffle, Ready; tap a square to aim, press Fire; shell flight, splash and explosion effects; sunk ships revealed; best of 1/3/5 battles; optional "shoot again after a hit"; two players on one device with hand-over screens that hide the boards). Sounds generated with `tools/make_naval_sounds.py`.

Verified: board and computer tests (hard needs fewer shots than medium, medium fewer than easy, on average over 12 seeded fleets), scene tests (placement by touch, firing, computer reply, battle end, hand-over flow); full run 260 tests, 0 failed; smoke `fails=0 games=27 ready=13`; Android emulator: setup, placement screen, aiming, firing, the computer's reply and the turn coming back.

Not verified: dragging ships on a real touch screen, sunk-ship and win screens on device, 8x8 board, armada fleet, other themes, two-player hand-over on device, results screen, audio by ear, FPS, a physical phone. Known gaps: the placement screen has no on-screen hint line (the how-to is on the setup screen); no mid-match save.

## Stage G — Barrier Battle (Godot)

New game: never built in the React Native app, so designed directly in Godot (a race-and-wall game in the Quoridor family; original art, no assets copied). `multiarena-godot/games/barrier_battle/`: `barrier_board.gd` (7x7 or 9x9 board, two-cell barriers on the grooves, jumps over an adjacent pawn with sideways steps when the jump is blocked, and a shortest-route check so a barrier can never wall a pawn in), `barrier_ai.gd` (easy: mostly walks the shortest route, sometimes dawdles or drops a barrier; medium: looks one action ahead; hard: looks two actions ahead, i.e. its action and the rival's best answer), `barrier_data.gd` (three boards), `barrier_game.gd/.tscn` (tap a lit square to step; press Barrier, slide to a groove and lift to drop it, with a ghost that turns red when illegal; steps-to-go and barrier counts on the cards; best of 1/3/5; two players on one device). Sounds generated with `tools/make_barrier_sounds.py`. Setup options: board size, barriers each (6/8/10), games, board look, who starts.

Verified: rules tests (steps, overlap and crossing refusals, no sealing in, jumps, win), computer tests (always legal, medium beats easy at least 9 of 12, hard blocks a rival one step from winning), scene tests (step by touch, computer reply, barrier by touch, game end, two players alternating); full run 273 tests, 0 failed; smoke `fails=0 games=27 ready=14`; Android emulator: setup, stepping, the computer's reply, placing a barrier.

Not verified: hard computer's thinking time on a phone (9x9, two-action look-ahead), a full game to the end on device, jumps on screen, 7x7 board, other boards, two-player mode on device, results screen, audio by ear, FPS, a physical phone. Hard is a two-action search with a simple distance evaluation, so a strong human can beat it. No pass-the-device screen is needed (all information is public).

## Stage G — Tic Tac Toe (Godot) and the shared "k in a row" engine

Ported from the React Native game (`src/games/ticTacToe`), keeping its boards, options and difficulty profiles. Built on a shared engine that Connect Four and Five in a Row will reuse: `multiarena-godot/games/line_games/line_board.gd` (any width/height/win length, optional gravity for Connect Four, undo, Zobrist hash) and `line_ai.gd` (wins and blocks first, then iterative-deepening negamax with alpha-beta and a transposition table over a window-count evaluation; easy/medium/hard profiles as in React Native). `games/tic_tac_toe/`: `ttt_data.gd` (3x3, 4x4 and 5x5 boards, five themes, six mark styles), `ttt_game.gd/.tscn` (tap a square; best of 1/3/5; turn timer 10-60 s that plays a random move when it runs out; hints; undo, which in a two-player game asks the other player to allow it; practice mode with hints, undo, redo and no timer; the computer searches on a worker thread so deep searches never freeze the screen). Sounds generated with `tools/make_ttt_sounds.py` (this replaced four existing sound files of the pack).

Also fixed: touch-drag scrolling did not work on the setup screen (buttons swallowed the touch), so START and the lower options were unreachable by finger for games with many option rows. New `ui/touch_scroll.gd` scrolls the container by finger drag and cancels any button press that began under the drag; attached to the setup screen and to the category chips.

Verified: engine tests (wins, draws, diagonals, gravity, undo and hash), computer tests (blocks, takes wins, hard never loses on 3x3 in 24 games and draws against itself, medium wins clearly more than it loses against easy), scene tests (tap and reply, occupied square refused, win ends the match, practice undo and redo, two-player undo needs consent, timer plays a move); a drag test for the scroll fix; full run 288 tests, 0 failed; smoke `fails=0 games=27 ready=15`; Android emulator: list tile, setup with all options, finger scroll to START, play, the computer's reply, win line with dimmed losing marks, results screen and Play Again.

Not verified: 4x4 and 5x5 on device, the other themes and mark styles on device, hint, undo, timer and practice on device (covered by scene tests only), two-player on device, audio by ear, FPS, a physical phone. Hard's search depth on a phone is untested: on larger boards it stops at its time budget, so it may play weaker than the React Native version there. The setup banner art for this game looks squashed (pre-existing).

## Stage G — Connect Four (Godot)

Ported from the React Native game (`src/games/connectFour`) on the shared "k in a row" engine built for Tic Tac Toe. `multiarena-godot/games/connect_four/`: `c4_data.gd` (Classic 7x6, Compact 6x5, Advanced 9x7 connect five; five themes; six disc styles), `c4_game.gd/.tscn` (extends the Tic Tac Toe scene, so the match flow is shared: best of 1/3/5, turn timer, hints, undo with consent in two-player games, practice mode with redo; adds the gravity pieces: slide along the board to line up a column and lift to drop, a preview disc and landing ring, falling discs with a small bounce, a full-column shake, a frame with holes). The computer uses the shared search with the React Native Connect Four profiles (`LineAI.profile_gravity`). Sounds generated with `tools/make_c4_sounds.py` (replaced four existing sound files of the pack). Small refactor of the Tic Tac Toe scene so the sound pack and the title line can be overridden.

Verified: computer tests on gravity boards (takes a win, blocks a vertical three and the only open end of a bottom-row three, hard beats easy in simulated 6x5 games with at most 1 loss in 12), scene tests (a tap drops to the bottom and stacks, a vertical four wins and ends the match, the computer replies on the 9x7 board, undo in practice); full run 295 tests, 0 failed; smoke `fails=0 games=27 ready=16`; Android emulator: list tile, setup, play against the computer (discs stack, computer replies).

Not verified: the other boards, themes and disc styles on device, hint, undo, timer and practice on device (scene tests only), the win line and results screen on device (same code as Tic Tac Toe, which was checked), two-player on device, audio by ear, FPS, a physical phone. Hard's search depth on a phone is untested: it stops at its time budget (1 s on 7x6), so on a slow phone it may play weaker than the React Native version, which searched to depth 12.

## Stage G — Five in a Row (Godot)

- Ported to `multiarena-godot/games/five_in_a_row/`: boards 9×9 / 15×15 / 19×19, freestyle or exact-five rules, 5 themes, 6 stone styles, best-of games, turn timer, undo, hints, practice mode, confirm-each-stone, pinch zoom / pan with a reset button, last-move ring, win line with dimmed stones, "Threat!" warning after the computer makes a four or open three (when hints are on).
- Shared engine: `LineBoard` gained an `exact` flag. New `GomokuAI` (window-score search near existing stones; easy random, medium depth 3, hard iterative deepening to ~1 s) runs on a worker thread. `ttt_game.gd` gained overridable `_ai_choose` / `_hint_choose`.
- New sounds from `tools/make_g5_sounds.py`. Tests: `test_gomoku.gd` (40 checks), `test_g5_scene.gd` (13 checks). Full suite 305 tests, 0 failed; smoke ready=17.
- Verified on the Android emulator: list tile, setup screen, stones placed by tap, computer reply. A bug found there (my `_input` override blocked the touch router) was fixed.
- Not verified: pinch zoom and pan on a device (adb injects one finger only; covered by scripted tests), other boards, themes and styles on device, audio by ear, FPS, a physical phone, Hard AI thinking time on a phone.

## Stage G — Checkers (Godot)

- Ported to `multiarena-godot/games/checkers/`: American 8×8 and International 10×10 (flying kings, men capture backward, longest capture required), mandatory captures with glowing pieces, multi-jump by tapping each landing square, drag to move, crowning, three-fold repetition and quiet-move draws, resign (tap twice), undo, hints, practice mode, move log, 6 board themes, 6 piece styles, side choice, animated moves and jumps.
- Rules in `ck_pos.gd`, game history in `ck_game.gd`, five-level computer in `ck_ai.gd` (iterative-deepening alpha-beta over whole turns, runs on a worker thread; strength levels are uncalibrated and no rating is claimed). New sounds from `tools/make_ck_sounds.py`.
- Tests: `test_checkers.gd` (34 checks: openings, mandatory and multi captures, promotion, flying kings, longest capture, undo, draws, computer legality, medium vs beginner) and `test_checkers_scene.gd` (13 checks). Full suite 317 tests, 0 failed; smoke ready=18.
- Verified on the Android emulator: list tile, setup screen, selecting a piece with target dot, moving it, computer reply, move log.
- Not ported: the perspective camera option and the interactive tutorial lessons of the React Native version; saved-game restore. Not verified: drag on device, captures and kings on device, International board on device, other themes and pieces on device, audio by ear, FPS, a physical phone, Expert thinking time on a phone.

## Stage G — Chess (Godot) — Stage G complete

- Ported to `multiarena-godot/games/chess/`: full rules (castling, en passant, promotion with a chooser, check, checkmate, stalemate, insufficient material, claimable threefold and fifty-move draws, automatic fivefold and 75-move draws), SAN move list, clocks with increment (bullet to classical) and flag-fall rules, five-level computer on a worker thread, hints, undo, resign (tap twice), draw claim, practice mode, side choice with board flip, captured pieces and material difference, 6 board themes, 6 original piece sets drawn from polygons (no images), tap or drag moves, animated moves including castling and captures.
- Engine: `chess_pos.gd` (rules, SAN), `chess_game.gd` (history and end rules), `chess_ai.gd` (iterative-deepening alpha-beta, transposition table, capture quiescence, MVV-LVA ordering). GDScript is much slower than a native engine, so the depth the higher levels reach on a phone is lower than their caps; no rating is claimed.
- Bug found by the tests: unstable sorting of tied root scores let a bound beat the true best move (the computer missed a free queen); fixed with a stable order. The same fix was applied to the Checkers computer. The passed-pawn test was also corrected.
- Tests: `test_chess_rules.gd` (30 checks: perft 1–3 from the start, Kiwipete 1–2, positions 3 and 5, SAN, en passant, promotion, castling rules, draws), `test_chess_ai.gd` (21 checks: mate in one, takes a free queen, legal moves at every level, undo, resign, timeout, repetition, hard vs beginner), `test_chess_scene.gd` (10 checks). Full suite 330 tests, 0 failed; smoke ready=19.
- Verified on the Android emulator: list tile, setup screen, piece selection with legal squares, e4, computer reply, move log.
- Not ported: perspective camera, interactive lessons, saved-game restore. Not verified: drag, promotion chooser, castling, clocks, hints and undo on a device (covered by tests), other themes and piece sets on device, audio by ear, FPS, a physical phone, how long Hard and Expert take to move on a phone.

### Chess move smoothness fix (follow-up)

- Reported: pieces looked like they jumped instead of sliding. Measured on the Android emulator with a temporary frame-time log: a move rendered only 2 frames (about 135 ms each).
- Causes found and fixed: every piece shape was re-triangulated every frame (now built once as cached meshes); the whole board, HUD and text were redrawn every frame (the static board is now its own layer drawn once, the HUD its own layer redrawn only when something changes, and the piece layer redraws every frame only while something moves); the move animation was advanced on the physics tick (now on render time); dragging a piece and dropping it made it jump back to its start square and slide again (now it slides from where it was dropped); the computer's search runs at low thread priority. Move time is 0.5 s with an eased curve. The Checkers animation got the render-time and low-priority changes too.
- Result on the emulator: 9 frames per move instead of 2. The emulator itself runs an idle Chess screen at only about 18 fps and a move at about 12 fps, so it cannot show a 60 fps result. Frame rate on a physical phone has NOT been measured.
- Tuning after feedback that moves had become too slow and floaty: Chess move time is now 0.26 s and Checkers 0.18 s per step, both with a fast start and soft landing (ease-out) instead of a slow start. Tested by the scene tests and a Chess game on the emulator; how it feels at 60 fps on a physical phone has not been checked.


## Stage H — Rock Paper Scissors (Godot) — first Stage H game

- **Rules and computer:** `games/rps/rps_rules.gd` (standard and Lizard/Spock, ten winner/loser pairs with verbs, tally, match winner), `rps_ai.gd` (five levels ported from the RN opponent: random, last-move counter, favourites, repeat/transition/win-stay-lose-shift readers, and an adaptive ensemble for Expert). The computer's choice is decided from completed rounds only, so it cannot see the human's pending pick. Tests: `test_rps.gd` (balanced 5-hand rules, tally, levels get stronger: hard punishes a repeater, expert reads a cycle) and `test_rps_scene.gd` (lock rules, hidden hand-off, simultaneous play, timer auto-lock, match end).
- **Scene:** `games/rps/rps_scene.gd`. Best of 3/5/7/11 or endless, one player vs the computer or two players (pass the device with a hand-off screen, or both at once from opposite edges), optional 5/10 s pick timer, rules sheet, recent-rounds strip, six hand palettes, six stages, quick or full animation. Hands are original procedural vector art (five shapes). New sounds from `tools/make_rps_sounds.py` (generated, not listened to).
- **Checked:** unit tests; the real scene rendered on the desktop for visual review; a full match played with taps on the Android emulator (pick, lock, pump, reveal, score, next round, results screen). No physical-device testing.
- **Not ported:** saved-match resume, the RN per-hand-set art variations (palettes only), a per-hand statistics screen. Two-player modes are covered by tests and the desktop render, not played on the emulator.
- Shared fix: the results title now reads "YOU WIN!" instead of "YOU WINS!".

## Stage H — Quick Tap

Ported to Godot (`multiarena-godot/games/quick_tap/`): five reflex challenges played on a split screen against the computer (five strengths) or a second player on the same device: Reaction Duel, Speed Tap, Target Rush, Color Reflex and Precision Tap. Setup rows cover challenge, computer strength, rounds, time, false-start rule (lose / penalty / redo), GO signal, stage and animation. Logic lives in plain classes (`qt_duel`, `qt_color`, `qt_speed`, `qt_target`, `qt_precision`, `qt_ai`, `qt_config`) and is covered by `test_quick_tap.gd` (19 tests) and `test_quick_tap_scene.gd` (7 tests). The computer's plan never reads the human's timing.

Verified: unit and scene tests pass; desktop renders of the duel reviewed; on the Android emulator I played the Reaction Duel, Speed Tap (through to the results screen), and viewed Target Rush, Color Reflex and Precision Tap in play.

Not ported: Solo Challenge (40 levels with stars and progression) and saved progress. Taps are timestamped at processing time, not with hardware input timestamps, so millisecond readings are approximate. New sounds were generated by `tools/make_qt_sounds.py` and have not been listened to. Two-player split screen is covered by tests and desktop render only; no physical-device testing.

## Stage H — Memory Match

Ported to Godot (`multiarena-godot/games/memory_match/`): Versus (computer with five memory strengths, or two players on one device; "play again after a match" or "turn passes" rule), Solo, Time Attack, Limited Moves, Preview and a 30-level challenge ladder (pick the level in setup). Five board sizes (2x3 to 6x6), four original card sets of 18 faces each (Animals, Fresh, Space, Vehicles) drawn from shape data (`mm_faces.gd`), a card back per set, and six table backgrounds. Rules live in `mm_engine.gd`, the computer in `mm_ai.gd` (it only learns cards that were turned face up and has no access to the layout), settings and ladder in `mm_config.gd`.

Verified: 21 unit and scene tests pass (layout pairs, turn rules, limits, preview, ladder validity, computer memory and strength ordering, every mode boots, a solo clear, the computer taking its turn, time-out). On the Android emulator I played a Versus game (flips, mismatch, the computer's turn) and a Solo Preview game from the first flip through "CLEARED!". Card art was reviewed on contact sheets.

Not ported: four of the original eight card sets (Sports, Ocean, Fantasy, Arcade), saved-game resume, challenge-ladder progress and stars (the level is chosen in setup, nothing is stored). Sounds in `assets/audio/memory/` were regenerated by `tools/make_mm_sounds.py` and not listened to. Two-player mode is covered by tests only; no physical-device testing. Shared change: the results screen can now show a custom headline and score line for single-player outcomes.

## Stage H — Hungry Hippos
- Built in Godot (`games/hungry_hippos/`): shared round bowl, two original hippos (bottom player, top computer or second player) that lunge and snap on tap, marbles that bounce and collide, gold marbles worth 3, a "double chomp" bonus (+1 when two or more marbles are caught in one bite), marbles that speed up over time (optional), marble trays per player, timer (30 s to 2 min), marble amount (few, normal, lots) and three bowls (wooden, candy, ice).
- Computer: five levels (reaction time, aim accuracy, snap gap, blind snaps at the lowest levels). One player taps anywhere; two players tap their own half.
- Verified: 14 unit/scene tests pass (marbles stay in the bowl and keep moving, speed-up, scoring, cooldown, misses, winner/draw, stronger computers out-score weaker ones against the same input, every bowl boots, touch snaps, two-player zones, match ends to results). On the Android emulator: setup screen, a one-player match played for several taps with the computer catching marbles and both trays filling.
- Not verified: full match to the results screen on the emulator, two-player mode on the emulator, candy/ice bowls on the emulator, any physical device. Sounds were generated (`tools/make_hh_sounds.py`) and not listened to.
- Not ported: nothing known beyond the original planned options (time limit); no saved settings beyond the setup screen.

## Stage H — Triple Match
- Built in Godot (`games/triple_match/`): tap three objects of the same kind to clear them. Three points per group plus a streak bonus (+1 per consecutive group, up to +5); a wrong group breaks the streak and locks that player's taps for half a second. Cleared cells refill, and the board always keeps at least one group. Timer 1–3 minutes, boards 4x4 / 5x5 / 6x6, 5–7 kinds of objects, three looks (Mint, Night, Sunset), five-level computer (think time, tap speed, slip chance).
- Design note (differs from the RN spec's "shared board"): each player has their own board. Both boards start identical and refill from the same sequence, so it is a race. A single shared board cannot tell which player tapped on one device. In two-player mode the top board is turned half a turn.
- Verified: 14 unit/scene tests pass (identical boards, scoring, streak, lock, deselect, refill parity, board always has a group over 200 clears, time/winner, stronger computers score more and expert never slips, every size/theme boots, touch-to-cell mapping for both seats, touch clears a group, two-player seats separate, match ends to results). On the Android emulator: setup screen, a one-player match (my taps cleared a group for +3; the computer built a streak), and a full 90-second match to the results screen (that run was untouched, so it shows 0 for the player).
- Computer pace was lowered after the first emulator run (medium reached a x6 streak in about 13 s); it is still strong at the higher levels. The levels were tuned by test and emulator feel only, not with real players.
- Not verified: two-player mode on the emulator, other sizes/looks on the emulator, any physical device. Sounds generated (`tools/make_tm_sounds.py`), not listened to.

## Stage H — Number Clash
- Built in Godot (`games/number_clash/`): each round shows a target and twelve numbered tiles; select tiles that add up to the target and press CLAIM. The first valid claim wins the round (longer sets pay more: 1, 3, 5, 7, 9 points for 1–5 tiles). A wrong claim clears the selection and locks that player for one second. A round with no claim ends after 30 seconds. Every round is generated from a hidden solution so it is always solvable. Setup: 5/8/12 rounds, biggest number 9/15/25, three looks (Ocean, Grape, Ember), five-level computer (think time, tap speed, slip chance, preference for short sets).
- Design note (differs from the RN spec's shared tiles): each player has their own board with the same tiles each round, bottom yours, top the computer's or player two's (turned half a turn), because one device cannot tell which player tapped a shared tile. The CLAIM button is a deliberate step so longer sets are a real choice, not just the fastest pair.
- Verified: 15 unit/scene tests pass (every round solvable across 200 rounds, claim scoring by length, rival blocked after a claim, wrong-claim lock, deselect, independent selections, timeout and next round, match end/draw/winner, stronger computers score more, expert makes no wrong claims, every look boots, touch-to-tile and CLAIM mapping for both seats, touch selects and claims, two-player seats separate, match ends to results). On the Android emulator: setup screen, a one-player match (rounds advancing, the computer claiming sets and showing its taps and sum, CLAIM turning green with the points on a correct sum, the wrong-sum lock, round banner). I did not finish a whole match on the emulator in this game (results screen is covered by the scene test).
- The computer's pace was slowed after the first emulator run (it claimed two rounds in about 12 s on Medium). Levels were tuned by tests and feel only, not with real players.
- Not verified: two-player mode on the emulator, other looks/round counts on the emulator, any physical device. Sounds generated (`tools/make_nc_sounds.py`), not listened to.

## Stage H — Line Them Up
- Built in Godot (`games/line_them_up/`): turn-based. Each turn a player picks a colour (3 or 4, each with its own symbol so colour is not the only cue) and places one piece on any empty cell. A piece that completes a new line of the minimum length (3 or 4, in a row, column or optionally diagonal) scores one point for the placer, once per line; extending an already-counted line adds nothing, and one piece can complete several lines. Pieces never move. First to 3, 5 or 8 lines wins; a full board is decided on points. Setup: board 5x5/6x6/7x7, line length, colours, diagonals on/off, goal, three looks (wooden, slate, candy), five-level computer.
- Computer: takes a point when one is available (by level), avoids moves that hand the rival a point (weighted by level), occasionally plays at random on the lower levels; thinks 0.5 to 1.4 s before moving.
- Two players share the device: the current player's colour tray is lit, the other tray (turned half a turn, at the top) belongs to the second player. Taps always act for whoever's turn it is.
- Verified: 16 unit/scene tests pass (three-in-a-row scoring, extension gives nothing, joining runs, double lines, diagonals on/off, length 4, colours and occupied cells, goal and full board, computer takes a point and plays legally through full games, expert out-scores beginner over 12 games, every board/look boots, touch places the chosen colour and the computer replies, taps ignored on its turn, two-player trays, scoring move to results). On the Android emulator: setup screen, a one-player game with my pieces in two colours and the computer replying.
- Not verified: finishing a whole game on the emulator (results screen is covered by the scene test), two-player on the emulator, other boards/looks on the emulator, any physical device. Sounds generated (`tools/make_ltu_sounds.py`), not listened to.

## Stage H — Tug of War
- Built in Godot (`games/tug_of_war/`): split screen, bottom half player one's, top half the computer's or player two's (turned half a turn in two-player). Tap your half to pull the marker along a vertical rope towards your zone. Each tap's pull depends on stamina: every tap costs stamina, stamina recovers steadily and faster after a short rest, so a steady rhythm of about five taps a second beats frantic tapping (pulls never drop below 15% strength). Reach your zone to win the round, or lead when the round timer ends; a dead-level timeout replays the round. Setup: one round / best of 3 / best of 5, round time 15–45 s, stamina on or off, three looks (meadow, beach, snow), five-level computer (tap rate, pausing to recover stamina, reaction delay).
- Verified: 14 unit/scene tests pass (ready phase ignores taps, pulls go the right way, stamina weakens and recovers, rest beats burst, steady rhythm beats frantic tapping over six seconds, zone win, timeout leader and drawn-round replay, best-of rules, stronger computers pull harder, every look boots, touch pulls, two seats pull opposite ways, match ends to results). On the Android emulator: setup screen, a one-player round played through (marker moving, stamina ring draining, tap counts, round timer); the pad-over-timer overlap seen on the first run was fixed and re-checked.
- Not verified: a finished match to the results screen on the emulator (scene test only), two-player on the emulator, other looks on the emulator, any physical device. Emulator taps via adb are slower than real fingers, so the computer levels were tuned by tests and feel only, not with real players. Sounds generated (`tools/make_tw_sounds.py`), not listened to.

## Stage H summary
All Stage H casual games are now rebuilt in Godot: Rock Paper Scissors, Quick Tap, Memory Match, Hungry Hippos, Triple Match, Number Clash, Line Them Up and Tug of War.


## Stage I: feature parity (profile, statistics, history, Back)
Built in Godot:
- Profile screen (person button on Home): name (up to 12 characters), six animal avatars drawn in code, six colours, SAVE button enabled only when something changed. Stored in the save file as `profile`.
- The profile name is used as player one in one-player games ("You" stays the default) and as player one in two-player games ("Player 1" stays the default when no name is chosen). Games that already had fixed Red/Blue names keep them.
- Statistics: matches, games tried, play time; won/lost/drawn against the computer and player one/two/drawn in two-player games (from the last 100 matches); a per-game list; the last 15 matches with result, mode, difficulty, score, length and age. Data comes from `Save.record_match`, which every game already calls.
- "CLEAR STATISTICS AND HISTORY" (tap twice within 3 seconds). It keeps the profile and favourites.
- "Recent" chip in All Games, listing the games last played.
- Android Back: pauses a running game, resumes a paused one, leaves finished games, returns from menu screens to Home, and quits from Home. Before this, Back closed the app from any screen (seen on the emulator).

Not ported, on purpose:
- Tournament: the React Native screen is an informational "coming soon" stub with no logic, so no fake screen was made.
- Coins/rewards, in-game tutorials and a replay screen: not built. Each game's setup screen still has its how-to-play text.

Verified: `test_profile.gd` (7 tests, 31 checks) passes. On the Android emulator: profile screen with real history from earlier games, layout bug (panels overflowing, one-letter-per-line text) found and fixed, name/avatar/colour edit and save, Back from Profile to Home. Not verified: the name showing inside a game on the emulator (covered by a test only), clear-statistics on the emulator, Recent chip on the emulator, any physical device.


## Stage J: final verification
- Full headless suite on the finished branch: 472 tests, 0 failed (`TESTS_DONE tests=472 failed=0`). An earlier full run during Stage I showed 3 scene failures (naval, penalty); they passed alone and did not recur on the clean run, so they were load or mid-run-edit effects, not confirmed to a cause.
- Smoke script: every shell scene (including Profile) loads; 27 of 27 games ready.
- Android: the debug APK (`com.multiarena.godot`) builds and installs on the Pixel 9 Pro emulator with `tools/deploy.sh`; it was rebuilt several times during Stage I. Emulator checks this stage: profile name shown in a game scoreboard (Tug of War), Recent chip, profile edit and save, clear statistics (two taps), Android Back from Profile to Home.
- Not done: no physical-device test, no measured frame rates or battery, no real two-finger testing, iOS deferred, sounds were generated and never listened to, a pass over every game's two-player mode on the emulator was not made (covered by scene tests), no release-signed build.
