# Animation review (11.4)

| Moment | Implementation | Input/timing safe? | Reduced motion |
|---|---|---|---|
| Splash reveal | existing; plus measured loading bar (no tween, follows loader) | input not blocked; tap skips | instant finished logo |
| Results card | slides up 0.32 s (ease-out-back), then scores count up 0.6 s; confetti only for a human win | card is shown after the match ended, so no gameplay impact; buttons usable immediately | card and scores appear at once, no confetti |
| Pause sheet | scale 0.9 to 1.0 with fade, 0.22 s (pre-existing) | runs while paused | skipped |
| Buttons | pressed state sinks the face (no tween, immediate) | immediate | unchanged |
| Category tiles | pressed state sinks (immediate) | immediate | unchanged |

Tested: results animation completes and settles fully on screen; reduced motion is instant; showing the overlay twice does not stack tweens (`tests/unit/test_ui_114.gd`).

Not done: score-pop animation in game HUDs, turn-change slide, countdown redesign, home card transitions beyond the existing carousel.
