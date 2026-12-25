import { clamp } from '../shared/physics/Vector2';
import type { PingPongPhysicsParams } from './PingPongConfig';

export type Deflection = { vx: number; vy: number; spin: number };

/** Ball speed for a rally after `hits` paddle returns: grows geometrically and never leaves [minSpeed, maxSpeed]. */
export function rallySpeed(p: PingPongPhysicsParams, hits: number): number {
  return clamp(p.serveSpeed * Math.pow(p.rallyGain, Math.max(0, hits)), p.minSpeed, p.maxSpeed);
}

/**
 * Keeps the ball useful: its angle from the vertical never exceeds `maxBounceAngle` and its vertical share of the
 * speed never drops below `minVerticalFraction`, so rallies cannot degenerate into endless sideways bouncing.
 * `fallbackSignY` picks the direction when the ball is exactly horizontal.
 */
export function constrainDirection(vx: number, vy: number, speed: number, p: PingPongPhysicsParams, fallbackSignY: number): { vx: number; vy: number } {
  if (!(speed > 0) || !Number.isFinite(vx + vy)) return { vx: 0, vy: fallbackSignY * Math.max(speed, p.minSpeed) };
  const signY = vy === 0 ? (fallbackSignY || 1) : Math.sign(vy);
  const signX = Math.sign(vx);
  const cosMax = Math.cos(p.maxBounceAngle);
  const minFrac = Math.max(p.minVerticalFraction, cosMax);
  const mag = Math.hypot(vx, vy);
  const frac = mag > 0 ? Math.min(1, Math.abs(vy) / mag) : 0;
  const f = Math.max(frac, minFrac);
  const nvy = signY * speed * f;
  const nvx = signX * speed * Math.sqrt(Math.max(0, 1 - f * f));
  return { vx: nvx, vy: nvy };
}

/**
 * Outgoing velocity for a paddle return. The horizontal hit position sets the angle (centre = straight, edges =
 * steep), the paddle's own velocity bends it a little further, and the result is re-normalised to `speed`.
 * `outDirY` is -1 for the bottom paddle (ball goes up the screen) and +1 for the top paddle.
 */
export function deflectBall(args: {
  p: PingPongPhysicsParams; ballX: number; paddleX: number; paddleHalfWidth: number; paddleVx: number; speed: number; outDirY: number;
}): Deflection {
  const { p, ballX, paddleX, paddleHalfWidth, paddleVx, speed, outDirY } = args;
  const offset = clamp((ballX - paddleX) / (paddleHalfWidth + p.ballRadius * 0.5), -1, 1);
  const angle = offset * p.maxBounceAngle;
  let vx = Math.sin(angle) * speed;
  let vy = outDirY * Math.cos(angle) * speed;
  vx += paddleVx * p.paddleInfluence;
  const m = Math.hypot(vx, vy);
  if (m > 0) { vx = (vx / m) * speed; vy = (vy / m) * speed; }
  const c = constrainDirection(vx, vy, speed, p, outDirY);
  return { vx: c.vx, vy: c.vy, spin: clamp(paddleVx * p.spinStrength, -p.maxSpin, p.maxSpin) };
}

/** Rotates a velocity by `spin * dt` radians, keeping its speed. Spin is what makes a returned ball curve. */
export function applySpin(vx: number, vy: number, spin: number, dt: number): { vx: number; vy: number } {
  const a = spin * dt;
  if (a === 0) return { vx, vy };
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { vx: vx * c - vy * s, vy: vx * s + vy * c };
}

/**
 * Next paddle velocity: ease toward `targetX` at no more than `maxSpeed`, change velocity by at most `accel * dt`,
 * and never leave [minX, maxX]. Returns the velocity to apply for this step.
 */
export function paddleVelocity(x: number, vx: number, targetX: number, dt: number, maxSpeed: number, accel: number, minX: number, maxX: number): number {
  if (!(dt > 0)) return 0;
  // Brake early enough to stop at a wall without a jolt: the fastest speed from which `accel` can still stop in the room
  // left (minus one step of travel, with a safety margin on the deceleration).
  const room = (d: number) => Math.max(0, d - Math.abs(vx) * dt);
  const stopRight = Math.sqrt(2 * accel * 0.85 * room(maxX - x));
  const stopLeft = Math.sqrt(2 * accel * 0.85 * room(x - minX));
  const desired = clamp((targetX - x) * 22, -Math.min(maxSpeed, stopLeft), Math.min(maxSpeed, stopRight));
  const dv = clamp(desired - vx, -accel * dt, accel * dt);
  let next = clamp(vx + dv, -maxSpeed, maxSpeed);
  const nx = x + next * dt;
  if (nx < minX || nx > maxX) next = (clamp(nx, minX, maxX) - x) / dt;
  return Number.isFinite(next) ? next : 0;
}
