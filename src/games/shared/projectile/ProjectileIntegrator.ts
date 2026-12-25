import type { ProjectileEnv } from './GravityModel';
import type { ProjectileBody } from './ProjectileBody';
import { spinRotation } from './SpinModel';

/** Compute the acceleration on the body from gravity, drag and the Magnus effect, and store it on the body. */
export function computeAcceleration(b: ProjectileBody, env: ProjectileEnv): void {
  const sp = Math.hypot(b.vx, b.vy, b.vz);
  const drag = env.dragK * sp;
  // Magnus: a = k (w x v)
  const cx = b.wy * b.vz - b.wz * b.vy;
  const cy = b.wz * b.vx - b.wx * b.vz;
  const cz = b.wx * b.vy - b.wy * b.vx;
  b.ax = -drag * b.vx + env.magnus * cx;
  b.ay = -env.gravity - drag * b.vy + env.magnus * cy;
  b.az = -drag * b.vz + env.magnus * cz;
}

/** Plain fixed step (no collisions). Semi-implicit Euler: stable for the step sizes used here. */
export function integrate(b: ProjectileBody, dt: number, env: ProjectileEnv): void {
  b.px = b.x; b.py = b.y; b.pz = b.z;
  computeAcceleration(b, env);
  b.vx += b.ax * dt; b.vy += b.ay * dt; b.vz += b.az * dt;
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  const k = Math.exp(-env.spinDecay * dt);
  b.wx *= k; b.wy *= k; b.wz *= k;
  spinRotation(b, dt);
}
