import { RUNOFF, SURFACE_ORDER, type SurfaceKind, type TrackDefinition } from './TrackDefinition';

export const SAMPLE_SPACING = 6;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export type NearestResult = { index: number; lateral: number; s: number; distance: number };

/** The dense, uniformly spaced description of a track that physics, AI, rendering and validation all share. */
export class TrackGeometry {
  readonly n: number;
  readonly ds: number;
  readonly length: number;
  readonly xs: Float32Array;
  readonly ys: Float32Array;
  readonly tx: Float32Array;
  readonly ty: Float32Array;
  /** Road half-width at each sample. */
  readonly hw: Float32Array;
  /** Signed curvature (1/units); positive turns toward the +normal side. */
  readonly curv: Float32Array;
  /** Index into SURFACE_ORDER. */
  readonly surf: Uint8Array;
  /** Racing-line lateral offset from the centre line. */
  readonly lineOff: Float32Array;
  readonly bounds: { minX: number; minY: number; maxX: number; maxY: number };
  /** Sample index of each checkpoint; entry 0 is the start/finish line (index 0). */
  readonly checkpoints: Int32Array;

  constructor(readonly def: TrackDefinition) {
    const pts = buildCentreline(def);
    this.length = pts.length;
    this.n = Math.max(8, Math.round(this.length / SAMPLE_SPACING));
    this.ds = this.length / this.n;
    const { xs, ys, hw } = resample(pts, this.n, this.length);
    this.xs = xs; this.ys = ys; this.hw = hw;
    this.tx = new Float32Array(this.n); this.ty = new Float32Array(this.n); this.curv = new Float32Array(this.n);
    for (let i = 0; i < this.n; i++) {
      const a = (i + this.n - 1) % this.n;
      const b = (i + 1) % this.n;
      const dx = xs[b] - xs[a];
      const dy = ys[b] - ys[a];
      const m = Math.hypot(dx, dy) || 1;
      this.tx[i] = dx / m; this.ty[i] = dy / m;
    }
    for (let i = 0; i < this.n; i++) {
      const a = (i + this.n - 1) % this.n;
      const b = (i + 1) % this.n;
      this.curv[i] = wrap(Math.atan2(this.ty[b], this.tx[b]) - Math.atan2(this.ty[a], this.tx[a])) / (2 * this.ds);
    }
    smooth(this.curv, 3);
    this.surf = new Uint8Array(this.n);
    for (const z of def.surfaces) {
      const k = SURFACE_ORDER.indexOf(z.kind);
      const lo = Math.round(z.from * this.n);
      const hi = Math.round(z.to * this.n);
      for (let i = lo; i < hi; i++) this.surf[i % this.n] = k;
    }
    this.lineOff = new Float32Array(this.n);
    this.computeRacingLine();
    let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity;
    const pad = RUNOFF + 20;
    for (let i = 0; i < this.n; i++) {
      const r = this.hw[i] + pad;
      minX = Math.min(minX, xs[i] - r); maxX = Math.max(maxX, xs[i] + r);
      minY = Math.min(minY, ys[i] - r); maxY = Math.max(maxY, ys[i] + r);
    }
    this.bounds = { minX, minY, maxX, maxY };
    const cps = Math.max(3, def.checkpoints);
    this.checkpoints = new Int32Array(cps);
    for (let k = 0; k < cps; k++) this.checkpoints[k] = Math.floor((k * this.n) / cps);
  }

  /** Outside-in-out racing line: wide before a corner, near the inside at the apex, wide again on exit. */
  private computeRacingLine(): void {
    const w1 = Math.round(60 / this.ds);
    const w2 = Math.round(210 / this.ds);
    const a = new Float32Array(this.curv);
    const b = new Float32Array(this.curv);
    smooth(a, w1);
    smooth(b, w2);
    const kRef = 1 / 95;
    for (let i = 0; i < this.n; i++) {
      const raw = this.hw[i] * (1.15 * (a[i] / kRef) - 0.75 * (b[i] / kRef));
      const lim = this.hw[i] * 0.58;
      this.lineOff[i] = Math.max(-lim, Math.min(lim, raw));
    }
    smooth(this.lineOff, 4);
  }

