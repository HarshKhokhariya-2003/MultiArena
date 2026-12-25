import type { ProjectileBody } from './ProjectileBody';

/**
 * Spin conventions: with the ball moving toward +z, a positive `wy` (spin about the vertical axis) pushes it toward +x
 * (it curves to the right as seen from behind the ball). Backspin on a ball moving toward +z is a NEGATIVE `wx`, which
 * lifts it a little (the Magnus force points up).
 */
export function curveSpin(strength: number): { wx: number; wy: number; wz: number } { return { wx: 0, wy: strength, wz: 0 }; }
export function backSpin(strength: number): { wx: number; wy: number; wz: number } { return { wx: -Math.abs(strength), wy: 0, wz: 0 }; }

/** Advance the drawing rotation. Rotation is cosmetic and never feeds back into the physics. */
export function spinRotation(b: ProjectileBody, dt: number): void {
  b.rotX += b.wx * dt; b.rotY += b.wy * dt; b.rotZ += b.wz * dt;
  const TAU = Math.PI * 2;
  if (Math.abs(b.rotX) > 1e4) b.rotX %= TAU;
  if (Math.abs(b.rotY) > 1e4) b.rotY %= TAU;
  if (Math.abs(b.rotZ) > 1e4) b.rotZ %= TAU;
}
