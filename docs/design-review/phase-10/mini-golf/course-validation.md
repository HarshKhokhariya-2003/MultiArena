# Mini Golf — course validation

All 48 holes (8 courses × 6) are plain data (`src/games/miniGolf/courses/*.ts`). `CourseValidator.validateAll` checks, for every hole:

* unique id, par 1–6, `maxStrokes > par`, at least one footprint with ≥ 3 points;
* the tee is on open ground (not inside a wall, bumper, hazard or windmill reach) and ≥ 60 units from the cup;
* the cup is on the correct level and not inside a permanent hazard, block or bumper;
* moving obstacles do not sit on the tee or cup and stay inside the world;
* **reachability**: a geodesic distance field from the cup (`NavField.ts`, Dijkstra over a 6-unit grid, with ramp and launch links) must be finite at the tee.

The validator reports **no issues for all 48 holes** (test `course data`). It also rejects a deliberately broken hole (tee in a wall; cup sealed off by a block).

## Solvability with the real physics

The test `every hole is solvable with the real physics` plays each hole with the Expert AI (real `GolfSim` for every candidate) with up to 3 seeds and 14 strokes, and requires a holed result within par + 6. **All 48 pass.** While writing this test, three launch-ramp holes (`tropical-3`, `sky-2`, `sky-5`) failed: the ball landed fast on open-edged islands and rolled off. The islands got wall rims and landings lose more speed; they now pass. `snow-2` needed 9 strokes, so one bumper was removed and the slope weakened.

The table shows the strokes the seeded Expert AI used (the first seed that succeeded, penalties included). The Expert AI has perfect knowledge of the simulator, so it aces many holes; a human will not. This also means **par values are generous for expert play**; they were set for human players and were not calibrated against play-testing.

| Hole | Name | Par | Diff | Expert AI strokes (seeded) |
| --- | --- | --- | --- | --- |
| garden-1 | First Putt | 2 | 1 | 1 |
| garden-2 | Gentle Bend | 3 | 1 | 2 |
| garden-3 | Wide Lawn | 3 | 1 | 1 |
| garden-4 | Flower Box | 3 | 2 | 1 |
| garden-5 | Hedge Loop | 3 | 2 | 1 |
| garden-6 | Meadow Finale | 3 | 2 | 1 |
| pine-1 | Pine Path | 3 | 1 | 1 |
| pine-2 | Rope Bridge | 3 | 2 | 1 |
| pine-3 | Log Slalom | 3 | 2 | 2 |
| pine-4 | Fern Hollow | 3 | 2 | 1 |
| pine-5 | Boulder Bend | 3 | 2 | 3 |
| pine-6 | Pine Crown | 4 | 3 | 1 |
| tropical-1 | Palm Cove | 3 | 2 | 2 |
| tropical-2 | Plank Walk | 3 | 2 | 3 |
| tropical-3 | Lagoon Island | 3 | 3 | 4 |
| tropical-4 | Sandbar | 3 | 3 | 2 |
| tropical-5 | Coconut Run | 3 | 3 | 2 |
| tropical-6 | Tiki Tower | 3 | 3 | 3 |
| desert-1 | Dry Wash | 3 | 2 | 1 |
| desert-2 | Needle Pass | 4 | 3 | 2 |
| desert-3 | Mesa Climb | 3 | 3 | 2 |
| desert-4 | Cactus Garden | 3 | 3 | 2 |
| desert-5 | Echo Canyon | 3 | 3 | 2 |
| desert-6 | Scorpion Pit | 4 | 4 | 2 |
| snow-1 | Frosty Lane | 3 | 2 | 1 |
| snow-2 | Slide Run | 3 | 3 | 9 |
| snow-3 | Frozen Bridge | 3 | 3 | 1 |
| snow-4 | Igloo Maze | 4 | 4 | 2 |
| snow-5 | Snowdrift | 3 | 3 | 4 |
| snow-6 | Glacier | 4 | 4 | 2 |
| temple-1 | Gate of Dawn | 3 | 3 | 1 |
| temple-2 | Twin Sentinels | 4 | 4 | 2 |
| temple-3 | Sun Wheel | 3 | 4 | 3 |
| temple-4 | Serpent Stair | 4 | 4 | 2 |
| temple-5 | Pillar Hall | 4 | 4 | 2 |
| temple-6 | Sanctum | 4 | 5 | 3 |
| neon-1 | Grid Entry | 3 | 3 | 4 |
| neon-2 | Pulse Gate | 4 | 4 | 1 |
| neon-3 | Laser Bounce | 4 | 4 | 1 |
| neon-4 | Data Stream | 3 | 4 | 2 |
| neon-5 | Phase Bridge | 4 | 4 | 4 |
| neon-6 | Core | 4 | 5 | 1 |
| sky-1 | Cloud Step | 3 | 3 | 2 |
| sky-2 | First Leap | 3 | 4 | 2 |
| sky-3 | Skywalk | 4 | 4 | 3 |
| sky-4 | Wind Tunnel | 4 | 5 | 2 |
| sky-5 | Triple Hop | 5 | 5 | 2 |
| sky-6 | Zenith | 5 | 5 | 2 |
