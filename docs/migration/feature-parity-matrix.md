# Feature-parity matrix (generated from the React Native registry)

Status column: `Godot` is the migration state; nothing is migrated yet.

| Game | Category | Timing | Orientation | RN status | RN test files | Godot |
| --- | --- | --- | --- | --- | ---: | --- |
| Ping Pong (`pingPong`) | sports | real-time | portrait | playable | 1 | not started |
| Air Hockey (`airHockey`) | sports | real-time | portrait | playable | 1 | not started |
| Spinner Battle (`spinnerBattle`) | action | real-time | portrait | playable | 1 | not started |
| Pool Billiards (`pool`) | sports | turn-based | portrait | playable | 3 | not started |
| Tic Tac Toe (`ticTacToe`) | board | turn-based | portrait | playable | 2 | not started |
| Snake Battle (`snakeBattle`) | action | real-time | portrait | playable | 1 | not started |
| Penalty Shootout (`penaltyShootout`) | sports | real-time | portrait | playable | 2 | not started |
| Sumo Battle (`sumoBattle`) | action | real-time | portrait | playable | 1 | not started |
| Chess (`chess`) | strategy | turn-based | portrait | playable | 3 | not started |
| Connect Four (`connectFour`) | board | turn-based | portrait | playable | 2 | not started |
| Mini Golf (`miniGolf`) | sports | turn-based | portrait | playable | 2 | not started |
| Racing Cars (`racingCars`) | action | real-time | portrait | playable | 1 | not started |
| Checkers (`checkers`) | strategy | turn-based | portrait | playable | 4 | not started |
| Basketball Shoot (`basketball`) | sports | real-time | portrait | playable | 0 | not started |
| Rock Paper Scissors (`rockPaperScissors`) | reaction | turn-based | portrait | playable | 7 | not started |
| Quick Tap (`quickTap`) | reaction | real-time | portrait | playable | 7 | not started |
| Memory Match (`memoryMatch`) | puzzle | turn-based | portrait | playable | 8 | not started |
| Dots and Boxes (`dotsAndBoxes`) | strategy | turn-based |  | planned | 0 | not started |
| Naval Battle (`navalBattle`) | strategy | turn-based |  | planned | 0 | not started |
| Five in a Row (`fiveInARow`) | board | turn-based | portrait | playable | 4 | not started |
| Hungry Hippos (`hungryHippos`) | action | real-time |  | planned | 0 | not started |
| Barrier Battle (`barrierBattle`) | strategy | turn-based |  | planned | 0 | not started |
| Triple Match (`tripleMatch`) | puzzle | real-time |  | planned | 0 | not started |
| Number Clash (`numberClash`) | puzzle | real-time |  | planned | 0 | not started |
| Line Them Up (`lineThemUp`) | puzzle | turn-based |  | planned | 0 | not started |
| Sword Duel (`swordDuel`) | action | real-time | portrait | playable | 1 | not started |
| Tug of War (`tugOfWar`) | reaction | real-time |  | planned | 0 | not started |

## Per-game contract to preserve
Options are the registry option keys the setup screen exposes; rules are the in-app rule text; tests are the Jest files to port or re-express as GUT/GdUnit tests. Physics, AI and asset notes are in the game source (`src/games/<id>/`) and were not re-read for this table.

### Ping Pong (`pingPong`, playable)
* Options: controlOption, pointsToWin, rounds, sensitivityOption, themeOption, winByTwo
* Win condition: First player to reach the target score wins the round. Win the majority of rounds to win the match.
* Rule: The ball bounces off both side walls.
* Rule: You score when the ball passes your opponent's end line.
* Rule: Hit the ball with a moving paddle to put spin on it.
* Rule: With Win by two on, a match at the target score continues until someone leads by two.
* RN tests: pingPong.test.ts

### Air Hockey (`airHockey`, playable)
* Options: controlOption, goalsToWin, matchTime, rounds, sensitivityOption, themeOption
* Win condition: First player to reach the goal target wins the round, or the leader when time runs out. Win the majority of rounds to win the match.
* Rule: Strikers stay on their own half and cannot enter the goal mouths.
* Rule: The puck slows down gradually and bounces off the walls and posts.
* Rule: A goal counts only when the puck crosses the goal line through the opening.
* Rule: In a timed match the leader wins; if level, one 30-second sudden-death overtime decides it, and a goalless overtime is a draw.
* RN tests: airHockey.test.ts

