import type { ProjectileEnv } from './GravityModel';
import type { ProjectileBody } from './ProjectileBody';
import { computeAcceleration } from './ProjectileIntegrator';
import { spinRotation } from './SpinModel';

/** Result of sweeping a sphere along a segment: fraction `t` (0..1) of the motion and the surface normal at contact. */
export type Hit = { t: number; nx: number; ny: number; nz: number };

export type Surface = { restitution: number; friction: number };

/**
 * Anything a ball can touch. `sweep` finds the first contact of a sphere of radius `r` moving from p0 to p1 (this step) and
 * must not report surfaces the ball is leaving. Solid colliders bounce the ball; triggers (goal line, hoop plane) only report.
 */
export interface Collider {
  readonly id: string;
  readonly kind: 'solid' | 'trigger';
  readonly surface: Surface;
  /** Triggers fire once while armed; the owner re-arms them for the next attempt. */
  armed: boolean;
  /** Treat low-speed contact as resting (ground only). */
  resting?: boolean;
  sweep(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number, out: Hit): boolean;
  /** Velocity of the surface at the contact (for moving parts such as a goalkeeper or a moving hoop). */
  velocityAt?(x: number, y: number, z: number, out: { x: number; y: number; z: number }): void;
}

// ---- sweep primitives -------------------------------------------------------------------------------------------------

function raySphere(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, cx: number, cy: number, cz: number, R: number, out: Hit): boolean {
  const mx = ox - cx; const my = oy - cy; const mz = oz - cz;
  const c = mx * mx + my * my + mz * mz - R * R;
  const a = dx * dx + dy * dy + dz * dz;
  const b = mx * dx + my * dy + mz * dz;
  if (c <= 0) {
    // Already overlapping: only a contact if we are not moving away.
    if (b >= 0) return false;
    const l = Math.sqrt(mx * mx + my * my + mz * mz) || 1;
    out.t = 0; out.nx = mx / l; out.ny = my / l; out.nz = mz / l;
    return true;
  }
  if (a < 1e-14 || b >= 0) return false;
  const disc = b * b - a * c;
  if (disc < 0) return false;
  const t = (-b - Math.sqrt(disc)) / a;
  if (t < 0 || t > 1) return false;
  const qx = ox + dx * t - cx; const qy = oy + dy * t - cy; const qz = oz + dz * t - cz;
  const l = Math.sqrt(qx * qx + qy * qy + qz * qz) || 1;
  out.t = t; out.nx = qx / l; out.ny = qy / l; out.nz = qz / l;
  return true;
}

const tmpHit: Hit = { t: 0, nx: 0, ny: 0, nz: 0 };

