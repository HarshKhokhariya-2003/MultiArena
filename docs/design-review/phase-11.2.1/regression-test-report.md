# Regression test report

Run after the last code change of this phase (the earlier 478 result and an earlier 482 run were not reused):

    godot --headless --path . --script tests/run_all.gd      ->  TESTS_DONE tests=482 failed=0
    godot --headless --path . --script tests/smoke_scenes.gd ->  SMOKE_DONE fails=0 games=27 ready=27

Log of the run: `/private/tmp/claude-501/s/955192614905/scratchpad/full3.log` (scratch area, not kept in the repo).

Counts: 472 tests before Phase 11.2, plus 6 safe-area tests, 3 control-library tests (all states draw, responsive scale, two simultaneous touches on the preview scene) and 1 Pool test (balls collected as sphere nodes, orientation basis reaches the shader) = 482.

Covered by the suite: all 27 games boot and play their rules, physics and AI; scoring and match restart; pause and resume; persistence and settings; navigation; safe-area calculation.

Not covered by automated tests: how anything looks (checked by screenshots), sound, performance, real touch hardware, iOS.
