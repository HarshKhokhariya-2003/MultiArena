/**
 * The path a head has travelled, stored as points exactly `step` apart along the route (a fixed-size ring buffer).
 * A body segment is found by asking for the position a given arc distance behind the head, so spacing is constant
 * whatever the frame rate, the body never stretches, and nothing is allocated while moving.
 */
export class PathTrail {
  private readonly xs: Float32Array;
  private readonly ys: Float32Array;
  private newest = 0;
  private stored = 0;
  /** Distance travelled since the newest stored point. Always in [0, step). */
  frac = 0;
  hx = 0;
  hy = 0;

  constructor(readonly step: number, readonly capacity: number) {
    this.xs = new Float32Array(capacity);
    this.ys = new Float32Array(capacity);
  }

  get points(): number { return this.stored; }
  /** Longest arc distance that can currently be sampled. */
  get reach(): number { return this.frac + Math.max(0, this.stored - 1) * this.step; }

  private push(x: number, y: number): void {
    this.newest = (this.newest + 1) % this.capacity;
    this.xs[this.newest] = x;
    this.ys[this.newest] = y;
    if (this.stored < this.capacity) this.stored++;
  }

  /** Start (or restart) with the head at (x, y) and a straight tail of `tail` units behind it along (-dx, -dy). */
  reset(x: number, y: number, dx: number, dy: number, tail: number): void {
    const m = Math.hypot(dx, dy) || 1;
    const ux = dx / m;
    const uy = dy / m;
    this.stored = 0;
    this.newest = this.capacity - 1;
    const n = Math.min(this.capacity - 1, Math.ceil(tail / this.step) + 1);
    for (let i = n; i >= 1; i--) this.push(x - ux * i * this.step, y - uy * i * this.step);
    this.push(x, y);
    this.frac = 0;
    this.hx = x;
    this.hy = y;
  }

  /** Move the head to (nx, ny), recording a point every `step` units of travel. Non-finite input is ignored. */
  advance(nx: number, ny: number): void {
    if (!Number.isFinite(nx) || !Number.isFinite(ny)) return;
    let sx = this.hx;
    let sy = this.hy;
    let remain = Math.hypot(nx - sx, ny - sy);
    if (remain < 1e-9) { this.hx = nx; this.hy = ny; return; }
    const ux = (nx - sx) / remain;
    const uy = (ny - sy) / remain;
    while (this.frac + remain >= this.step) {
      const used = this.step - this.frac;
      sx += ux * used;
      sy += uy * used;
      this.push(sx, sy);
      remain -= used;
      this.frac = 0;
    }
    this.frac += remain;
    this.hx = nx;
    this.hy = ny;
  }

  /** Position `dist` units of path behind the head. Writes to `out` and returns false when `dist` is beyond the history. */
  sample(dist: number, out: { x: number; y: number }): boolean {
    if (!(dist >= 0)) return false;
    if (dist <= this.frac) {
      const t = this.frac < 1e-9 ? 0 : dist / this.frac;
      const nx = this.xs[this.newest];
      const ny = this.ys[this.newest];
      out.x = this.hx + (nx - this.hx) * t;
      out.y = this.hy + (ny - this.hy) * t;
      return true;
    }
    const d = (dist - this.frac) / this.step;
    const i = Math.floor(d);
    if (i + 1 >= this.stored) return false;
    const t = d - i;
    const a = (this.newest - i + this.capacity) % this.capacity;
    const b = (a - 1 + this.capacity) % this.capacity;
    out.x = this.xs[a] + (this.xs[b] - this.xs[a]) * t;
    out.y = this.ys[a] + (this.ys[b] - this.ys[a]) * t;
    return true;
  }
}