/** Sphere (radius r) moving p0 -> p1 against a capsule: segment A-B with radius R. Equivalent to a ray against radius R + r. */
export function sweepCapsule(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, R: number, out: Hit): boolean {
  const dx = x1 - x0; const dy = y1 - y0; const dz = z1 - z0;
  const ux0 = bx - ax; const uy0 = by - ay; const uz0 = bz - az;
  const L = Math.hypot(ux0, uy0, uz0);
  const RR = R + r;
  let found = false;
  let best = Infinity;
  const consider = (h: Hit): void => { if (h.t < best) { best = h.t; out.t = h.t; out.nx = h.nx; out.ny = h.ny; out.nz = h.nz; found = true; } };
  if (L < 1e-9) return raySphere(x0, y0, z0, dx, dy, dz, ax, ay, az, RR, out);
  const ux = ux0 / L; const uy = uy0 / L; const uz = uz0 / L;
  // Infinite cylinder around the axis, clipped to the segment.
  const mx = x0 - ax; const my = y0 - ay; const mz = z0 - az;
  const md = mx * ux + my * uy + mz * uz;
  const dd = dx * ux + dy * uy + dz * uz;
  const pmx = mx - md * ux; const pmy = my - md * uy; const pmz = mz - md * uz;
  const pdx = dx - dd * ux; const pdy = dy - dd * uy; const pdz = dz - dd * uz;
  const a = pdx * pdx + pdy * pdy + pdz * pdz;
  const b = pmx * pdx + pmy * pdy + pmz * pdz;
  const c = pmx * pmx + pmy * pmy + pmz * pmz - RR * RR;
  if (a > 1e-14) {
    if (c <= 0) {
      // Starting inside the infinite cylinder: contact only if within the segment span and moving inward.
      if (md >= 0 && md <= L && b < 0) {
        const l = Math.sqrt(pmx * pmx + pmy * pmy + pmz * pmz) || 1;
        tmpHit.t = 0; tmpHit.nx = pmx / l; tmpHit.ny = pmy / l; tmpHit.nz = pmz / l;
        consider(tmpHit);
      }
    } else if (b < 0) {
      const disc = b * b - a * c;
      if (disc >= 0) {
        const t = (-b - Math.sqrt(disc)) / a;
        if (t >= 0 && t <= 1) {
          const s = md + dd * t;
          if (s >= 0 && s <= L) {
            const qx = pmx + pdx * t; const qy = pmy + pdy * t; const qz = pmz + pdz * t;
            const l = Math.sqrt(qx * qx + qy * qy + qz * qz) || 1;
            tmpHit.t = t; tmpHit.nx = qx / l; tmpHit.ny = qy / l; tmpHit.nz = qz / l;
            consider(tmpHit);
          }
        }
      }
    }
  }
  if (raySphere(x0, y0, z0, dx, dy, dz, ax, ay, az, RR, tmpHit)) consider(tmpHit);
  if (raySphere(x0, y0, z0, dx, dy, dz, bx, by, bz, RR, tmpHit)) consider(tmpHit);
  return found;
}

export class CapsuleCollider implements Collider {
  armed = true;
  constructor(public id: string, public ax: number, public ay: number, public az: number, public bx: number, public by: number, public bz: number, public radius: number, public surface: Surface, public readonly kind: 'solid' | 'trigger' = 'solid') {}
  /** Optional surface velocity (m/s), for parts that move. */
  vx = 0; vy = 0; vz = 0;
  set(ax: number, ay: number, az: number, bx: number, by: number, bz: number): void { this.ax = ax; this.ay = ay; this.az = az; this.bx = bx; this.by = by; this.bz = bz; }
  sweep(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number, out: Hit): boolean {
    return sweepCapsule(x0, y0, z0, x1, y1, z1, r, this.ax, this.ay, this.az, this.bx, this.by, this.bz, this.radius, out);
  }
  velocityAt(_x: number, _y: number, _z: number, out: { x: number; y: number; z: number }): void { out.x = this.vx; out.y = this.vy; out.z = this.vz; }
}

export type Bounds = (x: number, y: number, z: number) => boolean;

/** Infinite or bounded plane with the ball kept on the side the normal points to. */
export class PlaneCollider implements Collider {
  armed = true;
  resting = false;
  constructor(public id: string, public nx: number, public ny: number, public nz: number, public offset: number, public surface: Surface, public kind: 'solid' | 'trigger' = 'solid', public bounds?: Bounds) {}
  sweep(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number, out: Hit): boolean {
    const d0 = this.nx * x0 + this.ny * y0 + this.nz * z0 - this.offset - r;
    const d1 = this.nx * x1 + this.ny * y1 + this.nz * z1 - this.offset - r;
    if (!(d0 >= -1e-4 && d1 < 0)) return false;
    const t = d0 <= 0 ? 0 : d0 / (d0 - d1);
    if (this.bounds) {
      const cx = x0 + (x1 - x0) * t; const cy = y0 + (y1 - y0) * t; const cz = z0 + (z1 - z0) * t;
      if (!this.bounds(cx, cy, cz)) return false;
    }
    out.t = t; out.nx = this.nx; out.ny = this.ny; out.nz = this.nz;
    return true;
  }
}

