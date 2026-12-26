# Memory Match — AI report

`MemoryAI.ts` is given only observations: (card index, identity) for cards that were really turned face up, plus the list of positions still free. It has no import from the engine and no access to the hidden board; a test scans the module imports and the call signatures.

| Level | Memory capacity | Forgetting | Behaviour |
| --- | --- | --- | --- |
| Beginner | 2–3 cards | high | mostly random |
| Easy | 4–5 recent | medium | sometimes uses a known pair |
| Medium | ~8 | low | takes known pairs, otherwise explores |
| Hard | large | very low | always takes known pairs, flips unseen cards first, avoids known mismatches for card two |
| Expert | all | none | optimal use of what it has seen |

Each level has a human-like thinking delay (about 450–1100 ms). Plans are cancellable and the AI "looks" at cards by flipping them through the same engine path as a person.

Measured in jest (seeded, 40 games each, 4×4 board, 14-attempt budget, pairs found): beginner 1.0, easy 2.9, medium 6.7, hard 7.95, expert 8.0. Expert beat beginner head to head. These are simulation numbers, not play-tested with people.

Limitation: after a restore the computer's memory is rebuilt from saved observations only, so it forgets what it had forgotten.