### Spinner Battle (`spinnerBattle`, playable)
* Options: sensitivityOption
* Win condition: Win the majority of rounds.
* Rule: A spinner whose centre leaves the platform is out.
* Rule: Every collision and every second costs spin energy. At zero energy a spinner stops and loses.
* Rule: When time runs out, the spinner with more energy wins. If level, the platform shrinks in sudden death.
* Rule: If both spinners go out at the same moment, the round is replayed (ring-outs) or drawn (spin-outs).
* RN tests: spinnerBattle.test.ts

### Pool Billiards (`pool`, playable)
* Options: aid, bestOf, cue, level, ruleset, table, timer
* Win condition: 8-Ball: legally pot the 8-ball. 9-Ball: legally pot the 9-ball. Win the majority of racks.
* Rule: 8-Ball: pot all your solids (1–7) or stripes (9–15), then the 8-ball. Call the pocket for the 8-ball. Pocketing the 8 early, in the wrong pocket or with a foul loses.
* Rule: 9-Ball: always hit the lowest numbered ball first. Pot the 9 on any legal shot to win. Three fouls in a row lose, and the first shot after the break can be a push-out.
* Rule: A foul is: scratching the cue ball, hitting no ball, hitting the wrong ball first, or no ball reaching a cushion. The opponent then gets ball-in-hand.
* Rule: The break must pocket a ball or drive four balls to a cushion.
* RN tests: poolRules.test.ts, poolAI.test.ts, poolPhysics.test.ts

### Tic Tac Toe (`ticTacToe`, playable)
* Options: board
* Win condition: Complete a line before your rival does.
* Rule: Lines can run across, down or diagonally, anywhere on the board.
* Rule: Classic is 3 × 3 (three in a row), Advanced is 4 × 4 (four), Expert is 5 × 5 (four).
* Rule: A full board with no line is a draw. A draw does not count as a win.
* Rule: The player who starts alternates every round.
* RN tests: ticTacToeAI.test.ts, ticTacToeEngine.test.ts

### Snake Battle (`snakeBattle`, playable)
* Options: mode, powerUps, sensitivityOption, slippery, startLength
* Win condition: Win the majority of rounds.
* Rule: Touching a wall, an obstacle, your own body or your rival's body eliminates you.
* Rule: Head-on: a snake two or more segments longer survives; otherwise both are eliminated and the round is a draw.
* Rule: A shield absorbs one collision. It cannot be refreshed while active and expires on its own.
* Rule: Classic and Power Battle: last snake alive wins the round (plus a survivor bonus). Score Challenge: eliminated snakes respawn after 2 seconds and lose 15 points.
* Rule: When time runs out the higher score wins. If level, a 20-second sudden death goes to the first to score.
* RN tests: snakeBattle.test.ts

### Penalty Shootout (`penaltyShootout`, playable)
* Options: attempts, guide, keeper, mode, quality, sensitivityOption
* Win condition: Most goals after the kicks, then sudden death.
* Rule: A goal counts only when the whole ball is across the line between the posts and under the bar.
* Rule: Classic: five kicks each, then sudden death. Quick Penalty: three each. The match ends early when one side cannot be caught.
* Rule: A ball that is still unresolved after a few seconds counts as a miss.
* Rule: Goalkeepers have the same physical limits for people and the computer; only reactions differ.
* RN tests: penaltyPlay.test.ts, penaltyRules.test.ts

### Sumo Battle (`sumoBattle`, playable)
* Options: bestOf, sensitivityOption, suddenDeath
* Win condition: First to 3 or 5 round wins, as chosen.
* Rule: A wrestler whose centre crosses the ring edge is out.
* Rule: Stamina comes back after a short pause. At zero, a guard breaks and you are winded.
* Rule: When time runs out, the wrestler nearer the centre of the ring wins. If level: sudden death if enabled, otherwise a draw.
* Rule: If both are out at the same moment, the round is replayed.
* RN tests: sumoBattle.test.ts