/** A closed ring of capsules (a basketball rim). Reports the earliest hit among its segments. */
export class RingCollider implements Collider {
  armed = true;
  private readonly segs: CapsuleCollider[] = [];
  constructor(public id: string, public surface: Surface, private readonly count = 20) {
    for (let i = 0; i < count; i++) this.segs.push(new CapsuleCollider(`${id}-${i}`, 0, 0, 0, 0, 0, 0, 0.01, surface));
  }
  readonly kind = 'solid' as const;
  /** Rebuild the ring around a centre (the rim lies in a horizontal plane). */
  set(cx: number, cy: number, cz: number, ringRadius: number, tube: number): void {
    const n = this.count;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2; const a1 = ((i + 1) / n) * Math.PI * 2;
      const s = this.segs[i];
      s.set(cx + Math.cos(a0) * ringRadius, cy, cz + Math.sin(a0) * ringRadius, cx + Math.cos(a1) * ringRadius, cy, cz + Math.sin(a1) * ringRadius);
      s.radius = tube;
    }
  }
  moveBy(dx: number, dy: number, dz: number): void { for (const s of this.segs) s.set(s.ax + dx, s.ay + dy, s.az + dz, s.bx + dx, s.by + dy, s.bz + dz); }
  private cur: CapsuleCollider | null = null;
  vx = 0; vy = 0; vz = 0;
  sweep(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number, out: Hit): boolean {
    let best = Infinity; let any = false;
    const h: Hit = { t: 0, nx: 0, ny: 0, nz: 0 };
    for (const s of this.segs) {
      if (s.sweep(x0, y0, z0, x1, y1, z1, r, h) && h.t < best) { best = h.t; out.t = h.t; out.nx = h.nx; out.ny = h.ny; out.nz = h.nz; any = true; this.cur = s; }
    }
    return any;
  }
  velocityAt(_x: number, _y: number, _z: number, out: { x: number; y: number; z: number }): void { out.x = this.vx; out.y = this.vy; out.z = this.vz; }
}

// ---- response ---------------------------------------------------------------------------------------------------------

/** Moment of inertia factor: I = k m r². Solid ball 0.4, hollow ball about 0.67. */
export function bounce(b: ProjectileBody, nx: number, ny: number, nz: number, restitution: number, friction: number, inertiaK: number, sv?: { x: number; y: number; z: number }): number {
  // Work in the surface frame so moving surfaces transfer momentum correctly.
  const svx = sv ? sv.x : 0; const svy = sv ? sv.y : 0; const svz = sv ? sv.z : 0;
  const rvx = b.vx - svx; const rvy = b.vy - svy; const rvz = b.vz - svz;
  const vn = rvx * nx + rvy * ny + rvz * nz;
  if (vn >= 0) return 0;
  const tvx = rvx - vn * nx; const tvy = rvy - vn * ny; const tvz = rvz - vn * nz;
  const tl = Math.hypot(tvx, tvy, tvz);
  const j = (1 + restitution) * -vn;
  let dvtx = 0; let dvty = 0; let dvtz = 0;
  if (tl > 1e-9) {
    const cut = Math.min(friction * j, tl);
    dvtx = -(tvx / tl) * cut; dvty = -(tvy / tl) * cut; dvtz = -(tvz / tl) * cut;
  }
  b.vx = svx + rvx + j * nx + dvtx; b.vy = svy + rvy + j * ny + dvty; b.vz = svz + rvz + j * nz + dvtz;
  // Friction at the contact spins the ball: dw = -(n x dvt) / (k r)
  const k = 1 / (inertiaK * b.radius);
  b.wx -= (ny * dvtz - nz * dvty) * k; b.wy -= (nz * dvtx - nx * dvtz) * k; b.wz -= (nx * dvty - ny * dvtx) * k;
  return -vn;
}

export type ContactEvent = { id: string; impact: number; nx: number; ny: number; nz: number; kind: 'solid' | 'trigger'; t: number; x: number; y: number; z: number };

export type StepOptions = { inertiaK: number; restThreshold?: number; maxIterations?: number };

const hit: Hit = { t: 0, nx: 0, ny: 0, nz: 0 };
const sv = { x: 0, y: 0, z: 0 };
const EPS = 1e-4;

