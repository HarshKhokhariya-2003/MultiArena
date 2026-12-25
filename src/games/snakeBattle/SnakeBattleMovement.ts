import { SNAKE } from './SnakeBattleConfig';
import type { SnakeSettings } from './SnakeBattleConfig';
import type { SnakeUnit } from './SnakeBattleTypes';

export const wrapAngle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/** Number of whole body segments a snake of this length has. */
export const segmentsOf = (length: number): number => Math.floor(length / SNAKE.segGap);

/**
 * Turn the heading toward the stick direction at a limited rate. Releasing the stick keeps the current heading, so a
 * snake never stops or wanders on its own, and because the turn is rate limited it can never reverse in one step.
 */
export function steer(u: SnakeUnit, settings: SnakeSettings, dt: number): void {
  if (u.hasInput) {
    u.target = Math.atan2(u.inY, u.inX);
    let rate = SNAKE.turnRate * (u.boosting ? SNAKE.boostTurnFactor : 1);
    if (settings.slippery && settings.arena.style === 'frozen') rate *= SNAKE.iceTurnFactor;
    const diff = wrapAngle(u.target - u.dir);
    u.dir = wrapAngle(u.dir + clamp(diff, -rate * dt, rate * dt));
  } else {
    u.target = u.dir;
  }
}

/** Desired speed from boost, power-ups and slow fields, always within the global limit. */
export function targetSpeed(u: SnakeUnit, slowFactor: number): number {
  let v = SNAKE.baseSpeed;
  if (u.boosting) v *= SNAKE.boostFactor;
  if (u.effects.speed > 0) v *= SNAKE.power.speedBonus;
  v *= slowFactor;
  return Math.min(SNAKE.maxSpeed, Math.max(0, v));
}

/** Boost energy: drains while boosting, regenerates after a short pause. Returns seconds spent boosting this step. */
export function updateBoost(u: SnakeUnit, dt: number): number {
  const wants = u.boostHeld && u.alive;
  if (u.boosting) {
    if (!wants || u.energy.empty) u.boosting = false;
  } else if (wants && u.energy.value >= SNAKE.boost.minToStart) {
    u.boosting = true;
  }
  if (u.boosting) {
    u.energy.drain(SNAKE.boost.drain * dt);
    u.sinceBoost = 0;
    return dt;
  }
  u.sinceBoost += dt;
  if (u.sinceBoost >= SNAKE.boost.regenDelay) u.energy.restore(SNAKE.boost.regen * dt);
  return 0;
}

/** Grow toward the target length smoothly (the tail extends instead of popping). */
export function updateLength(u: SnakeUnit, dt: number): void {
  if (u.length < u.targetLength) {
    const before = segmentsOf(u.length);
    u.length = Math.min(u.targetLength, u.length + SNAKE.growSpeed * dt);
    if (segmentsOf(u.length) > before) u.growPulse = 1;
  }
  const cap = SNAKE.maxLen * SNAKE.segGap;
  if (u.targetLength > cap) u.targetLength = cap;
  if (u.length > cap) u.length = cap;
  u.maxLen = Math.max(u.maxLen, segmentsOf(u.length));
}
