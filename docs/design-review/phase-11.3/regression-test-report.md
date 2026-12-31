# Regression test report (session 1)
After the Batch A changes and the collection tile baking:
    godot --headless --path . --script tests/run_all.gd   ->  TESTS_DONE tests=482 failed=0
    godot --headless --path . --script tests/smoke_scenes.gd -> SMOKE_DONE fails=0 games=27 ready=27
No tests were added this session (the changes are visual/rendering; engines untouched), so the count equals the 11.2.1 baseline of 482. Tests for the new tile bake and layered scenes are still to be written. Not covered by tests: appearance, sound, performance.
