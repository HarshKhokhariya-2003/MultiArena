import { PHYS } from './RacingCarsConfig';
import type { CarUnit } from './RacingCarsTypes';
import { wallOffset } from './track/TrackDefinition';
import type { NearestResult, TrackGeometry } from './track/TrackGeometry';

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/** Eight probe points on the hull outline: four corners and four edge midpoints. Not a circle: the car is an oriented rectangle. */
const PX = new Float64Array(8);
const PY = new Float64Array(8);
function hullPoints(c: CarUnit): void {
  const hl = c.spec.length / 2;
  const hw = c.spec.width / 2;
  const cos = Math.cos(c.heading);
  const sin = Math.sin(c.heading);
  const loc: ReadonlyArray<readonly [number, number]> = [[hl, hw], [hl, -hw], [-hl, -hw], [-hl, hw], [hl, 0], [-hl, 0], [0, hw], [0, -hw]];
  for (let i = 0; i < 8; i++) {
    PX[i] = c.x + loc[i][0] * cos - loc[i][1] * sin;
    PY[i] = c.y + loc[i][0] * sin + loc[i][1] * cos;
  }
}

const tmp: NearestResult = { index: 0, lateral: 0, s: 0, distance: 0 };

/** Push the car back inside the barriers and bounce it. Returns the strongest impact speed (0 when there was no contact). */
export function resolveWalls(c: CarUnit, track: TrackGeometry, dt: number): number {
  let impact = 0;
  let touched = false;
  for (let pass = 0; pass < 3; pass++) {
    hullPoints(c);
    let deepest = 0;
    let bi = -1;
    let bIndex = 0;
    let bLat = 0;
    for (let i = 0; i < 8; i++) {
      track.nearest(PX[i], PY[i], c.near.index, tmp);
      const pen = Math.abs(tmp.lateral) - wallOffset(track.hw[tmp.index]);
      if (pen > deepest) { deepest = pen; bi = i; bIndex = tmp.index; bLat = tmp.lateral; }
    }
    if (bi < 0) break;
    touched = true;
    const sideSign = bLat >= 0 ? 1 : -1;
    const nx = -track.ty[bIndex] * -sideSign; // inward normal = -sign * N
    const ny = track.tx[bIndex] * -sideSign;
    c.x += nx * (deepest + 0.05);
    c.y += ny * (deepest + 0.05);
    const rx = PX[bi] - c.x;
    const ry = PY[bi] - c.y;
    const vcx = c.vx - c.omega * ry;
    const vcy = c.vy + c.omega * rx;
    const vn = vcx * nx + vcy * ny;
    if (vn < 0) {
      const cross = rx * ny - ry * nx;
      const denom = 1 + (cross * cross) / c.spec.k2;
      const j = Math.min(-(1 + PHYS.hit.wallRestitution) * vn / denom, PHYS.hit.wallMaxDelta);
      c.vx += j * nx;
      c.vy += j * ny;
      c.omega = clamp(c.omega + (rx * ny - ry * nx) * j / c.spec.k2, -PHYS.maxYaw, PHYS.maxYaw);
      impact = Math.max(impact, -vn);
    }
  }
  if (touched) {
    const k = Math.exp(-PHYS.hit.wallScrape * 3 * dt * 60 / 60);
    c.vx *= k; c.vy *= k;
    c.contactT = 1;
  }
  return impact;
}

/** Oriented-rectangle overlap (separating axis test). On overlap, fills the contact normal (from a toward b), depth and point. */
export type Overlap = { nx: number; ny: number; depth: number; px: number; py: number };

export function carsOverlap(a: CarUnit, b: CarUnit, out: Overlap): boolean {
  const ca = Math.cos(a.heading); const sa = Math.sin(a.heading);
  const cb = Math.cos(b.heading); const sb = Math.sin(b.heading);
  const ahl = a.spec.length / 2; const ahw = a.spec.width / 2;
  const bhl = b.spec.length / 2; const bhw = b.spec.width / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx * dx + dy * dy > (ahl + bhl + ahw + bhw) ** 2) return false;
  let minDepth = Infinity;
  let mnx = 0; let mny = 0;
  const axes: ReadonlyArray<readonly [number, number]> = [[ca, sa], [-sa, ca], [cb, sb], [-sb, cb]];
  for (const [ax, ay] of axes) {
    const ra = ahl * Math.abs(ax * ca + ay * sa) + ahw * Math.abs(ax * -sa + ay * ca);
    const rb = bhl * Math.abs(ax * cb + ay * sb) + bhw * Math.abs(ax * -sb + ay * cb);
    const dist = dx * ax + dy * ay;
    const depth = ra + rb - Math.abs(dist);
    if (depth <= 0) return false;
    if (depth < minDepth) { minDepth = depth; const s = dist >= 0 ? 1 : -1; mnx = ax * s; mny = ay * s; }
  }
  out.nx = mnx; out.ny = mny; out.depth = minDepth;
  // Contact point: the middle of the overlap along the normal, between the two hull surfaces.
  const ea = ahl * Math.abs(mnx * ca + mny * sa) + ahw * Math.abs(mnx * -sa + mny * ca);
  out.px = a.x + mnx * (ea - minDepth / 2);
  out.py = a.y + mny * (ea - minDepth / 2);
  return true;
}

/** Equal and opposite impulses with a capped speed change, plus position correction. Returns the closing speed (0 when separating). */
export function resolveCars(a: CarUnit, b: CarUnit, o: Overlap): number {
  const ma = a.spec.mass; const mb = b.spec.mass;
  const total = ma + mb;
  const corr = Math.max(o.depth - 0.3, 0) * 0.85;
  a.x -= o.nx * corr * (mb / total); a.y -= o.ny * corr * (mb / total);
  b.x += o.nx * corr * (ma / total); b.y += o.ny * corr * (ma / total);
  const rax = o.px - a.x; const ray = o.py - a.y;
  const rbx = o.px - b.x; const rby = o.py - b.y;
  const vax = a.vx - a.omega * ray; const vay = a.vy + a.omega * rax;
  const vbx = b.vx - b.omega * rby; const vby = b.vy + b.omega * rbx;
  const vn = (vbx - vax) * o.nx + (vby - vay) * o.ny;
  if (vn >= 0) return 0;
  const cra = rax * o.ny - ray * o.nx;
  const crb = rbx * o.ny - rby * o.nx;
  const denom = 1 / ma + 1 / mb + (cra * cra) / (ma * a.spec.k2) + (crb * crb) / (mb * b.spec.k2);
  let j = -(1 + PHYS.hit.restitution) * vn / denom;
  j = Math.min(j, PHYS.hit.maxDelta * Math.min(ma, mb));
  a.vx -= (j / ma) * o.nx; a.vy -= (j / ma) * o.ny;
  b.vx += (j / mb) * o.nx; b.vy += (j / mb) * o.ny;
  a.omega = clamp(a.omega - (cra * j) / (ma * a.spec.k2), -PHYS.maxYaw, PHYS.maxYaw);
  b.omega = clamp(b.omega + (crb * j) / (mb * b.spec.k2), -PHYS.maxYaw, PHYS.maxYaw);
  return -vn;
}