### Chess (`chess`, playable)
* Options: camera, clock, level, pieces, practice, side, theme
* Win condition: Checkmate the opponent\
* Rule: Castling, en passant and underpromotion are all supported, and illegal moves are never allowed.
* Rule: Checkmate wins. Stalemate, insufficient material, the 75-move rule and fivefold repetition end the game in a draw automatically.
* Rule: Threefold repetition and the 50-move rule can be claimed as a draw.
* Rule: If a player runs out of time, the opponent wins unless they could never checkmate: then it is a draw.
* RN tests: chessBench.test.ts, chessRules.test.ts, chessAI.test.ts

### Connect Four (`connectFour`, playable)
* Options: board
* Win condition: First to connect the required number of discs.
* Rule: Classic is 7 × 6, Compact is 6 × 5 (both connect four), Advanced is 9 × 7 (connect five).
* Rule: A full column cannot be used. A full board with no line is a draw.
* Rule: The player who starts alternates every round.
* RN tests: connectFourEngine.test.ts, connectFourAI.test.ts

### Mini Golf (`miniGolf`, playable)
* Options: assist, ball, control, course, format, holes, level, putter
* Win condition: Fewest strokes (Stroke Play) or most holes won (Match Play).
* Rule: Water or out-of-bounds costs a penalty stroke and the ball goes back to where you putted from.
* Rule: After the stroke limit on a hole the ball is picked up and you score the limit.
* Rule: Stroke Play: fewest total strokes wins. Match Play: win more holes than your rival; it ends early once a lead cannot be caught.
* Rule: A tie goes to a sudden-death playoff hole (up to three).
* Rule: Scores: hole in one, albatross, eagle, birdie, par, bogey, double bogey.
* RN tests: golfPhysics.test.ts, golfAI.test.ts

### Racing Cars (`racingCars`, playable)
* Options: auto, camera, control, controlSize, laps, mode, quality, sensitivityOption, zoom
* Win condition: First car across the line after the chosen number of laps.
* Rule: Cars and walls are solid: hits slow you down and bounce you away.
* Rule: Stuck for three seconds? You are put back on the road at your last checkpoint with a 4-second penalty.
* Rule: Grass, sand, dirt, snow and ice change grip. Ice is very slippery.
* Rule: First car to finish all laps wins. The other car has a few seconds to finish for its position.
* Rule: Time Trial (one player): beat your best lap; your record is saved on this device.
* RN tests: racingCars.test.ts

### Checkers (`checkers`, playable)
* Options: camera, level, pieces, practice, side, theme, variant
* Win condition: Capture all pieces or leave your rival without moves.
* Rule: American: men move and capture forward, kings move one square, and a man crowned mid-capture ends its turn.
* Rule: International: men also capture backward, kings fly any distance, and the sequence capturing the most pieces must be played.
* Rule: You win by capturing every piece or leaving your rival without a legal move.
* Rule: Threefold repetition or a long run without captures is a draw.
* RN tests: checkersRules.test.ts, checkersSupport.test.ts, checkersAI.test.ts, checkersBench.test.ts

### Basketball Shoot (`basketball`, playable)
* Options: attempts, duration, guide, mode, positions, quality, sensitivityOption
* Win condition: Highest score at the end.
* Rule: A basket counts only when the ball drops down through the hoop from above. Shots from below never score.
* Rule: Normal baskets are 2 points, 3 from long range. Arcade modes add a point for a clean swish and a bonus for combos.
* Rule: Classic: ten shots each, then extra shots if level. Time Attack: highest score when time ends; a tie is decided by the next basket.
* Rule: The ball bounces off the rim, backboard and floor with real physics.
* RN tests: none

### Rock Paper Scissors (`rockPaperScissors`, playable)
* Options: bestOf, env, hands, level, motion, select, timer, variant
* Win condition: First to win the majority of rounds.
* Rule: A draw scores nothing and the round is replayed.
* Rule: A locked choice can never be changed. The computer decides before the reveal and never sees your choice.
* Rule: The computer learns only from rounds that are already finished.
* Rule: Best of 3, 5, 7 or 11, or Endless: play until you quit.
* RN tests: rpConfig.test.ts, rpArt.test.ts, rpScreen.test.tsx, rpEngine.test.ts, rpChart.test.tsx, rpAI.test.ts, rpRules.test.ts

