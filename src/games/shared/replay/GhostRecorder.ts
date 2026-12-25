/** One recorded vehicle state. `t` is seconds since the lap started. */
export type GhostFrame = { t: number; x: number; y: number; heading: number };

/**
 * Compact ghost recording: a state is stored at most every `interval` seconds in parallel typed arrays, and playback
 * interpolates between neighbours. A ghost is data only; it has no body and never takes part in collisions.
 */
export class GhostRecorder {
  private t: Float32Array;
  private x: Float32Array;
  private y: Float32Array;
  private h: Float32Array;
  private n = 0;
  private last = -Infinity;

  constructor(private readonly interval = 0.1, private readonly maxFrames = 1800) {
    this.t = new Float32Array(maxFrames);
    this.x = new Float32Array(maxFrames);
    this.y = new Float32Array(maxFrames);
    this.h = new Float32Array(maxFrames);
  }

  get length(): number { return this.n; }
  clear(): void { this.n = 0; this.last = -Infinity; }

  record(t: number, x: number, y: number, heading: number): void {
    if (this.n >= this.maxFrames || t - this.last < this.interval) return;
    if (![t, x, y, heading].every(Number.isFinite)) return;
    this.t[this.n] = t; this.x[this.n] = x; this.y[this.n] = y; this.h[this.n] = heading;
    this.n++;
    this.last = t;
  }

  /** Copy out a plain array, for storing a personal-best lap. */
  export(): GhostFrame[] {
    const out: GhostFrame[] = [];
    for (let i = 0; i < this.n; i++) out.push({ t: this.t[i], x: this.x[i], y: this.y[i], heading: this.h[i] });
    return out;
  }
}

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Position of a recorded ghost at time `t`, interpolated. Returns false before the first or after the last frame. */
export function sampleGhost(frames: readonly GhostFrame[], t: number, out: { x: number; y: number; heading: number }): boolean {
  const n = frames.length;
  if (n < 2 || t < frames[0].t || t > frames[n - 1].t) return false;
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (frames[mid].t <= t) lo = mid; else hi = mid; }
  const a = frames[lo];
  const b = frames[hi];
  const k = b.t - a.t < 1e-9 ? 0 : (t - a.t) / (b.t - a.t);
  out.x = a.x + (b.x - a.x) * k;
  out.y = a.y + (b.y - a.y) * k;
  out.heading = a.heading + wrap(b.heading - a.heading) * k;
  return true;
}
