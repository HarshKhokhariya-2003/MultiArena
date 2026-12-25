import { cleanStick } from '../shared/combat/CharacterMovement';
import type { GameInput } from '../shared/core/GameTypes';
import type { SumoState } from './SumoBattleTypes';

/** Stick and the two hold buttons. Player 2's stick is turned into world coordinates in two-player mode (see Spinner Battle). */
export function applySumoInput(s: SumoState, input: GameInput, flipPlayer2: boolean): void {
  const u = s.units[input.player];
  if (input.type === 'axis') {
    const v = cleanStick(input.x, input.y);
    const flip = flipPlayer2 && input.player === 'p2';
    u.inX = flip ? -v.x : v.x;
    u.inY = flip ? -v.y : v.y;
  } else if (input.type === 'button') {
    if (input.id === 'charge') {
      if (input.pressed && !u.chargeHeld) u.chargeLatch = true;
      u.chargeHeld = input.pressed;
    } else if (input.id === 'guard') {
      u.guardHeld = input.pressed;
    }
  }
}
