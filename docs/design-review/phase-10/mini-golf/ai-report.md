# Mini Golf — AI report

`GolfAI.ts`. Five levels share the physics and rules. The AI never reads hidden state beyond what the simulator needs: it uses the obstacle clock, as a human could by watching.

| Level | Search | Execution noise (angle / power) |
| --- | --- | --- |
| Beginner | One shot along the geodesic route | 0.11 rad / 20 % |
| Easy | 24 angles × 3 powers | 0.07 / 14 % |
| Medium | 48 × 4 | 0.04 / 9 % |
| Hard | 72 × 5 | 0.02 / 5 % |
| Expert | 96 × 7 plus a two-stroke look-ahead on the five best | 0.008 / 2.5 % |

Candidates are simulated with the real `GolfSim` and scored by outcome (holed < geodesic distance to cup < hazard). Direction is centred on a waypoint 70 units along the shortest route from the `NavField`. Planning is asynchronous (yields every 12 candidates), time-bounded and cancellable.

Measured on the development Mac (Node, not a phone): mean planning time per stroke — Beginner 6 ms, Easy 93 ms, Medium 203 ms, Hard 338 ms, Expert 583 ms (5 holes each). Tests: cancellation returns null, planning is deterministic for a seed, all levels stay inside their budget, Expert averages fewer strokes than Beginner on nine holes, and Expert solves all 48 holes.

Limitations: Medium+ do not reason about obstacle timing beyond what simulating at the current clock gives; Expert's look-ahead is two strokes only.
