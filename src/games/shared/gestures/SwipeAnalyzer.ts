/** Recorded finger path. Fixed capacity, no allocation while recording. */
export class SwipeRecorder {
  private readonly xs: Float32Array;
  private readonly ys: Float32Array;
  private readonly ts: Float32Array;
  n = 0;
  active = false;
  constructor(readonly capacity = 96) {
    this.xs = new Float32Array(capacity); this.ys = new Float32Array(capacity); this.ts = new Float32Array(capacity);
  }
  begin(x: number, y: number, t: number): void { this.n = 0; this.active = true; this.add(x, y, t); }
  add(x: number, y: number, t: number): void {
    if (!this.active || !Number.isFinite(x + y + t)) return;
    if (this.n >= this.capacity) {
      // Keep the first sample and the newest ones: drop every second middle sample so long gestures still fit.
      let w = 1;
      for (let i = 2; i < this.n; i += 2) { this.xs[w] = this.xs[i]; this.ys[w] = this.ys[i]; this.ts[w] = this.ts[i]; w++; }
      this.n = w;
    }
    this.xs[this.n] = x; this.ys[this.n] = y; this.ts[this.n] = t; this.n++;
  }
  clear(): void { this.n = 0; this.active = false; }
  x(i: number): number { return this.xs[i]; }
  y(i: number): number { return this.ys[i]; }
  t(i: number): number { return this.ts[i]; }
}

export type SwipeResult = {
  samples: number;
  startX: number; startY: number; endX: number; endY: number;
  dx: number; dy: number;
  /** Straight-line distance from start to end, in logical px. */
  length: number;
  /** Seconds from first to last sample. */
  duration: number;
  /** Average speed over the whole gesture, px/s. */
  speed: number;
  /** Speed over the last ~90 ms (the flick), px/s. */
  releaseSpeed: number;
  /** Direction in radians from straight up (negative screen-y). Positive = to the right. */
  angle: number;
  /** Signed bend: largest sideways deviation from the straight line divided by its length. Positive = bulges to the right of travel. */
  curvature: number;
};

const RELEASE_WINDOW = 0.09;

/** Measure a finished (or in-progress) swipe. Cheap: one pass over at most `capacity` samples. */
export function analyzeSwipe(rec: SwipeRecorder, out: SwipeResult): SwipeResult {
  const n = rec.n;
  out.samples = n;
  if (n === 0) {
    out.startX = out.startY = out.endX = out.endY = out.dx = out.dy = out.length = out.duration = out.speed = out.releaseSpeed = out.angle = out.curvature = 0;
    return out;
  }
  const sx = rec.x(0); const sy = rec.y(0); const ex = rec.x(n - 1); const ey = rec.y(n - 1);
  const dx = ex - sx; const dy = ey - sy;
  const length = Math.hypot(dx, dy);
  const duration = Math.max(0, rec.t(n - 1) - rec.t(0));
  out.startX = sx; out.startY = sy; out.endX = ex; out.endY = ey; out.dx = dx; out.dy = dy; out.length = length; out.duration = duration;
  out.speed = duration > 1e-4 ? path(rec, 0) / duration : 0;
  // Release speed: path length over the last window.
  let k = n - 1;
  const tEnd = rec.t(n - 1);
  while (k > 0 && tEnd - rec.t(k - 1) <= RELEASE_WINDOW) k--;
  const dtw = tEnd - rec.t(k);
  out.releaseSpeed = dtw > 1e-4 ? path(rec, k) / dtw : out.speed;
  out.angle = length > 1e-6 ? Math.atan2(dx, -dy) : 0;
  // Bend: signed perpendicular distance of each sample from the chord.
  let bend = 0;
  if (length > 1e-6) {
    for (let i = 1; i < n - 1; i++) {
      const px = rec.x(i) - sx; const py = rec.y(i) - sy;
      const side = (dx * py - dy * px) / length; // + = right of travel in screen space (y down)
      // For an upward swipe (dy<0) a point on the right has px>0: cross = dx*py - dy*px = -dy*px > 0.
      if (Math.abs(side) > Math.abs(bend)) bend = side;
    }
  }
  out.curvature = length > 1e-6 ? bend / length : 0;
  return out;
}

function path(rec: SwipeRecorder, from: number): number {
  let s = 0;
  for (let i = from + 1; i < rec.n; i++) s += Math.hypot(rec.x(i) - rec.x(i - 1), rec.y(i) - rec.y(i - 1));
  return s;
}

export const newSwipeResult = (): SwipeResult => ({ samples: 0, startX: 0, startY: 0, endX: 0, endY: 0, dx: 0, dy: 0, length: 0, duration: 0, speed: 0, releaseSpeed: 0, angle: 0, curvature: 0 });
