import type { ProjectileEnv } from './GravityModel';
import { ProjectileBody } from './ProjectileBody';
import { integrate } from './ProjectileIntegrator';

/**
 * Free-flight prediction with the same integrator the game uses (gravity, drag, Magnus). Contacts are not simulated, so it
 * answers "where will this ball be when it reaches a plane / how does its path look", which is what aiming aids and the
 * AI need. The step count is always bounded.
 */
export type PlaneCrossing = { x: number; y: number; t: number; vx: number; vy: number; vz: number; reached: boolean };

const scratch = new ProjectileBody({ radius: 0.1, mass: 1 });

export function predictToPlaneZ(env: ProjectileEnv, x: number, y: number, z: number, vx: number, vy: number, vz: number, wx: number, wy: number, wz: number, planeZ: number, out: PlaneCrossing, dt = 1 / 120, maxT = 2.5): PlaneCrossing {
  const b = scratch;
  b.place(x, y, z); b.launch(vx, vy, vz, wx, wy, wz);
  let t = 0;
  out.reached = false;
  const maxSteps = Math.ceil(maxT / dt);
  for (let i = 0; i < maxSteps; i++) {
    integrate(b, dt, env);
    t += dt;
    if (b.z >= planeZ && b.pz < planeZ) {
      const f = (planeZ - b.pz) / (b.z - b.pz || 1);
      out.x = b.px + (b.x - b.px) * f; out.y = b.py + (b.y - b.py) * f; out.t = t - dt + dt * f;
      out.vx = b.vx; out.vy = b.vy; out.vz = b.vz; out.reached = true;
      return out;
    }
    if (b.y < -1 || (b.vz <= 0 && b.z < z)) break;
  }
  out.x = b.x; out.y = b.y; out.t = t; out.vx = b.vx; out.vy = b.vy; out.vz = b.vz;
  return out;
}

/** Sample a path into `out` (x,y,z triples), at most `maxPoints` points, `stride` integrator steps apart. Returns the point count. */
export function samplePath(env: ProjectileEnv, x: number, y: number, z: number, vx: number, vy: number, vz: number, wx: number, wy: number, wz: number, out: Float32Array, maxPoints: number, stride = 4, dt = 1 / 120, stopY = 0): number {
  const b = scratch;
  b.place(x, y, z); b.launch(vx, vy, vz, wx, wy, wz);
  let n = 0;
  out[n * 3] = b.x; out[n * 3 + 1] = b.y; out[n * 3 + 2] = b.z; n++;
  for (let i = 1; i < maxPoints * stride && n < maxPoints; i++) {
    integrate(b, dt, env);
    if (i % stride === 0) { out[n * 3] = b.x; out[n * 3 + 1] = b.y; out[n * 3 + 2] = b.z; n++; }
    if (b.y < stopY && b.vy < 0) break;
  }
  return n;
}
