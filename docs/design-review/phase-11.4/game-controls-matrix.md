# Game controls matrix (all 27 games)

Method: controls were audited in code (`ControlArt` usage per game) and on the emulator (Phase 11.3.3 gameplay sheet plus this phase's screenshots). Touch zones, ownership and pause clearance were **not** changed in 11.4 (the 11.3.3 tests for them still apply).

Change made to the control library in 11.4: `ControlArt.round_button` gained a bezel ring with eight ticks (drawn into the cached skin, so no per-frame cost). Its existing states were already in place and are kept: pressed travel, disabled, active (gold ring), cooldown sweep, cached skins. (The initial audit text said disabled/cooldown were missing; that was wrong for `round_button`, which has both.)

| # | Game | Controls | 11.4 change |
|---|---|---|---|
| 1 | Tic Tac Toe | tap cell; Undo/Hint chips | none (board game, no virtual controls) |
| 2 | Connect Four | tap column | none |
| 3 | Five in a Row | tap, pinch/pan | none |
| 4 | Checkers | tap piece, tap square | none |
| 5 | Chess | tap piece, tap square, Resign | none |
| 6 | Quick Tap | reaction pads (waiting/ready/GO/pressed/false start/winner) | none |
| 7 | Memory Match | tap cards | none |
| 8 | Rock Paper Scissors | three hand buttons | none |
| 9 | Dots and Boxes | tap edge | none |
| 10 | Naval Battle | tap grid, orientation chip | none |
| 11 | Barrier Battle | tap cell, barrier mode chips | none |
| 12 | Mini Golf | drag to aim/power | none |
| 13 | Racing Cars | wheel/steer buttons, gas and brake pedals, boost | bezel on round buttons |
| 14 | Penalty Shootout | swipe to shoot, keeper dive | none |
| 15 | Basketball | drag/swipe throw | none |
| 16 | Hungry Hippos | tap/hold | none |
| 17 | Triple Match | tap tiles | none |
| 18 | Number Clash | number pad | none |
| 19 | Line Them Up | tap | none |
| 20 | Tug of War | tap zone | none |
| 21 | Ping Pong | drag paddle | none |
| 22 | Spinner Battle | joystick, dash button | bezel on round buttons |
| 23 | Air Hockey | drag mallet | none |
| 24 | Sumo Battle | joystick, charge, guard | bezel on round buttons |
| 25 | Sword Duel | joystick, attack, guard, dodge | bezel on round buttons |
| 26 | Snake Battle | joystick/d-pad, boost | bezel on round buttons |
| 27 | Pool | cue drag, power slider, spin selector | none |

**Honest summary:** the control redesign requested for 11.4.3 was only partly done: one library-level restyle (round-button bezel) that affects the five games with round buttons. Per-game control redesigns (Quick Tap state art, Penalty aim/power/keeper presentation, Racing steering/pedal restyle, new icon set on controls) were not carried out.
