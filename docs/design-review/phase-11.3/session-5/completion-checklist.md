# Phase 11.3.3 completion checklist

Verified = emulator build from final source and/or passing automated test. Physical device = not done anywhere.

| Item | Status |
|---|---|
| Fresh APK from latest source installed; lifecycle guards validated (open/close stress test, freed-node scan, 0 errors in 27 setup screens) | Verified |
| Quick Tap single false-start indicator, both pads; regression test | Verified (emulator + test) |
| Chess 6 themes: dots, selection, last move, check, promotion, checkmate, clocks, result card, rematch | Verified (emulator); found and fixed end-of-match bug (also in Checkers) |
| Five in a Row pinch/pan/zoom limits/touch accuracy/no stray stone | Automated scene tests; real fingers not tested |
| Five in a Row grid visibility 5 themes | Verified (Session 4 screenshots, source unchanged) |
| Penalty: aim, power, curve, trajectory, landing ring, cancel, goal, miss, human save, turn transitions | Verified on emulator; computer-keeper save frame not captured |
| Setup screens: 27 screens, horizontal vs vertical scroll, selected-card reveal, saved preferences, Start reachable, Back to Home | Verified (emulator + tests) |
| Preview accuracy (real art only) | Verified by tests and contact sheet; unchanged from Session 4 |
| Multi-touch | Automated engine-level only; emulator injection blocked; physical device NOT done |
| Visual audit 27 games | Done from final contact sheets; control/pause overlaps fixed in 4 games |
| Performance | Emulator measurements only (see performance-report.md); no low-end device |
| Final regression after last source edit | 514/0, smoke 27/27, 0 script errors |
| Docs and evidence in session-5 | Done |
| Committed or pushed | No (by instruction) |
