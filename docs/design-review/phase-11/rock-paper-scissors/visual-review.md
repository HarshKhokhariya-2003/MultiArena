# Rock Paper Scissors — visual review

Screenshots (`screenshots/`, emulator): `4-gameplay.png` (arena, two layered hands in sleeves, HUD with Choosing / Locked chips, three hand buttons drawn from the real hand art, Lock in), `5-selected.png`, `6-countdown.png`, `7-reveal.png`, `8-outcome.png` (Draw banner, paper vs paper, Next round), `9-private-pass.png` (pass-the-device screen), `12-outcome.png` (two-player round: "Player 1 wins the round! Rock crushes Scissors").

What works on the device: the hand renderer (palm, fingers with joints, thumb, shading, sleeve), pose changes, the classic arena, the choice strip, the private pass screen (it shows no hand and no choice), the Rock Paper Scissors outcome text with the real verb, the Next round button.

Observations: fists read as stacked knuckle bumps and Lizard is a half-curled hand; the Next round button and the banner overlap the hands a little; the round counter already shows the next round number on the result of the previous one. Only the Classic hands and Classic Arena were viewed on the device; the other five hand sets and five arenas were inspected as SVG renders by the author (rpArt tests) but not on the emulator. Advanced (5-hand) mode, the opposing-sides layout, the selection timer and the Rules chart were not opened on the emulator (covered by unit/screen tests).
