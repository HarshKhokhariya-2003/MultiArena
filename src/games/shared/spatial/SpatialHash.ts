/**
 * Uniform-grid spatial hash over a fixed rectangle. Items are stored in preallocated typed arrays as per-cell linked
 * lists, so rebuilding it every simulation step allocates nothing. A query visits only the cells a circle touches, which
 * keeps head-versus-body checks at O(nearby segments) instead of O(all segments).
 */
export class SpatialHash {
  private readonly cols: number;
  private readonly rows: number;
  private readonly heads: Int32Array;
  private readonly next: Int32Array;
  private readonly xs: Float32Array;
  private readonly ys: Float32Array;
  private readonly tags: Int32Array;
  count = 0;

  constructor(readonly left: number, readonly top: number, width: number, height: number, readonly cell: number, readonly capacity: number) {
    this.cols = Math.max(1, Math.ceil(width / cell));
    this.rows = Math.max(1, Math.ceil(height / cell));
    this.heads = new Int32Array(this.cols * this.rows).fill(-1);
    this.next = new Int32Array(capacity);
    this.xs = new Float32Array(capacity);
    this.ys = new Float32Array(capacity);
    this.tags = new Int32Array(capacity);
  }

  clear(): void { this.heads.fill(-1); this.count = 0; }

  private col(x: number): number { return Math.min(this.cols - 1, Math.max(0, Math.floor((x - this.left) / this.cell))); }
  private row(y: number): number { return Math.min(this.rows - 1, Math.max(0, Math.floor((y - this.top) / this.cell))); }

  /** Returns false (and stores nothing) when full or when the position is not a finite number. */
  insert(x: number, y: number, tag: number): boolean {
    if (this.count >= this.capacity || !Number.isFinite(x) || !Number.isFinite(y)) return false;
    const i = this.count++;
    this.xs[i] = x; this.ys[i] = y; this.tags[i] = tag;
    const c = this.row(y) * this.cols + this.col(x);
    this.next[i] = this.heads[c];
    this.heads[c] = i;
    return true;
  }

  /** Calls `visit(tag, x, y)` for every item within `radius` of (x, y). Return true from `visit` to stop early. */
  queryCircle(x: number, y: number, radius: number, visit: (tag: number, x: number, y: number) => boolean | void): boolean {
    const c0 = this.col(x - radius);
    const c1 = this.col(x + radius);
    const r0 = this.row(y - radius);
    const r1 = this.row(y + radius);
    const r2 = radius * radius;
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        for (let i = this.heads[r * this.cols + c]; i !== -1; i = this.next[i]) {
          const dx = this.xs[i] - x;
          const dy = this.ys[i] - y;
          if (dx * dx + dy * dy <= r2 && visit(this.tags[i], this.xs[i], this.ys[i]) === true) return true;
        }
      }
    }
    return false;
  }
}
