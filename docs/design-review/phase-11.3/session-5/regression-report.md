# Regression report (Phase 11.3.3)

Run against the final source (no source edits after these runs), debug build installed on the emulator from the same source.

| Check | Result |
|---|---|
| Full suite `tests/run_all.gd` | `TESTS_DONE tests=514 failed=0` |
| Script / parse errors in the suite log | 0 (`SCRIPT ERROR`, `Parse Error`) |
| Smoke `tests/smoke_scenes.gd` | `SMOKE_DONE fails=0 games=27 ready=27` |
| Emulator: all 27 setup screens opened, logcat after each | 0 `SCRIPT ERROR` / `FATAL EXCEPTION` / ANR (27 of 27 clean) |
| Emulator: all 27 games started in local mode, logcat after each | 0 errors (27 of 27 clean) |
| Earlier this phase (separate runs) | Chess checkmate x6 themes, Penalty 8 kicks, Quick Tap false start, Mini Golf 8 background/foreground cycles: 0 script errors |

Progression: 487 tests (Phase 11.3.1) -> 500 (11.3.2) -> 514 now. New this phase (14 tests): duel single false-start indicator, Chess white and black checkmate end-of-match, Checkers resignation end-of-match, setup lifecycle (2), repeated game launches (1), Five in a Row pinch/pan/tap (3), multi-touch on real scenes (2), pause-button clearance (2).
One earlier full run this phase had 107 script errors from a new setup helper touching a freed scene; it was fixed by lifecycle guards and the suite re-run (500/0, 0 errors) and then re-run again at the end (514/0, 0 errors). It is listed here because the Session-4 report did not have this class of check.
Unchanged caveat: the emulator is not a device. The headless test environment has no GPU, so rendering is verified by emulator screenshots, not by the suite.