### Quick Tap (`quickTap`, playable)
* Options: duration, env, falseStart, level, mode, motion, rounds, signal
* Win condition: Win the most rounds or points.
* Rule: Reaction times are measured from the GO frame to your touch. They are not laboratory accurate; ties inside the tolerance are replayed.
* Rule: A touch that is already down at GO never counts: lift and tap again.
* Rule: The computer reacts after a set delay and never sees your tap.
* Rule: Records are kept per mode and signal type.
* RN tests: challenges.test.ts, modes.test.ts, reaction.test.ts, options.test.ts, support.test.ts, screen.test.tsx, artPreview.test.ts

### Memory Match (`memoryMatch`, playable)
* Options: board, collection, env, level, mode, moveLimit, timeLimit, turnRule
* Win condition: Most pairs when every card is matched.
* Rule: Every picture appears on exactly two cards.
* Rule: You cannot flip a card twice in one turn or a card that is already matched.
* Rule: The computer only remembers cards that have been turned face up, and it forgets some of them on lower levels.
* Rule: Most pairs wins. Equal pairs is a draw.
* RN tests: memoryConfig.test.ts, memoryAI.test.ts, memoryScheduler.test.ts, memorySave.test.ts, memoryEngine.test.ts, memoryArt.test.ts, memoryScreen.test.tsx, memoryBoardMath.test.ts

### Dots and Boxes (`dotsAndBoxes`, planned)
* Options: boardSize
* Win condition: Claim the most boxes.
* Rule: Every line must connect adjacent dots.
* Rule: Boxes take the colour of the player who closes them.
* RN tests: none

### Naval Battle (`navalBattle`, planned)
* Options: fleet
* Win condition: Sink every enemy ship first.
* Rule: A ship sinks when every cell is hit.
* Rule: Pass the device between turns in two-player mode.
* RN tests: none

### Five in a Row (`fiveInARow`, playable)
* Options: board, rules
* Win condition: First to make five in a row.
* Rule: Freestyle: five or more in a row wins. Exact Five: exactly five wins; six or more does not.
* Rule: Standard is 15 × 15, Compact 9 × 9, Extended 19 × 19. Black (player one) moves first in round one, and the starter alternates each round.
* Rule: A full board is a draw.
* RN tests: gomokuAI.test.ts, gomokuPatterns.test.ts, gomokuEngine.test.ts, gomokuTiming.test.ts

### Hungry Hippos (`hungryHippos`, planned)
* Options: timeLimit
* Win condition: Collect the most points before time runs out.
* Rule: Marbles speed up over time.
* Rule: Each marble goes to the hippo that catches it.
* RN tests: none

### Barrier Battle (`barrierBattle`, planned)
* Options: barriers
* Win condition: First pawn to reach the far side.
* Rule: You cannot block a player completely; one path must remain.
* Rule: Each player has a limited number of barriers.
* RN tests: none

### Triple Match (`tripleMatch`, planned)
* Options: timeLimit
* Win condition: Highest score when the timer ends.
* Rule: Groups must be three objects of the same type.
* Rule: Bonus combos reward consecutive matches.
* RN tests: none

### Number Clash (`numberClash`, planned)
* Options: maxNumber
* Win condition: Highest score after all rounds.
* Rule: Each tile can be used once per set.
* Rule: Longer sets earn more points.
* RN tests: none

### Line Them Up (`lineThemUp`, planned)
* Options: pointsToWin
* Win condition: Reach the target score first.
* Rule: Pieces cannot be moved once placed.
* Rule: Each completed line scores one point.
* RN tests: none

### Sword Duel (`swordDuel`, playable)
* Options: sensitivityOption
* Win condition: Win the majority of rounds by emptying your rival\
* Rule: Attacks, blocks and dodges cost stamina, which recovers after a pause.
* Rule: A block with no stamina left breaks your guard and stuns you.
* Rule: When time runs out the fighter with more health wins. If level, the first hit in sudden death wins.
* Rule: No damage is dealt once a round has ended.
* RN tests: swordDuel.test.ts

### Tug of War (`tugOfWar`, planned)
* Options: timeLimit
* Win condition: Pull the marker into your zone, or lead when time ends.
* Rule: Tapping too fast drains stamina and weakens pulls.
* Rule: Pull the centre marker into your winning zone.
* RN tests: none
