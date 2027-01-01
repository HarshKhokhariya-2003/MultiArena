# Penalty swipe-aim review

Implemented (human shooter only):
- Idle: pulsing ring on the ball + "SWIPE UP FROM THE BALL".
- Holding: power ring/arc and live percentage.
- Not ready (too short, sideways, too slow): "KEEP SWIPING UP", "RELEASE TO CANCEL", "TOO SLOW: RELEASE TO CANCEL"; releasing fires nothing.
- Ready: "CURVE LEFT/RIGHT" tag; with the aim guide on, a flight-line polyline computed with the same `integrate` as the real ball (`PenPhysics.flight_path`) from the same `solve_launch` result, a landing ring whose radius shows aim error spread, and a target marker.
- Release: expanding ring with the power percentage.
- Physics unchanged; `launch_from_swipe` reuses the same spin helper as the preview.

Tests (`tests/unit/test_penalty_aim.gd`): no preview before grab; path ends at the aimed point; preview power/curve equal real launch; curved swipe bows; short/sideways swipes cancel; longer swipe = more power and spread; slow swipe flagged and cancels.
Emulator: live curved line, landing ring, power %, release ring, goals scored, short swipe no shot, role switching observed. Not specifically captured: a save and a miss frame. adb swipes cannot reproduce a real thumb, so feel was not judged.
