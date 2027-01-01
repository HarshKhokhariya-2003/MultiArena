# Setup selector coverage matrix (Phase 11.3.2)

Generated from the real setup scene of every game (`tools/setup_coverage.gd`), then cross-checked by `tests/unit/test_setup_previews.gd`.
"picture" = horizontally scrolling card row with a preview built from the game's real art (`scenes/setup/setup_previews.gd`).
"text row" = tap-to-cycle row; kept as text because the value has no meaningful picture (counts, timers, toggles, rules).
Emulator column: every game's setup screen was captured on the Pixel 9 Pro emulator (debug build) and inspected; see `screenshots/setup-contact-sheet.png`.
Implementation status for all rows: done. Emulator verification: screen seen and inspected (not a physical device).

| Game | Setting (key) | Values | Selector | Preview source |
|---|---|---|---|---|
| Spinner Battle | Your spinner (`spinner`) | 6: Striker, Guardian, Cyclone, Titan, ... | picture | real game art (SetupPreviews) |
| Spinner Battle | Player 2 (`spinner2`) | 6: Striker, Guardian, Cyclone, Titan, ... | picture | real game art (SetupPreviews) |
| Spinner Battle | Arena (`arena`) | 4: Classic, Neon, Ice, Lava | picture | real game art (SetupPreviews) |
| Air Hockey | Table (`theme`) | 4: Arcade, Neon, Galaxy, Gold | picture | real game art (SetupPreviews) |
| Sumo Battle | Your wrestler (`fighter`) | 6: Rookie, Titan, Flash, Guardian, ... | picture | real game art (SetupPreviews) |
| Sumo Battle | Player 2 (`fighter2`) | 6: Rookie, Titan, Flash, Guardian, ... | picture | real game art (SetupPreviews) |
| Sumo Battle | Ring (`arena`) | 4: Dojo, Temple, Ice Ring, Champion | picture | real game art (SetupPreviews) |
| Sword Duel | Your fighter (`fighter`) | 6: Knight, Samurai, Guardian, Shadow, ... | picture | real game art (SetupPreviews) |
| Sword Duel | Player 2 (`fighter2`) | 6: Knight, Samurai, Guardian, Shadow, ... | picture | real game art (SetupPreviews) |
| Sword Duel | Arena (`arena`) | 4: Courtyard, Bamboo Temple, Desert Fortress, Moonlight | picture | real game art (SetupPreviews) |
| Sword Duel | Round time (`seconds`) | 4: No limit, 60 seconds, 90 seconds, 120 seconds | text row | none (non-visual) |
| Snake Battle | Mode (`snakeMode`) | 3: Classic, Score Challenge, Power Battle | text row | none (non-visual) |
| Snake Battle | Your snake (`skin`) | 8: Crimson Dragon, Ocean Serpent, Neon Viper, Golden Python, ... | picture | real game art (SetupPreviews) |
| Snake Battle | Player 2 (`skin2`) | 8: Crimson Dragon, Ocean Serpent, Neon Viper, Golden Python, ... | picture | real game art (SetupPreviews) |
| Snake Battle | Arena (`arena`) | 5: Classic Garden, Neon Grid, Desert Ruins, Frozen World, ... | picture | real game art (SetupPreviews) |
| Racing Cars | Race type (`raceMode`) | 2: Race, Time Trial (solo) | text row | none (non-visual) |
| Racing Cars | Laps (`laps`) | 4: 1 lap, 2 laps, 3 laps, 5 laps | text row | none (non-visual) |
| Racing Cars | Track (`arena`) | 6: Rookie Circuit, City Sprint, Desert Rally, Forest Run, ... | picture | real game art (SetupPreviews) |
| Racing Cars | Your car (`car`) | 10: Street Rookie, Roadster, Rally Pro, Turbo GT, ... | picture | real game art (SetupPreviews) |
| Racing Cars | Player 2 car (`car2`) | 10: Street Rookie, Roadster, Rally Pro, Turbo GT, ... | picture | real game art (SetupPreviews) |
| Racing Cars | Auto-accelerate (`auto`) | 2: Off (use Gas), On | text row | none (non-visual) |
| Penalty Shootout | Mode (`penMode`) | 3: Classic (5 kicks), Quick (3 kicks), Target Challenge | text row | none (non-visual) |
| Penalty Shootout | Target kicks (`kicks`) | 3: 3 kicks, 5 kicks, 8 kicks | text row | none (non-visual) |
| Penalty Shootout | Your ball (`ball`) | 8: Classic White, Crimson Strike, Ocean Pro, Golden Champion, ... | picture | real game art (SetupPreviews) |
| Penalty Shootout | Player 2 ball (`ball2`) | 8: Classic White, Crimson Strike, Ocean Pro, Golden Champion, ... | picture | real game art (SetupPreviews) |
| Penalty Shootout | Goalkeeper kit (`keeper`) | 6: Classic Keeper, Street Guardian, Championship Pro, Neon Defender, ... | picture | real game art (SetupPreviews) |
| Penalty Shootout | Stadium (`arena`) | 5: Classic Stadium, Night Championship, Street Football, Desert Arena, ... | picture | real game art (SetupPreviews) |
| Penalty Shootout | Aim guide (`guide`) | 2: On, Off | text row | none (non-visual) |
| Basketball Shoot | Mode (`bbMode`) | 3: Classic (turns), Time Attack (both at once), Moving Hoop (turns) | text row | none (non-visual) |
| Basketball Shoot | Shots each (`shots`) | 4: 5 shots, 10 shots, 15 shots, 20 shots | text row | none (non-visual) |
| Basketball Shoot | Time Attack length (`seconds`) | 3: 30 seconds, 60 seconds, 90 seconds | text row | none (non-visual) |
| Basketball Shoot | Shooting spots (`spots`) | 5: Mixed (all 7), Close range, Free-throw only, Long range, ... | text row | none (non-visual) |
| Basketball Shoot | Your ball (`ball`) | 8: Classic Orange, Midnight Black, Crimson Pro, Ocean Blue, ... | picture | real game art (SetupPreviews) |
| Basketball Shoot | Player 2 ball (`ball2`) | 8: Classic Orange, Midnight Black, Crimson Pro, Ocean Blue, ... | picture | real game art (SetupPreviews) |
| Basketball Shoot | Court (`arena`) | 5: Professional Arena, Street Court, Rooftop Court, Neon Court, ... | picture | real game art (SetupPreviews) |
| Basketball Shoot | Aim guide (`guide`) | 2: On, Off | text row | none (non-visual) |
| Mini Golf | Course (`course`) | 8: Garden Meadows (Beginner), Pine Forest (Easy), Tropical Island (Easy–Medium), Desert Canyon (Medium), ... | picture | real game art (SetupPreviews) |
| Mini Golf | Holes (`holes`) | 2: 3 holes, 6 holes | text row | none (non-visual) |
| Mini Golf | Format (`format`) | 2: Stroke play (fewest strokes), Match play (most holes won) | text row | none (non-visual) |
| Mini Golf | Your ball (`ball`) | 12: Classic white, Sunburst, Cherry, Ocean, ... | picture | real game art (SetupPreviews) |
| Mini Golf | Player 2 ball (`ball2`) | 12: Classic white, Sunburst, Cherry, Ocean, ... | picture | real game art (SetupPreviews) |
| Mini Golf | Putter (`putter`) | 6: Classic steel, Hickory, Carbon, Gold, ... | picture | real game art (SetupPreviews) |
| Mini Golf | Aim guide (`assist`) | 3: Short, Full, Off | text row | none (non-visual) |
| Pool Billiards | Game (`ruleset`) | 2: 8-Ball, 9-Ball | text row | none (non-visual) |
| Pool Billiards | Racks (best of) (`racks`) | 3: 1 rack, 3 racks, 5 racks | text row | none (non-visual) |
| Pool Billiards | Table (`table`) | 6: Classic Billiards Club, Royal Lounge, Professional Championship, Midnight Arena, ... | picture | real game art (SetupPreviews) |
| Pool Billiards | Cue (`cue`) | 8: Classic Maple, Dark Walnut, Royal Gold, Carbon Fiber, ... | picture | real game art (SetupPreviews) |
| Pool Billiards | Aim guide (`aid`) | 4: Guide, Short, Full, Off | text row | none (non-visual) |
| Pool Billiards | Shot clock (`timer`) | 5: Off, 20 seconds, 30 seconds, 45 seconds, ... | text row | none (non-visual) |
| Dots and Boxes | Board size (`boxes`) | 3: 3 x 3 boxes (quick), 4 x 4 boxes, 5 x 5 boxes (long) | text row | none (non-visual) |
| Dots and Boxes | Games (best of) (`games`) | 3: 1 game, 3 games, 5 games | text row | none (non-visual) |
| Dots and Boxes | Paper (`theme`) | 4: Paper & Pencil, Blueprint, Chalkboard, Neon Night | picture | real game art (SetupPreviews) |
| Dots and Boxes | Who starts (`first`) | 3: You, Computer, Random | text row | none (non-visual) |
| Naval Battle | Board size (`board`) | 2: 10 x 10, 8 x 8 (quick) | text row | none (non-visual) |
| Naval Battle | Fleet (`fleet`) | 3: Classic (5 ships), Quick (3 ships), Armada (7 ships) | text row | none (non-visual) |
| Naval Battle | After a hit (`afterhit`) | 2: Turn passes, Shoot again | text row | none (non-visual) |
| Naval Battle | Battles (best of) (`games`) | 3: 1 battle, 3 battles, 5 battles | text row | none (non-visual) |
| Naval Battle | Waters (`theme`) | 4: Open Ocean, Night Watch, Arctic Strait, Sunset Fleet | picture | real game art (SetupPreviews) |
| Barrier Battle | Board size (`size`) | 2: 9 x 9, 7 x 7 (quick) | text row | none (non-visual) |
| Barrier Battle | Barriers each (`walls`) | 3: 10 barriers, 8 barriers, 6 barriers | text row | none (non-visual) |
| Barrier Battle | Games (best of) (`games`) | 3: 1 game, 3 games, 5 games | text row | none (non-visual) |
| Barrier Battle | Board (`theme`) | 3: Mint Garden, Walnut Board, Slate Court | picture | real game art (SetupPreviews) |
| Barrier Battle | Who starts (`first`) | 3: You, Computer, Random | text row | none (non-visual) |
| Tic Tac Toe | Board (`board`) | 3: Classic: 3 x 3, three in a row, Advanced: 4 x 4, four in a row, Expert: 5 x 5, four in a row | text row | none (non-visual) |
| Tic Tac Toe | Games (best of) (`games`) | 3: 1 game, 3 games, 5 games | text row | none (non-visual) |
| Tic Tac Toe | Theme (`theme`) | 5: Arcade Flat, Modern Minimal, Neon Arcade, Marble Elite, ... | picture | real game art (SetupPreviews) |
| Tic Tac Toe | Marks (`style`) | 6: Classic, Metallic, Neon, Wooden, ... | picture | real game art (SetupPreviews) |
| Tic Tac Toe | Who starts (`first`) | 3: You, Computer, Random | text row | none (non-visual) |
| Tic Tac Toe | Turn timer (`timer`) | 5: Off, 10 seconds, 20 seconds, 30 seconds, ... | text row | none (non-visual) |
| Tic Tac Toe | Undo (`undo`) | 2: Off, On | text row | none (non-visual) |
| Tic Tac Toe | Hints (`hints`) | 2: Off, On | text row | none (non-visual) |
| Tic Tac Toe | Practice mode (`practice`) | 2: Off, On (hints, undo, no timer) | text row | none (non-visual) |
| Connect Four | Board (`board`) | 3: Classic: 7 x 6, connect four, Compact: 6 x 5, connect four, Advanced: 9 x 7, connect five | text row | none (non-visual) |
| Connect Four | Games (best of) (`games`) | 3: 1 game, 3 games, 5 games | text row | none (non-visual) |
| Connect Four | Theme (`theme`) | 5: Classic Blue, Wooden Deluxe, Neon Grid, Metallic Championship, ... | picture | real game art (SetupPreviews) |
| Connect Four | Discs (`style`) | 6: Classic Solid, Metallic Coin, Neon Ring, Wooden Token, ... | picture | real game art (SetupPreviews) |
| Connect Four | Who starts (`first`) | 3: You, Computer, Random | text row | none (non-visual) |
| Connect Four | Turn timer (`timer`) | 5: Off, 10 seconds, 20 seconds, 30 seconds, ... | text row | none (non-visual) |
| Connect Four | Undo (`undo`) | 2: Off, On | text row | none (non-visual) |
| Connect Four | Hints (`hints`) | 2: Off, On | text row | none (non-visual) |
| Connect Four | Practice mode (`practice`) | 2: Off, On (hints, undo, no timer) | text row | none (non-visual) |
| Five in a Row | Board (`board`) | 3: Compact: 9 x 9, quick games, Standard: 15 x 15, the usual board, Extended: 19 x 19, a long fight | text row | none (non-visual) |
| Five in a Row | Rules (`rules`) | 2: Freestyle: five or more wins, Exact five: six or more does not win | text row | none (non-visual) |
| Five in a Row | Games (best of) (`games`) | 3: 1 game, 3 games, 5 games | text row | none (non-visual) |
| Five in a Row | Theme (`theme`) | 5: Traditional Bamboo, Premium Walnut, Marble Master, Zen Garden, ... | picture | real game art (SetupPreviews) |
| Five in a Row | Stones (`style`) | 6: Traditional, Polished Marble, Metallic, Wooden, ... | picture | real game art (SetupPreviews) |
| Five in a Row | Who starts (`first`) | 3: You, Computer, Random | text row | none (non-visual) |
| Five in a Row | Confirm each stone (`confirm`) | 2: Off, On (tap, then tap again) | text row | none (non-visual) |
| Five in a Row | Turn timer (`timer`) | 5: Off, 10 seconds, 20 seconds, 30 seconds, ... | text row | none (non-visual) |
| Five in a Row | Undo (`undo`) | 2: Off, On | text row | none (non-visual) |
| Five in a Row | Hints (`hints`) | 2: Off, On | text row | none (non-visual) |
| Five in a Row | Practice mode (`practice`) | 2: Off, On (hints, undo, no timer) | text row | none (non-visual) |
| Checkers | Variant (`variant`) | 2: American Checkers (8x8), International Draughts (10x10) | text row | none (non-visual) |
| Checkers | Computer strength (`strength`) | 6: From the level above, Beginner, Easy, Medium, ... | text row | none (non-visual) |
| Checkers | You play (`side`) | 3: First (bottom), Second (top), Random | text row | none (non-visual) |
| Checkers | Board (`theme`) | 6: Classic Wood, Royal Walnut, Black Marble, Championship Board, ... | picture | real game art (SetupPreviews) |
| Checkers | Pieces (`pieces`) | 6: Traditional Wooden, Polished Red and Black, Metallic Coins, Marble Stones, ... | picture | real game art (SetupPreviews) |
| Checkers | Undo (`undo`) | 2: Off, On | text row | none (non-visual) |
| Checkers | Hints (`hints`) | 2: Off, On | text row | none (non-visual) |
| Checkers | Practice mode (`practice`) | 2: Off, On (hints and undo) | text row | none (non-visual) |
| Chess | Computer strength (`strength`) | 6: From the level above, Beginner, Easy, Medium, ... | text row | none (non-visual) |
| Chess | You play (`side`) | 3: White, Black, Random | text row | none (non-visual) |
| Chess | Clock (`clock`) | 7: Casual (no clock), Bullet 1 min, Blitz 3 min + 2 s, Blitz 5 min, ... | text row | none (non-visual) |
| Chess | Board (`theme`) | 6: Classic Walnut, Royal Marble, Championship, Modern Glass, ... | picture | real game art (SetupPreviews) |
| Chess | Pieces (`pieces`) | 6: Classic Staunton, Polished Wooden, Royal Metallic, Marble, ... | picture | real game art (SetupPreviews) |
| Chess | Undo (`undo`) | 2: Off, On | text row | none (non-visual) |
| Chess | Hints (`hints`) | 2: Off, On | text row | none (non-visual) |
| Chess | Practice mode (`practice`) | 2: Off, On (hints, undo, no clock) | text row | none (non-visual) |
| Rock Paper Scissors | Rules (`variant`) | 2: Classic three hands, With Lizard and Spock | text row | none (non-visual) |
| Rock Paper Scissors | Match (`bestOf`) | 5: Best of 3, Best of 5, Best of 7, Best of 11, ... | text row | none (non-visual) |
| Rock Paper Scissors | Computer strength (`strength`) | 6: From the level above, Beginner, Easy, Medium, ... | text row | none (non-visual) |
| Rock Paper Scissors | Two players (`select`) | 2: Take turns (pass the device), Both at once (opposite edges) | text row | none (non-visual) |
| Rock Paper Scissors | Pick timer (`timer`) | 3: Off, 5 seconds, 10 seconds | text row | none (non-visual) |
| Rock Paper Scissors | Hands (`hands`) | 6: Classic, Boxing gloves, Robot, Cartoon, ... | picture | real game art (SetupPreviews) |
| Rock Paper Scissors | Stage (`stage`) | 6: Classic, Boxing ring, Science lab, Castle hall, ... | picture | real game art (SetupPreviews) |
| Rock Paper Scissors | Animation (`motion`) | 2: Full, Quick | text row | none (non-visual) |
| Quick Tap | Challenge (`play`) | 5: Reaction Duel, Speed Tap, Target Rush, Color Reflex, ... | text row | none (non-visual) |
| Quick Tap | Computer strength (`strength`) | 6: From the level above, Beginner, Easy, Medium, ... | text row | none (non-visual) |
| Quick Tap | Rounds (duel, colour, precision) (`count`) | 4: Best of 3, Best of 5, Best of 7, Best of 9 | text row | none (non-visual) |
| Quick Tap | Time (speed, targets) (`seconds`) | 6: 5 s (targets: 30 s), 10 s (targets: 30 s), 15 s (targets: 30 s), 30 s, ... | text row | none (non-visual) |
| Quick Tap | False start (`falseStart`) | 3: Lose the round, +400 ms penalty, Replay the round | text row | none (non-visual) |
| Quick Tap | GO signal (`signal`) | 2: Screen turns green, Sound only | text row | none (non-visual) |
| Quick Tap | Stage (`stage`) | 6: Classic Arcade, Neon Circuit, Digital Sports Arena, Space Control, ... | picture | real game art (SetupPreviews) |
| Quick Tap | Animation (`motion`) | 2: Full, Quick | text row | none (non-visual) |
| Memory Match | Game (`play`) | 6: Versus, Solo, Time Attack, Limited Moves, ... | text row | none (non-visual) |
| Memory Match | Board (`board`) | 5: Beginner 2x3, Easy 3x4, Medium 4x4, Hard 4x6, ... | text row | none (non-visual) |
| Memory Match | Computer strength (`strength`) | 6: From the level above, Beginner, Easy, Medium, ... | text row | none (non-visual) |
| Memory Match | After a match (Versus) (`turnRule`) | 2: Play again, Turn passes | text row | none (non-visual) |
| Memory Match | Time Attack clock (`timeLimit`) | 7: 30 seconds, 45 seconds, 1 minute, 1.5 minutes, ... | text row | none (non-visual) |
| Memory Match | Limited Moves (`moveRule`) | 3: Relaxed, Normal, Tight | text row | none (non-visual) |
| Memory Match | Ladder level (`challenge`) | 30: Level 1: First flip, Level 2: Quick glance, Level 3: Eight tries, Level 4: Warm up, ... | text row | none (non-visual) |
| Memory Match | Cards (`collection`) | 4: Animals, Fresh, Space, Vehicles | picture | real game art (SetupPreviews) |
| Memory Match | Table (`env`) | 6: Wooden table, Marble hall, Cosy room, Space station, ... | picture | real game art (SetupPreviews) |
| Memory Match | Animation (`motion`) | 2: Full, Quick | text row | none (non-visual) |
| Hungry Hippos | Computer strength (`strength`) | 6: From the level above, Beginner, Easy, Medium, ... | text row | none (non-visual) |
| Hungry Hippos | Time (`seconds`) | 4: 30 seconds, 1 minute, 1.5 minutes, 2 minutes | text row | none (non-visual) |
| Hungry Hippos | Marbles (`marbles`) | 3: A few, Normal, Lots | text row | none (non-visual) |
| Hungry Hippos | Marbles speed up (`speedup`) | 2: Yes, No | text row | none (non-visual) |
| Hungry Hippos | Bowl (`arena`) | 3: Wooden bowl, Candy bowl, Ice rink | picture | real game art (SetupPreviews) |
| Hungry Hippos | Animation (`motion`) | 2: Full, Quick | text row | none (non-visual) |
| Triple Match | Computer strength (`strength`) | 6: From the level above, Beginner, Easy, Medium, ... | text row | none (non-visual) |
| Triple Match | Time (`seconds`) | 4: 1 minute, 1.5 minutes, 2 minutes, 3 minutes | text row | none (non-visual) |
| Triple Match | Board (`size`) | 3: Small (4 x 4), Normal (5 x 5), Large (6 x 6) | text row | none (non-visual) |
| Triple Match | Kinds of objects (`kinds`) | 3: 5 kinds, 6 kinds, 7 kinds | text row | none (non-visual) |
| Triple Match | Look (`theme`) | 3: Mint, Night, Sunset | picture | real game art (SetupPreviews) |
| Triple Match | Animation (`motion`) | 2: Full, Quick | text row | none (non-visual) |
| Number Clash | Computer strength (`strength`) | 6: From the level above, Beginner, Easy, Medium, ... | text row | none (non-visual) |
| Number Clash | Rounds (`count`) | 3: 5 rounds, 8 rounds, 12 rounds | text row | none (non-visual) |
| Number Clash | Biggest number (`maxnum`) | 3: Up to 9, Up to 15, Up to 25 | text row | none (non-visual) |
| Number Clash | Look (`look`) | 3: Ocean, Grape, Ember | picture | real game art (SetupPreviews) |
| Line Them Up | Computer strength (`strength`) | 6: From the level above, Beginner, Easy, Medium, ... | text row | none (non-visual) |
| Line Them Up | First to (`goal`) | 3: 3 lines, 5 lines, 8 lines | text row | none (non-visual) |
| Line Them Up | Board (`board`) | 3: 5 x 5, 6 x 6, 7 x 7 | text row | none (non-visual) |
| Line Them Up | Line length (`len`) | 2: 3 in a row, 4 in a row | text row | none (non-visual) |
| Line Them Up | Colours (`colors`) | 2: 3 colours, 4 colours | text row | none (non-visual) |
| Line Them Up | Diagonal lines (`diag`) | 2: Count, Do not count | text row | none (non-visual) |
| Line Them Up | Look (`look`) | 3: Wooden board, Slate, Candy | picture | real game art (SetupPreviews) |
| Tug of War | Computer strength (`strength`) | 6: From the level above, Beginner, Easy, Medium, ... | text row | none (non-visual) |
| Tug of War | Match (`bestof`) | 3: One round, Best of 3, Best of 5 | text row | none (non-visual) |
| Tug of War | Round time (`time`) | 4: 15 seconds, 20 seconds, 30 seconds, 45 seconds | text row | none (non-visual) |
| Tug of War | Stamina (`stamina`) | 2: On: fast tapping tires you, Off: just tap | text row | none (non-visual) |
| Tug of War | Look (`look`) | 3: Meadow, Beach, Snow | picture | real game art (SetupPreviews) |

## Notes and honest limits
- 52 picture selectors across 26 games. Ping Pong has no appearance settings, so it has no picture rows.
- Air Hockey: only the table is a real setting; mallets and pucks are not independent settings in the game, so no card is offered for them (no unsupported options).
- Sword Duel: fighters share one body model; the card preview shows the fighter palette on the real idle sprite. Spinner and Sumo arenas are palette cards over a single arena art.
- Mini Golf: course cards are crops of the real course holes rendered by the game itself (`tools/gen_golf_previews.gd`); balls and putters are drawn with the game's own shapes (`tools/gen_golf_equipment.gd`).
- Tug of War: the preview is now a composite of ground, rope and both characters (replacing the small marker disc).
- Text rows (counts, timers, difficulty, mode, toggles) are deliberately not pictures.
- Selection to gameplay mapping, saved-value restore, invalid-value fallback and missing-art fallback are covered by unit tests; an on-device end-to-end "pick option, start, see it in game" check was done only for spot cases, not all 52.
