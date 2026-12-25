/** Plain 2D vector. Functions take an optional `out` so hot paths can reuse objects and avoid allocation. */
export type Vec2 = { x: number; y: number };

const EPS = 1e-9;

export const vec = (x = 0, y = 0): Vec2 => ({ x, y });
export const set = (out: Vec2, x: number, y: number): Vec2 => { out.x = x; out.y = y; return out; };
export const copy = (out: Vec2, a: Vec2): Vec2 => set(out, a.x, a.y);
export const add = (a: Vec2, b: Vec2, out: Vec2 = vec()): Vec2 => set(out, a.x + b.x, a.y + b.y);
export const sub = (a: Vec2, b: Vec2, out: Vec2 = vec()): Vec2 => set(out, a.x - b.x, a.y - b.y);
export const scale = (a: Vec2, s: number, out: Vec2 = vec()): Vec2 => set(out, a.x * s, a.y * s);
export const dot = (a: Vec2, b: Vec2): number => a.x * b.x + a.y * b.y;
export const cross = (a: Vec2, b: Vec2): number => a.x * b.y - a.y * b.x;
export const magSq = (a: Vec2): number => a.x * a.x + a.y * a.y;
export const mag = (a: Vec2): number => Math.sqrt(magSq(a));
export const distSq = (a: Vec2, b: Vec2): number => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);
export const dist = (a: Vec2, b: Vec2): number => Math.sqrt(distSq(a, b));
export const perp = (a: Vec2, out: Vec2 = vec()): Vec2 => set(out, -a.y, a.x);

/** Unit vector. A zero-length (or non-finite) input yields the zero vector instead of NaN. */
export function normalize(a: Vec2, out: Vec2 = vec()): Vec2 {
  const m = mag(a);
  if (!(m > EPS) || !Number.isFinite(m)) return set(out, 0, 0);
  return set(out, a.x / m, a.y / m);
}

/** Unit direction from `from` toward `to` (zero if they coincide). */
export const direction = (from: Vec2, to: Vec2, out: Vec2 = vec()): Vec2 => normalize(sub(to, from, out), out);

export function rotate(a: Vec2, radians: number, out: Vec2 = vec()): Vec2 {
  const c = Math.cos(radians);
  const s = Math.sin(radians);
  return set(out, a.x * c - a.y * s, a.x * s + a.y * c);
}

export const lerpNumber = (a: number, b: number, t: number): number => a + (b - a) * t;
export const lerp = (a: Vec2, b: Vec2, t: number, out: Vec2 = vec()): Vec2 => set(out, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);

/** Limit the length of a vector without changing its direction. */
export function clampMag(a: Vec2, max: number, out: Vec2 = vec()): Vec2 {
  const m = mag(a);
  if (m <= max || !(m > EPS)) return set(out, a.x, a.y);
  const k = max / m;
  return set(out, a.x * k, a.y * k);
}

/** Reflect `v` about the surface with unit normal `n` (restitution 1). */
export function reflect(v: Vec2, n: Vec2, out: Vec2 = vec()): Vec2 {
  const d = 2 * dot(v, n);
  return set(out, v.x - d * n.x, v.y - d * n.y);
}

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const degToRad = (d: number): number => (d * Math.PI) / 180;
export const radToDeg = (r: number): number => (r * 180) / Math.PI;
export const angleOf = (a: Vec2): number => Math.atan2(a.y, a.x);
export const isFiniteVec = (a: Vec2): boolean => Number.isFinite(a.x) && Number.isFinite(a.y);
