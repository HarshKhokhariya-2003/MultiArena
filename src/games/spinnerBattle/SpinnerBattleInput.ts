import { cleanStick } from '../shared/combat/CharacterMovement';
import type { GameInput } from '../shared/core/GameTypes';
import type { SpinnerState } from './SpinnerBattleTypes';

/**
 * Stick and button input. A touch joystick on player 2's rotated control band reports the direction from that
 * player's own point of view, so in two-player mode it is turned half a circle into world coordinates. The AI already
 * speaks in world coordinates.
 */
export function applySpinnerInput(s: SpinnerState, input: GameInput, flipPlayer2: boolean): void {
  const u = s.units[input.player];
  if (input.type === 'axis') {
    const v = cleanStick(input.x, input.y);
    const flip = flipPlayer2 && input.player === 'p2';
    u.inX = flip ? -v.x : v.x;
    u.inY = flip ? -v.y : v.y;
  } else if (input.type === 'button' && input.id === 'boost') {
    // Latch the press so a tap that begins and ends between two simulation steps is still seen.
    if (input.pressed && !u.boostHeld) u.boostLatch = true;
    u.boostHeld = input.pressed;
  }
}
