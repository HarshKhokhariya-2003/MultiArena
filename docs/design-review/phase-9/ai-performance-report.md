# AI performance (measured in Node under Jest on the development Mac — NOT on a phone)

Chess (start position unless noted): Beginner d1 2–4 ms; Easy d2 13–51 ms; Medium d3 17–191 ms; Hard d6 331 ms (middlegame d5 700 ms); Expert d7 2205 ms start, d5 2201 ms middlegame (time-budget capped). ~60–130k nodes/s.
Checkers (`checkersBench.test.ts`): American Beginner d1 2 ms; Easy d2 6 ms; Medium d5 22 ms; Hard d9 271 ms; Expert d11 1.8 s (313k nodes). International Beginner d1 2 ms; Easy d2 6 ms; Medium d3 11 ms; Hard d5 31 ms; Expert d8 531 ms.
Budgets: every search honours a time and node budget, yields to the event loop about every 8 ms, and is cancelled through a token; stale results are dropped by session and move-count checks. Hermes on a phone will be slower; I did not measure device search times or frame rates. Strength is uncalibrated: no Elo is claimed. Tests show higher levels beat lower ones in self-play samples.
