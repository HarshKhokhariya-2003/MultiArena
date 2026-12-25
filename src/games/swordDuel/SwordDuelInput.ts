import { cleanStick } from '../shared/combat/CharacterMovement';
import type { GameInput } from '../shared/core/GameTypes';
import { SWORD_BALANCE as B } from './SwordDuelConfig';
import type { SwordState } from './SwordDuelTypes';

/** How long a tap or dodge press is remembered while the fighter is busy, so a press just before recovery ends still counts. */
export const INPUT_BUFFER = 0.15;

/**
 * Stick plus Attack (tap = light, hold = heavy), Block (hold) and Dodge. Player 2's stick is turned into world
 * coordinates in two-player mode, as in the other arena games.
 */
export function applySwordInput(s: SwordState, input: GameInput, flipPlayer2: boolean): void {
  const f = s.fighters[input.player];
  if (input.type === 'axis') {
    const v = cleanStick(input.x, input.y);
    const flip = flipPlayer2 && input.player === 'p2';
    f.inX = flip ? -v.x : v.x;
    f.inY = flip ? -v.y : v.y;
    return;
  }
  if (input.type !== 'button') return;
  if (input.id === 'attack') {
    if (input.pressed && !f.attackHeld) { f.attackHeld = true; f.attackHeldT = 0; f.heavyDone = false; }
    else if (!input.pressed && f.attackHeld) {
      f.attackHeld = false;
      if (!f.heavyDone && f.attackHeldT < B.heavyHold) f.lightBuf = INPUT_BUFFER;
    }
  } else if (input.id === 'block') {
    f.blockHeld = input.pressed;
  } else if (input.id === 'dodge') {
    if (input.pressed && !f.dodgeHeld) f.dodgeBuf = INPUT_BUFFER;
    f.dodgeHeld = input.pressed;
  }
}