  surfaceKindAt(index: number): SurfaceKind { return SURFACE_ORDER[this.surf[((index % this.n) + this.n) % this.n]]; }

  /** Point at centre-line index `i` offset sideways by `lateral` (positive = +normal side). */
  pointAt(i: number, lateral: number, out: { x: number; y: number }): void {
    const k = ((i % this.n) + this.n) % this.n;
    out.x = this.xs[k] - this.ty[k] * lateral;
    out.y = this.ys[k] + this.tx[k] * lateral;
  }
  /** Normal vector of sample i (the +lateral direction). */
  nx(i: number): number { return -this.ty[((i % this.n) + this.n) % this.n]; }
  ny(i: number): number { return this.tx[((i % this.n) + this.n) % this.n]; }
  headingAt(i: number): number { const k = ((i % this.n) + this.n) % this.n; return Math.atan2(this.ty[k], this.tx[k]); }

  /**
   * Closest centre-line position to (x, y), found by looking only near `hint` (a car moves a few samples per step),
   * then refined on the line segment. Falls back to a full scan if nothing nearby is close, so a teleport is still handled.
   */
  nearest(x: number, y: number, hint: number, out: NearestResult, window = 26): NearestResult {
    let best = -1;
    let bd = Infinity;
    const scan = (from: number, count: number): void => {
      for (let k = 0; k < count; k++) {
        const i = (((from + k) % this.n) + this.n) % this.n;
        const dx = x - this.xs[i];
        const dy = y - this.ys[i];
        const d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = i; }
      }
    };
    scan(hint - window, window * 2 + 1);
    const lim = (this.hw[best >= 0 ? best : 0] + RUNOFF + 40);
    if (best < 0 || bd > lim * lim) { bd = Infinity; scan(0, this.n); }
    // Refine on the better adjacent segment.
    const i = best;
    const j = (i + 1) % this.n;
    const h = (i + this.n - 1) % this.n;
    let bi = i; let bt = 0;
    let bdist = Math.sqrt(bd);
    for (const [a, b] of [[i, j], [h, i]] as const) {
      const sx = this.xs[b] - this.xs[a];
      const sy = this.ys[b] - this.ys[a];
      const l2 = sx * sx + sy * sy || 1;
      const t = Math.max(0, Math.min(1, ((x - this.xs[a]) * sx + (y - this.ys[a]) * sy) / l2));
      const px = this.xs[a] + sx * t;
      const py = this.ys[a] + sy * t;
      const d = Math.hypot(x - px, y - py);
      if (d < bdist - 1e-9) { bdist = d; bi = a; bt = t; }
    }
    const k = bi;
    const k2 = (bi + 1) % this.n;
    const cx = this.xs[k] + (this.xs[k2] - this.xs[k]) * bt;
    const cy = this.ys[k] + (this.ys[k2] - this.ys[k]) * bt;
    const tx = this.tx[k] + (this.tx[k2] - this.tx[k]) * bt;
    const ty = this.ty[k] + (this.ty[k2] - this.ty[k]) * bt;
    const m = Math.hypot(tx, ty) || 1;
    out.lateral = ((x - cx) * (-ty / m)) + ((y - cy) * (tx / m));
    out.index = bt >= 0.5 ? k2 : k;
    out.s = (k + bt) * this.ds;
    out.distance = bdist;
    return out;
  }
}

/** Smooth (circular moving average) in place, `radius` samples each side. */
export function smooth(arr: Float32Array, radius: number): void {
  const n = arr.length;
  const r = Math.max(1, Math.round(radius));
  const copy = new Float32Array(arr);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let k = -r; k <= r; k++) sum += copy[(i + k + n * 4) % n];
    arr[i] = sum / (2 * r + 1);
  }
}

type Poly = { x: number[]; y: number[]; hw: number[]; length: number; startS: number };

