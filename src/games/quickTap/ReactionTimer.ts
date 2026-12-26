import { SeededRandom } from '../shared/ai/SeededRandom';
import { TIMING } from './QuickTapConfig';
import type { Owner } from './QuickTapTypes';

/**
 * TIMING ARCHITECTURE
 *
 * One time domain: performance.now() (monotonic, milliseconds).
 *
 *  - GO signal: the frame pump (an animation-frame callback) reads performance.now() at the top of the callback, feeds it
 *    to `engine.tick(now)`, which stamps `signalAt = now` when the random delay expires, and then paints the GO frame in
 *    that very same callback. The stamp therefore sits at most one display refresh before the pixels change; it is not
 *    taken when React re-renders. The audio cue (if enabled) is played after the frame has been handed to Skia.
 *  - Touches: handled by the raw `onTouchStart` responder-free event (not Pressable.onPressIn, which is delivered later and
 *    through more JS). `nativeEvent.timestamp` is the platform event time (Android: MotionEvent uptime ms, iOS: UIEvent
 *    time) which is NOT in the performance.now() domain, so `TouchClock` learns the offset at runtime as the minimum
 *    observed (now - eventTimestamp); the minimum is the sample with the least queueing delay. Unusable timestamps fall
 *    back to performance.now() at handler entry.
 *  - The handler writes only to engine fields. React state is updated afterwards from the frame pump.
 *
 * UNCERTAINTY (cannot be removed in software): one display frame is 16.7 ms at 60 Hz (8.3 ms at 120 Hz); display scan-out
 * and touch-sampling latency are not measurable; the calibration itself is accurate to roughly one touch-sampling interval.
 * Reaction times are therefore comparable between the two players on the same device, but they are not laboratory values.
 *
 * Fairness rules: reaction = touchTime - signalAt; below `floorMs` (80 ms) it is anticipation and counts as a false start;
 * a touch that began before GO can never count because only touch-DOWN events are scored; two reactions within `tieMs`
 * (8 ms, about half a frame) are a tie and the round is replayed (or shared when configured).
 */
type PerfLike = { now?: () => number };
export const perfNow = (): number => {
  const p = (globalThis as { performance?: PerfLike }).performance;
  return p && typeof p.now === 'function' ? p.now() : Date.now();
};

/** Converts platform touch timestamps into the performance.now() domain. */
export class TouchClock {
  private offset = Infinity;
  private samples = 0;
  constructor(private readonly maxAgeMs = 1000) {}

  /** `eventTs` is `nativeEvent.timestamp` (or undefined), `handlerNow` is performance.now() read at handler entry. */
  convert(eventTs: unknown, handlerNow: number): number {
    if (typeof eventTs !== 'number' || !Number.isFinite(eventTs) || eventTs <= 0) return handlerNow;
    const d = handlerNow - eventTs;
    if (d < this.offset) this.offset = d;
    this.samples++;
    const t = eventTs + this.offset;
    if (t > handlerNow) return handlerNow;
    if (handlerNow - t > this.maxAgeMs) return handlerNow;
    return t;
  }
  get calibrated(): boolean { return this.samples > 0 && Number.isFinite(this.offset); }
  get offsetMs(): number { return this.offset; }
  get sampleCount(): number { return this.samples; }
  reset(): void { this.offset = Infinity; this.samples = 0; }
}

type PointerInfo = { owner: Owner; stale: boolean; at: number };

/** Tracks which zone owns each active touch. A touch keeps its first owner until it ends; duplicate downs are ignored. */
export class PointerBook {
  private map = new Map<number, PointerInfo>();

  /** Returns true when this is a new touch for `owner`. A second down for an id that is still active is a duplicate. */
  down(id: number, owner: Owner, t: number): boolean {
    if (this.map.has(id)) return false;
    this.map.set(id, { owner, stale: false, at: t });
    return true;
  }
  up(id: number): Owner | null {
    const p = this.map.get(id);
    if (!p) return null;
    this.map.delete(id);
    return p.owner;
  }
  /** Touch cancelled by the system or by pause: removed without scoring. */
  cancel(id: number): void { this.map.delete(id); }
  ownerOf(id: number): Owner | null { return this.map.get(id)?.owner ?? null; }
  /** Called when a signal appears: every finger already down is marked as down-before-signal. */
  markStaleAll(): void { for (const p of this.map.values()) p.stale = true; }
  isStale(id: number): boolean { return this.map.get(id)?.stale ?? false; }
  /** Drops ids that the platform no longer reports as down (a lost touch-end must not block a reused id). */
  reconcile(activeIds: readonly number[]): void {
    if (this.map.size === 0) return;
    const keep = new Set(activeIds);
    for (const id of Array.from(this.map.keys())) if (!keep.has(id)) this.map.delete(id);
  }
  get size(): number { return this.map.size; }
  countFor(owner: Owner): number { let n = 0; for (const v of this.map.values()) if (v.owner === owner) n++; return n; }
  clear(): void { this.map.clear(); }
}

export type TouchClass = 'early' | 'anticipation' | 'valid';
/** Classifies a touch-down against the signal stamp. `early`: before GO. `anticipation`: after GO but faster than the floor. */
export function classifyTouch(touchT: number, signalAt: number, floorMs: number = TIMING.floorMs): TouchClass {
  if (touchT < signalAt) return 'early';
  if (touchT - signalAt < floorMs) return 'anticipation';
  return 'valid';
}

export const reactionMs = (touchT: number, signalAt: number): number => touchT - signalAt;
export const isTie = (a: number, b: number, tolerance: number = TIMING.tieMs): boolean => Math.abs(a - b) <= tolerance;

/** Random waiting time before GO, uniform in [1.5 s, 5 s] from the seeded generator. */
export const randomDelay = (rng: SeededRandom): number => rng.range(TIMING.delayMinMs, TIMING.delayMaxMs);

export const median = (xs: readonly number[]): number => {
  if (xs.length === 0) return 0;
  const s = xs.slice().sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
export const mean = (xs: readonly number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** Highest number of taps inside any window of `windowMs` (taps sorted ascending). */
export function peakRate(times: readonly number[], windowMs = 1000): number {
  let best = 0;
  let left = 0;
  for (let i = 0; i < times.length; i++) {
    while (times[i] - times[left] >= windowMs) left++;
    best = Math.max(best, i - left + 1);
  }
  return best;
}
