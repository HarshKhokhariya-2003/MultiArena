# Scoreboard / HUD matrix (all 27 games)

`Hud` (`ui/hud.gd`) is the shared surface library: chamfered player plate (`Hud.plate`: coloured body, lit top edge, base slab, gold outline when active, optional score "lift"), `strip`, `pips`, `ai_tag`, `match_point`. Status key: **Plate** = plate body now comes from `Hud.plate`; **Own** = the game still draws its own HUD with the previous look (content unchanged); content and layout geometry were not changed in any game.

| # | Game | HUD content (unchanged) | Status in 11.4 |
|---|---|---|---|
| 1 | Tic Tac Toe | two player cards (mark, name, YOUR TURN/timer, game wins), title strip | Plate |
| 2 | Connect Four | own chips | Own |
| 3 | Five in a Row | own chips | Own |
| 4 | Checkers | player cards, captured counts, turn | Plate |
| 5 | Chess | player cards, captured pieces, turn, check | Plate |
| 6 | Quick Tap | score chips, round, state banner | Own |
| 7 | Memory Match | score chips, pairs, turn | Own |
| 8 | Rock Paper Scissors | score chips, round | Own |
| 9 | Dots and Boxes | player cards with box counts, turn | Plate |
| 10 | Naval Battle | player cards, fleet status, turn | Plate |
| 11 | Barrier Battle | player cards, barrier counts, turn | Plate |
| 12 | Mini Golf | player cards, strokes, hole | Plate |
| 13 | Racing Cars | per-player chips (lap/place/boost) | Own |
| 14 | Penalty Shootout | scoreboard, kick tracker, banners | Own |
| 15 | Basketball | score, timer, banners | Own |
| 16 | Hungry Hippos | score chips, timer | Own |
| 17 | Triple Match | score chips, timer | Own |
| 18 | Number Clash | score chips, round | Own |
| 19 | Line Them Up | score chips | Own |
| 20 | Tug of War | stamina, round, timer | Own |
| 21 | Ping Pong | centre scoreboard, serve | Own (ControlArt.score_plate) |
| 22 | Spinner Battle | per-player chip, health/stamina, round pips | Plate |
| 23 | Air Hockey | centre scoreboard | Own (ControlArt.score_plate) |
| 24 | Sumo Battle | per-player chip, stamina bar, round pips | Plate |
| 25 | Sword Duel | per-player chip, health, round pips | Plate |
| 26 | Snake Battle | per-player chip, length/boost, round pips | Plate |
| 27 | Pool | player cards (group, score), turn | Plate |

12 of 27 games now use the shared plate (8 board/sports games and the 4 combat games).

Not delivered in 11.4 (listed in the brief, not done): animated score-update pop in the games (the `pulse` argument of `Hud.plate` exists but no game passes it yet), match-point indicator in the games (`Hud.match_point` exists, unused), AI tag in the games (`Hud.ai_tag` exists, unused), new racing/sports HUD variants.
