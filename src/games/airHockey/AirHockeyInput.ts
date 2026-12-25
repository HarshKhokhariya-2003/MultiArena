import type { GameInput } from '../shared/core/GameTypes';
import { clamp } from '../shared/physics/Vector2';
import { clampStriker } from './AirHockeyPhysics';
import type { AirHockeyState } from './AirHockeyTypes';

/** How far the target may run ahead of the striker (logical units), so it stops soon after the finger does. */
export const MAX_TARGET_LAG = 90;

/**
 * Turns a drag into a striker target. Relative mode moves the target by the finger's movement, so touching a new
 * spot never makes the striker jump; direct mode puts the target under the finger. AI "axis" inputs carry the target.
 * Targets are always kept on the striker's legal area.
 */
export function applyStrikerInput(s: AirHockeyState, input: GameInput): void {
  const st = s.strikers[input.player];
  const phys = s.settings.physics;
  const pos = st.body.position;
  if (input.type === 'axis') {
    const t = clampStriker(phys, input.player, input.x, input.y);
    st.targetX = t.x; st.targetY = t.y;
    return;
  }
  if (input.type !== 'drag') return;
  if (input.phase === 'end') { st.touching = false; st.lastDragX = null; st.lastDragY = null; return; }
  st.touching = true;
  let tx: number;
  let ty: number;
  if (s.settings.controlMode === 'direct') {
    tx = input.x; ty = input.y;
  } else {
    const first = input.phase === 'start' || st.lastDragX === null || st.lastDragY === null;
    tx = st.targetX + (first ? 0 : input.x - (st.lastDragX as number)) * s.settings.sensitivity;
    ty = st.targetY + (first ? 0 : input.y - (st.lastDragY as number)) * s.settings.sensitivity;
  }
  st.lastDragX = input.x;
  st.lastDragY = input.y;
  // Limit how far the target may run ahead of the striker.
  const lx = tx - pos.x;
  const ly = ty - pos.y;
  const lm = Math.hypot(lx, ly);
  if (lm > MAX_TARGET_LAG) { tx = pos.x + (lx / lm) * MAX_TARGET_LAG; ty = pos.y + (ly / lm) * MAX_TARGET_LAG; }
  const c = clampStriker(phys, input.player, clamp(tx, -1e6, 1e6), clamp(ty, -1e6, 1e6));
  st.targetX = c.x;
  st.targetY = c.y;
}