/** Corner-rounded closed polyline from the definition's vertices, with the start placed at the middle of the first edge. */
function buildCentreline(def: TrackDefinition): Poly {
  const v = def.vertices;
  const m = v.length;
  const pts: { x: number; y: number; hw: number }[] = [];
  const clampT: number[] = [];
  for (let i = 0; i < m; i++) {
    const p = v[(i + m - 1) % m]; const c = v[i]; const q = v[(i + 1) % m];
    const ax = p[0] - c[0]; const ay = p[1] - c[1]; const bx = q[0] - c[0]; const by = q[1] - c[1];
    const la = Math.hypot(ax, ay); const lb = Math.hypot(bx, by);
    const cosPhi = Math.max(-1, Math.min(1, (ax * bx + ay * by) / (la * lb)));
    const phi = Math.acos(cosPhi);
    const t = phi > 0.01 && phi < Math.PI - 0.01 ? c[2] / Math.tan(phi / 2) : 0;
    clampT.push(Math.min(t, 0.49 * la, 0.49 * lb));
  }
  const hwOf = (i: number): number => v[i][3] ?? def.halfWidth;
  for (let i = 0; i < m; i++) {
    const p = v[(i + m - 1) % m]; const c = v[i]; const q = v[(i + 1) % m];
    const ax = p[0] - c[0]; const ay = p[1] - c[1]; const bx = q[0] - c[0]; const by = q[1] - c[1];
    const la = Math.hypot(ax, ay); const lb = Math.hypot(bx, by);
    const uax = ax / la; const uay = ay / la; const ubx = bx / lb; const uby = by / lb;
    const t = clampT[i];
    const phi = Math.acos(Math.max(-1, Math.min(1, uax * ubx + uay * uby)));
    const r = t > 0 ? t * Math.tan(phi / 2) : 0;
    const p1 = { x: c[0] + uax * t, y: c[1] + uay * t };
    const p2 = { x: c[0] + ubx * t, y: c[1] + uby * t };
    if (r < 1) { pts.push({ x: c[0], y: c[1], hw: hwOf(i) }); continue; }
    const bisx = uax + ubx; const bisy = uay + uby;
    const bl = Math.hypot(bisx, bisy) || 1;
    const dist = r / Math.sin(phi / 2);
    const cx = c[0] + (bisx / bl) * dist; const cy = c[1] + (bisy / bl) * dist;
    const a0 = Math.atan2(p1.y - cy, p1.x - cx);
    const sweep = wrap(Math.atan2(p2.y - cy, p2.x - cx) - a0);
    const steps = Math.max(2, Math.ceil((Math.abs(sweep) * r) / 4));
    for (let k = 0; k <= steps; k++) {
      const a = a0 + (sweep * k) / steps;
      pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, hw: hwOf(i) });
    }
  }
  // Cumulative length.
  const cum: number[] = [0];
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1]; const b = pts[i % pts.length];
    cum.push(cum[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const length = cum[pts.length];
  // Start: the middle of the first straight, i.e. between the end of vertex 0's arc and the start of vertex 1's arc.
  const first = pts.findIndex((_, i) => i > 0 && Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y) > 12);
  const a = pts[first - 1]; const b = pts[first];
  const startS = cum[first - 1] + Math.hypot(b.x - a.x, b.y - a.y) / 2;
  return { x: pts.map(p => p.x), y: pts.map(p => p.y), hw: pts.map(p => p.hw), length, startS };
}

function resample(poly: Poly, n: number, length: number): { xs: Float32Array; ys: Float32Array; hw: Float32Array } {
  const m = poly.x.length;
  const cum = new Float64Array(m + 1);
  for (let i = 1; i <= m; i++) cum[i] = cum[i - 1] + Math.hypot(poly.x[i % m] - poly.x[i - 1], poly.y[i % m] - poly.y[i - 1]);
  const xs = new Float32Array(n); const ys = new Float32Array(n); const hw = new Float32Array(n);
  let seg = 0;
  for (let i = 0; i < n; i++) {
    let d = (poly.startS + (i * length) / n) % length;
    if (d < cum[seg]) seg = 0;
    while (cum[seg + 1] < d && seg < m - 1) seg++;
    const span = cum[seg + 1] - cum[seg] || 1;
    const t = Math.max(0, Math.min(1, (d - cum[seg]) / span));
    const j = (seg + 1) % m;
    xs[i] = poly.x[seg] + (poly.x[j] - poly.x[seg]) * t;
    ys[i] = poly.y[seg] + (poly.y[j] - poly.y[seg]) * t;
    hw[i] = poly.hw[seg] + (poly.hw[j] - poly.hw[seg]) * t;
    d = 0;
  }
  smooth(hw, 6);
  return { xs, ys, hw };
}
