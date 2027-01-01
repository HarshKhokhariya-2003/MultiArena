# Visual fixes and Impeccable-style audit (Phase 11.3.3)

## Fixed this phase
| Issue | Cause | Fix | Evidence | Test |
|---|---|---|---|---|
| **Chess and Checkers never ended: no result screen after checkmate, resignation or draw** (critical, found while capturing the checkmate) | `life.scores` is `Array[int]`; both games assigned an untyped ternary array, raising a script error every frame so `finish_match` never ran (logcat: "Invalid assignment of property or key 'scores'") | typed local array, explicit index assignment | chess-checkmate-board-and-result.png, chess-checkmate-result-6-themes-and-rematch.png | `test_chess_scene` (white mate, black mate), `test_checkers_scene` (resignation) |
| Quick Tap duel showed "FALSE START" twice (big status line + floating label) | both drew it | floating label suppressed in duel (other modes keep it) | quicktap-false-start-top-and-bottom.png (top and bottom pad, "FALSE START" / "THEY JUMPED") | `test_duel_false_start_shows_a_single_indicator` |
| Top player's controls under the pause button in Racing, Snake, Sword Duel, Sumo | mirrored layout puts the left-most control at the top-left corner | `GameBase.clear_of_pause`, racing row re-packed, sumo charge nudged | see controls contact sheet, overlay-fix crops | `test_pause_clearance` |
| Penalty idle ball tag repeated the bottom hint | my Session-4 tag copied the hint | tag now just "SWIPE UP" | penalty frames | n/a (text) |
| Setup screen helpers touched freed nodes (107 script errors in the test log) | deferred banner-cap and reveal helpers awaited after the scene was freed | tree-membership guards before and after every await | regression log: 0 script errors | `test_setup_lifecycle` |

## Verified without change
- Chess: 6 themes (walnut, marble, championship, glass, kingdom, neon) checkmate frames show "Player 1 wins - Checkmate", red king glow, captured strips, moves list; result card does not hide the mating position (it sits over the lower board); Play Again restarts (rematch shown for walnut).
- Penalty: goals (keeper dives, GOAL! label, score increments), SAVED! label, MISSED label (overshoot with fast swipe), turn transitions (roles switch each kick), result card with goals/saves/post hits. The save frame captured is a save *by the human goalkeeper*; a frame of the computer keeper saving a human shot was not captured.
- Pause dialog (Mini Golf): Resume, Restart, Exit, Sound and Vibration toggles, centred, readable.

## Audit across all 27 games (from the final contact sheets)
Consistent: dark navy/gold shell, Barlow Condensed headings, Manrope body, shared HUD chips, shared pause/result cards, mirrored controls for the top player.
Left as is (noted, not blocking): several bottom hint pills use very small text (Dots and Boxes, Naval placement, Chess captured-piece labels); Naval Battle and Dots and Boxes have no artwork header on the play screen by design; Memory Match, Triple Match and Number Clash have plain text-only HUD subtitles. No unpolished prototype screens were found; a deeper per-game typographic pass was not done.
