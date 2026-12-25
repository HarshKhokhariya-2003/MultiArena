import type { GameInput } from '../shared/core/GameTypes';
import type { RacingState } from './RacingCarsTypes';

/**
 * Buttons: left, right, gas, brake, nitro. A wheel widget sends an analog axis whose x is the steering (the widget is in
 * the player's own frame, so no flip is needed for player 2). The AI uses the same axis: x = steering, y = throttle 0..1.
 * Steering is relative to the car, so the rotated player-2 control band needs no mirroring.
 */
export function applyRacingInput(s: RacingState, input: GameInput, isAI: boolean): void {
  const c = s.cars[input.player];
  const sens = s.settings.steerSensitivity;
  if (input.type === 'axis') {
    const x = Number.isFinite(input.x) ? input.x : 0;
    c.axisSteer = Math.max(-1, Math.min(1, x * (isAI ? 1 : sens)));
    if (isAI) c.aiThrottle = Math.max(0, Math.min(1, Number.isFinite(input.y) ? input.y : 0));
    // A released wheel centres: the widget reports (0, 0) on release.
    if (!isAI && x === 0 && input.y === 0) c.axisSteer = null;
  } else if (input.type === 'button') {
    switch (input.id) {
      case 'left': c.leftHeld = input.pressed; break;
      case 'right': c.rightHeld = input.pressed; break;
      case 'gas': c.gasHeld = input.pressed; break;
      case 'brake': c.brakeHeld = input.pressed; break;
      case 'nitro': c.nitroHeld = input.pressed; break;
    }
  }
}

/** Release everything (pause, round end, losing focus) so no pedal or wheel stays stuck. */
export function clearRacingInput(s: RacingState): void {
  for (const c of [s.cars.p1, s.cars.p2]) {
    c.leftHeld = c.rightHeld = c.gasHeld = c.brakeHeld = c.nitroHeld = false;
    c.axisSteer = null;
    if (c.aiThrottle === null) c.steerIn = 0;
  }
}
