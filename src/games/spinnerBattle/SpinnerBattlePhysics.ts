import { approachVelocity } from '../shared/combat/CharacterMovement';
import { clamp } from '../shared/physics/Vector2';
import type { SpinnerArena } from './SpinnerBattleArenas';
import { SPINNER_BALANCE, type SpinnerSpec } from './SpinnerBattleConfig';

const out = { x: 0, y: 0 };

/** Movement speed multiplier from remaining spin energy: a nearly stopped top barely moves. */
export const energySpeedScale = (energy: number): number => 0.45 + 0.55 * clamp(energy / SPINNER_BALANCE.sluggishEnergy, 0, 1);

/** Visual spin rate (rad/s), proportional to remaining energy. */
export const spinRate = (energy: number): number => 4 + 16 * clamp(energy / 100, 0, 1);

/**
 * New velocity after one step of stick control. The stick sets the wanted velocity (up to the spinner's top speed,
 * reduced at low energy); acceleration is limited, and so is braking, which is much weaker on ice. A velocity above
 * the wanted one (after a hit or a boost) is never cut instantly.
 */
export function controlVelocity(spec: SpinnerSpec, arena: SpinnerArena, vx: number, vy: number, stickX: number, stickY: number, energy: number, aiScale: number, dt: number): { x: number; y: number } {
  const scale = energySpeedScale(energy) * aiScale;
  const sx = Number.isFinite(stickX) ? stickX : 0;
  const sy = Number.isFinite(stickY) ? stickY : 0;
  const wx = sx * spec.maxSpeed * scale;
  const wy = sy * spec.maxSpeed * scale;
  const accel = spec.accel * arena.traction;
  const brake = spec.accel * 0.55 * arena.brake;
  approachVelocity(vx, vy, wx, wy, accel, brake, dt, out);
  return out;
}

/** Applies a boost: adds `boostSpeed` along (dx, dy) and caps the result. Returns the new velocity. */
export function boostVelocity(spec: SpinnerSpec, vx: number, vy: number, dx: number, dy: number): { x: number; y: number } {
  const m = Math.hypot(dx, dy) || 1;
  let nx = vx + (dx / m) * spec.boostSpeed;
  let ny = vy + (dy / m) * spec.boostSpeed;
  const cap = spec.maxSpeed * SPINNER_BALANCE.boostMaxSpeedFactor;
  const sp = Math.hypot(nx, ny);
  if (sp > cap) { nx = (nx / sp) * cap; ny = (ny / sp) * cap; }
  return { x: nx, y: ny };
}

/** Spin energy lost to a hit: the one hit loses more than the one hitting. */
export const hitEnergyLoss = (spec: SpinnerSpec, closing: number, struck: boolean): number => closing * spec.hitDrain * (struck ? 1 : 0.7);

/** Platform radius during sudden death. */
export const suddenDeathRadius = (elapsedInSuddenDeath: number): number =>
  Math.max(SPINNER_BALANCE.suddenDeathMinRadius, SPINNER_BALANCE.arenaRadius - SPINNER_BALANCE.suddenDeathShrink * elapsedInSuddenDeath);
