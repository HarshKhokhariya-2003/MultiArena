import type { TrackGeometry } from './TrackGeometry';

/**
 * Ordered checkpoint crossing from continuous progress along the track. Only a forward crossing of the *next* expected
 * checkpoint counts, so repeating a checkpoint, driving backwards over it, or skipping ahead can never advance it.
 */
export class CheckpointManager {
  /** Index of the next checkpoint to pass (1..count-1, then `count` meaning "go to the finish line"). */
  next = 1;
  passed = 0;
  private readonly count: number;
  private readonly sAt: Float32Array;

  constructor(private readonly track: TrackGeometry) {
    this.count = track.checkpoints.length;
    this.sAt = new Float32Array(this.count);
    for (let k = 0; k < this.count; k++) this.sAt[k] = track.checkpoints[k] * track.ds;
  }

  get total(): number { return this.count; }
  get readyForFinish(): boolean { return this.next >= this.count; }

  reset(): void { this.next = 1; this.passed = 0; }

  /** Register movement from arc position `s0` to `s1` (both 0..length). Returns true when a checkpoint was newly passed. */
  update(s0: number, s1: number): boolean {
    if (this.next >= this.count) return false;
    const L = this.track.length;
    let d = s1 - s0;
    if (d > L / 2) d -= L; else if (d < -L / 2) d += L;
    if (d <= 0) return false; // only forward motion counts
    const target = this.sAt[this.next];
    let a = s0;
    let b = s0 + d;
    let t = target;
    if (b >= L && t < a) t += L; // crossing happens after wrapping the line
    if (a < t && t <= b) { this.next++; this.passed++; return true; }
    return false;
  }
}
