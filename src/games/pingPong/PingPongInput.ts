import type { GameInput } from '../shared/core/GameTypes';
import { clamp } from '../shared/physics/Vector2';
import type { PingPongState } from './PingPongTypes';

/** How far the target may run ahead of the paddle (logical units), so the paddle stops soon after the finger does. */
export const MAX_TARGET_LAG = 70;

/**
 * Turns a drag into a paddle target. Relative mode moves the target by the finger's movement, so touching a new spot
 * never makes the paddle jump; direct mode puts the target under the finger. AI "axis" inputs carry the target x.
 */
export function applyPaddleInput(s: PingPongState, input: GameInput, minX: number, maxX: number): void {
  const pad = s.paddles[input.player];
  const x = pad.body.position.x;
  if (input.type === 'axis') {
    pad.targetX = clamp(input.x, minX, maxX);
    return;
  }
  if (input.type !== 'drag') return;
  if (input.phase === 'end') { pad.touching = false; pad.lastDragX = null; return; }
  pad.touching = true;
  if (s.settings.controlMode === 'direct') {
    pad.targetX = clamp(input.x, minX, maxX);
  } else {
    const dx = input.phase === 'start' || pad.lastDragX === null ? 0 : input.x - pad.lastDragX;
    pad.targetX = clamp(pad.targetX + dx * s.settings.sensitivity, minX, maxX);
  }
  pad.lastDragX = input.x;
  pad.targetX = clamp(pad.targetX, x - MAX_TARGET_LAG, x + MAX_TARGET_LAG);
  pad.targetX = clamp(pad.targetX, minX, maxX);
}
