# Quick Tap — visual review

Screenshots (`screenshots/`, emulator): `4-gameplay.png` WAIT state (amber octagon, "Do not tap yet", two big beveled pads, the top player's text upside down for them), `t6.png` GO state (green disc with "GO!" and chevrons, green ring, TAP! label), `v-false-start.png` (FALSE START on the pad, FASTER! badge for the opponent), `u1.png` result sheet ("Computer wins, Rounds 0 - 3", Play again / Results and statistics / Change settings / Choose another game).

Works: signal changes shape as well as colour; both pads and labels are rotated correctly; HUD pips show round score; false start is detected and shown.

Issues: the WAIT octagon contains two bars that look like a pause icon; the opponent's reaction area shows an empty "ms" label on a false start; only the default environment (Classic Arcade by the registry default) and the Reaction Duel mode were seen on the device. Speed Tap, Target Rush, Color Reflex, Precision Tap, the solo challenge picker and the other five environments were only exercised in jest and SVG previews by the author.
