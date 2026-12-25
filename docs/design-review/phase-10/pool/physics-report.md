# Pool — physics report

Implementation: `PoolPhysics.ts` (`PoolSim`). Millimetre units; table 2540 × 1270, ball radius 28.6. Fixed step 1/240 s with adaptive sub-steps so no ball moves more than 0.4 R per sub-step (no tunnelling; tested with full-power breaks and wall shots).

* Each ball has linear velocity and angular velocity (ωx, ωy, ωz). A strike takes the cue offset (top / back / side) and produces speed ∝ power^1.5 and matching spin.
* Cloth: sliding friction until the contact point stops slipping, then rolling with a small rolling resistance plus a speed-proportional drag; spin about the vertical axis decays.
* Ball–ball: impulse along the contact normal with restitution 0.95 and tangential friction that causes throw / cut-induced spin.
* Cushions: restitution 0.8 with side-spin exchange (english changes the rebound angle; tested), built from real cushion segments and jaw circles at the pocket mouths.
* Pockets: capture when the ball centre is inside the pocket radius at low enough entry angle; jaws can reject fast, badly angled balls.
* The aim guide (`ShotPredictor.ts`) runs this same simulator, so the guide and the shot agree.

Tests (17 physics, 26 rules, 11 AI): momentum and energy bookkeeping, stop-shot / follow / draw behaviour, side spin changes cushion exit, no tunnelling, pocket capture, rack geometry and seeding, deterministic replays.

Limits: balls cannot jump or be masséd; no table-slope or cloth-wear model; cue elevation is not modelled.
