import { approachVelocity } from '../shared/combat/CharacterMovement';
import { SUMO_BALANCE as B, type SumoSpec } from './SumoBattleConfig';
import type { SumoAction } from './SumoBattleTypes';

const out = { x: 0, y: 0 };

/** Fraction of full speed allowed in each action. */
export function actionSpeedScale(a: SumoAction): number {
  switch (a) {
    case 'guard': return B.guardSpeed;
    case 'recover': return B.recoverySpeed;
    case 'stagger': return B.staggerSpeed;
    case 'winded': return 0.35;
    default: return 1;
  }
}

/** New velocity from stick control: smooth start, firm stop, and a slower stop after a charge. */
export function walkVelocity(spec: SumoSpec, vx: number, vy: number, stickX: number, stickY: number, action: SumoAction, aiScale: number, dt: number): { x: number; y: number } {
  const k = actionSpeedScale(action) * aiScale;
  const sx = Number.isFinite(stickX) ? stickX : 0;
  const sy = Number.isFinite(stickY) ? stickY : 0;
  approachVelocity(vx, vy, sx * spec.maxSpeed * k, sy * spec.maxSpeed * k, spec.accel, spec.decel, dt, out);
  return out;
}

/** Charge velocity: a dash of `chargeSpeed` along the facing direction. */
export const chargeVelocity = (spec: SumoSpec, face: number): { x: number; y: number } => ({ x: Math.cos(face) * spec.chargeSpeed, y: Math.sin(face) * spec.chargeSpeed });

/** Round time-up tiebreaker: whoever stands closer to the middle of the ring is "holding the centre". */
export function centreWinner(distA: number, distB: number): 'p1' | 'p2' | null {
  if (Math.abs(distA - distB) < B.levelDistance) return null;
  return distA < distB ? 'p1' : 'p2';
}

export const suddenDeathRadius = (t: number): number => Math.max(B.suddenDeathMin, B.ringRadius - B.suddenDeathShrink * t);
