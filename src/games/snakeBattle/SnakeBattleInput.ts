import { cleanStick } from '../shared/combat/CharacterMovement';
import type { GameInput } from '../shared/core/GameTypes';
import { SNAKE } from './SnakeBattleConfig';
import type { SnakeState } from './SnakeBattleTypes';

/**
 * Joystick and boost button. Player 2's joystick is on a rotated control band in local play, so its direction is turned
 * half a circle into arena coordinates; the AI already speaks arena coordinates. Releasing the stick clears the input,
 * and the snake simply keeps its heading.
 */
export function applySnakeInput(s: SnakeState, input: GameInput, flipPlayer2: boolean): void {
  const u = s.units[input.player];
  if (input.type === 'axis') {
    const v = cleanStick(input.x, input.y);
    const flip = flipPlayer2 && input.player === 'p2';
    u.inX = flip ? -v.x : v.x;
    u.inY = flip ? -v.y : v.y;
    u.hasInput = Math.hypot(u.inX, u.inY) > SNAKE.deadZone;
  } else if (input.type === 'button' && input.id === 'boost') {
    u.boostHeld = input.pressed;
  }
}
