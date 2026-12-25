# Mini Golf — physics report

Implementation: `GolfPhysics.ts`, `physics/SurfacePhysics.ts`. Fixed step 1/240 s, two sub-steps above 330 units/s. Units: ball radius 5, cup radius 9.

| Feature | Implementation |
| --- | --- |
| Surfaces | Eight surfaces with constant deceleration + speed-proportional drag: green, fast, rough, sand, ice, stone, mud, wood (test: roll distance orders ice > fast > wood > green > rough > mud/sand). |
| Slopes | Constant acceleration regions; a ball on a slope steeper than friction keeps rolling (tested). |
| Ramps | `rise`: climbs to level 1 with uphill deceleration (weak putts roll back); `launch`: leaves the ramp with vertical speed, gravity, landing impact, a small bounce and speed loss. |
| Walls | Segment collision with restitution per surface, level and height checks (a flying ball clears 12-unit walls). No tunnelling at full power (tested over 40 directions). |
| Movers | Windmill blades (rotating segments with surface velocity), sliders, timed gates, bumpers (kick), blocks. All are pure functions of the simulation clock; the clock is per-hole and reset for each player, so both players see identical timing. |
| Hazards | Water and out-of-bounds end the stroke; ball returns to the stroke start with a penalty. Timed water retracts for part of its cycle. Bridges keep the ball dry. |
| Cup | Capture when speed ≤ limit that shrinks toward the rim; faster balls skip over or lip out (deflection). Tested: slow centre putts drop, fast putts do not, rim putts both drop and lip out. |
| Termination | Stroke ends on rest, hole, hazard or a 40 s cap (tested). |

Not implemented: platforms that carry the ball, ball–ball interaction (players take turns), ball spin.
