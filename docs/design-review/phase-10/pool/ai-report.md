# Pool — AI report

`PoolAI.ts`. Five levels (Beginner–Expert) with identical physics and rules.

* Candidates: ghost-ball shots at each pocket aimed at the pocket-mouth centre, bank shots via mirrored pockets, simple combinations, safeties, break shots, ball-in-hand placement, push-out decisions.
* Each candidate's power starts from an analytic estimate and is verified by running the real simulator over a small power sweep; results are scored with the real rule resolver (fouls, legal pots, position of the cue ball).
* Execution noise per level (angle and power standard deviation) is added at the end; higher levels also use spin and safeties.
* Planning is asynchronous, time-bounded (budget per level) and cancellable (token); a cancelled plan returns null.

Measured on the development Mac (Node): mean planning time Beginner 2 ms, Easy 4 ms, Medium 4 ms, Hard 70 ms (max 269 ms), Expert 71 ms (max 264 ms), eight-ball mid-game racks. These are desktop numbers, not phone numbers.

Tests: cancellation, level ordering (expert pots more than beginner on lone-ball racks, with a relative comparison), legal responses to ball-in-hand and push-out, break legality, predictor agreement.

Limits: no multi-ball position planning beyond the next shot; Expert and Hard differ mainly in noise.
