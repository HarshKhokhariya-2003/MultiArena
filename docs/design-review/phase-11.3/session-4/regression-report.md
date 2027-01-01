# Regression report (Phase 11.3.2)

Run after the last source edit (guarding the setup screen's deferred helpers against a freed scene):
- Full suite `tests/run_all.gd`: `TESTS_DONE tests=500 failed=0`; 0 `SCRIPT ERROR` / `Parse Error` lines in the log.
- Smoke `tests/smoke_scenes.gd`: `SMOKE_DONE fails=0 games=27 ready=27`.
- New tests this phase: `test_penalty_aim.gd` (7), `test_setup_previews.gd` (6; 540 checks: selector art, press-to-config, persistence, invalid-value fallback, missing-art fallback).
- A first full run (500/0) showed 107 script errors from the new banner helper running after a test freed the scene; fixed and the whole suite rerun.
- Previous baseline before this session: 487/0.
- The emulator debug build was installed before the final guard edit; the guard is a tree-lifetime check only, and the setup screens were captured with the prior build.