/**
 * Advance one body by `dt`, resolving every contact in chronological order inside the step: the earliest contact along the
 * motion wins, the ball is moved to that moment, responds, and the remaining time continues from there. Because the whole
 * path is swept, a fast ball cannot tunnel through a thin post and a goal-line crossing is ordered correctly against a post
 * hit that happens just before or after it. Contacts are appended to `events` (the caller clears it).
 */
export function stepWithCollisions(b: ProjectileBody, dt: number, env: ProjectileEnv, colliders: readonly Collider[], events: ContactEvent[], opt: StepOptions): void {
  b.px = b.x; b.py = b.y; b.pz = b.z;
  let remaining = dt;
  const maxIter = opt.maxIterations ?? 6;
  const rest = opt.restThreshold ?? 0.8;
  let wasGround = false;
  for (let iter = 0; iter < maxIter && remaining > 1e-9; iter++) {
    computeAcceleration(b, env);
    const x1 = b.x + b.vx * remaining + 0.5 * b.ax * remaining * remaining;
    const y1 = b.y + b.vy * remaining + 0.5 * b.ay * remaining * remaining;
    const z1 = b.z + b.vz * remaining + 0.5 * b.az * remaining * remaining;
    let bestT = Infinity; let best: Collider | null = null; let bnx = 0; let bny = 0; let bnz = 0;
    for (const c of colliders) {
      if (!c.armed) continue;
      if (c.sweep(b.x, b.y, b.z, x1, y1, z1, b.radius, hit) && hit.t < bestT) { bestT = hit.t; best = c; bnx = hit.nx; bny = hit.ny; bnz = hit.nz; }
    }
    const adv = best ? Math.max(0, bestT) * remaining : remaining;
    // Move to the contact (or the end of the step).
    b.x += b.vx * adv + 0.5 * b.ax * adv * adv; b.y += b.vy * adv + 0.5 * b.ay * adv * adv; b.z += b.vz * adv + 0.5 * b.az * adv * adv;
    b.vx += b.ax * adv; b.vy += b.ay * adv; b.vz += b.az * adv;
    const k = Math.exp(-env.spinDecay * adv);
    b.wx *= k; b.wy *= k; b.wz *= k;
    spinRotation(b, adv);
    remaining -= adv;
    if (!best) break;
    const tFrac = 1 - remaining / dt;
    if (best.kind === 'trigger') {
      events.push({ id: best.id, impact: 0, nx: bnx, ny: bny, nz: bnz, kind: 'trigger', t: tFrac, x: b.x, y: b.y, z: b.z });
      best.armed = false;
      continue;
    }
    sv.x = 0; sv.y = 0; sv.z = 0;
    best.velocityAt?.(b.x, b.y, b.z, sv);
    const vnBefore = (b.vx - sv.x) * bnx + (b.vy - sv.y) * bny + (b.vz - sv.z) * bnz;
    if (best.resting && Math.abs(vnBefore) < rest) {
      // Resting contact: stay on the surface and roll.
      b.vx -= vnBefore * bnx; b.vy -= vnBefore * bny; b.vz -= vnBefore * bnz;
      b.y = Math.max(b.y, b.radius);
      wasGround = true;
      // Rolling spin follows the ground speed.
      b.wx = b.vz / b.radius; b.wz = -b.vx / b.radius;
      const f = Math.exp(-env.rollFriction * remaining);
      b.vx *= f; b.vz *= f;
      b.x += b.vx * remaining; b.z += b.vz * remaining; remaining = 0;
      break;
    }
    const impact = bounce(b, bnx, bny, bnz, Math.min(best.surface.restitution, 1), best.surface.friction, opt.inertiaK, sv);
    // Push out so the next sweep does not start inside the surface.
    b.x += bnx * EPS; b.y += bny * EPS; b.z += bnz * EPS;
    if (impact > 0) events.push({ id: best.id, impact, nx: bnx, ny: bny, nz: bnz, kind: 'solid', t: tFrac, x: b.x, y: b.y, z: b.z });
  }
  b.onGround = wasGround;
  if (remaining > 1e-9) {
    // Iteration cap reached: finish the step without further contacts rather than losing time.
    b.x += b.vx * remaining; b.y += b.vy * remaining; b.z += b.vz * remaining;
  }
}
