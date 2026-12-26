# Phase 11 — completion checklist

✅ done and verified · 🟡 done, partly verified · ❌ not done

## Memory Match
- ✅ Rules, 5 boards (2×3 … 6×6), exactly-two-per-identity, turn rules, draw handling (tests)
- ✅ Modes: Competitive, Solo, Time Attack, Limited Moves, Preview, 30-level ladder (tests; 🟡 not run on device)
- ✅ Memory-based AI, 5 levels, no hidden-board access (tests)
- ✅ 8 collections (150 faces), 6 tables; 🟡 only Animals, Ocean and Wood, Neon seen on device
- 🟡 Flip animation: implemented with perspective squash and midpoint face swap; two flips seen on device, motion not watched
- ✅ Save/restore with validation, records, stats; ✅ registered and playable

## Rock Paper Scissors
- ✅ Standard and Lizard Spock rules (all 9 and 25 outcomes tested), draws replayed
- ✅ Private-turn flow verified on device; 🟡 opposing sides tested only in jest
- ✅ AI cannot see the current choice; 5 levels (statistically tested)
- ✅ 6 hand sets, 6 arenas drawn; 🟡 only Classic hands/arena seen on device
- ✅ Round animation sequence, rules chart, results; 🟡 advanced mode and timer not run on device

## Quick Tap
- ✅ 5 modes and a 40-level solo ladder, in tests; 🟡 only Reaction Duel run on device
- ✅ False starts, held-touch rejection, pointer ownership, tie tolerance (tests); false start seen on device
- ✅ Timing architecture and limits documented; input probe measured on the emulator (7 samples)
- ❌ Real simultaneous two-finger verification (no physical device or multi-touch automation)

## Shared
- ✅ Registry: 19 playable games (verified by tests); 26 new sounds; persistence store; stats
- ✅ tsc, eslint (0 errors), jest 1333 passing; Android debug and iOS simulator builds succeed (incremental)
- 🟡 Performance: emulator frame times only, debug build
- ❌ Reference videos watched (none could be); recordings reviewed; physical-device testing; release builds
- ❌ Not started: Phase 12
