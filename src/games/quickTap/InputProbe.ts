import { perfNow } from './ReactionTimer';

/**
 * Dev-only input measurement. For every touch-down the view records how long the handler took (performance.now() at entry
 * versus exit) and the event-to-handler latency (handler entry minus the calibrated platform event time). Fixed ring buffers,
 * no allocation per touch. Read the numbers with `getInputStats()`.
 */
const CAP = 256;
const handler = new Float32Array(CAP);
const latency = new Float32Array(CAP);
let count = 0;
let enabled = typeof __DEV__ !== 'undefined' ? __DEV__ : false;
let calibrationOffset = NaN;

export const setInputProbeEnabled = (on: boolean): void => { enabled = on; };
export const isInputProbeEnabled = (): boolean => enabled;

/** Marks the start of a handler; returns the timestamp to pass to `probeEnd`. Cheap even when disabled. */
export const probeStart = (): number => (enabled ? perfNow() : 0);

export function probeEnd(startedAt: number, eventLatencyMs: number, offset?: number): void {
  if (!enabled) return;
  const i = count % CAP;
  handler[i] = perfNow() - startedAt;
  latency[i] = eventLatencyMs;
  count++;
  if (offset !== undefined && Number.isFinite(offset)) calibrationOffset = offset;
}

const pct = (a: number[], p: number): number => (a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : 0);

export type InputStats = {
  samples: number;
  handlerMeanMs: number;
  handlerP95Ms: number;
  handlerMaxMs: number;
  latencyMeanMs: number;
  latencyP95Ms: number;
  latencyMaxMs: number;
  /** now - platform timestamp, minimum observed (the clock offset). NaN until a usable timestamp was seen. */
  calibrationOffsetMs: number;
};

export function getInputStats(): InputStats {
  const n = Math.min(count, CAP);
  const h: number[] = [];
  const l: number[] = [];
  for (let i = 0; i < n; i++) { h.push(handler[i]); l.push(latency[i]); }
  h.sort((a, b) => a - b);
  l.sort((a, b) => a - b);
  const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  return {
    samples: count, handlerMeanMs: mean(h), handlerP95Ms: pct(h, 0.95), handlerMaxMs: h.length ? h[h.length - 1] : 0,
    latencyMeanMs: mean(l), latencyP95Ms: pct(l, 0.95), latencyMaxMs: l.length ? l[l.length - 1] : 0, calibrationOffsetMs: calibrationOffset,
  };
}

export function resetInputStats(): void { count = 0; calibrationOffset = NaN; }

/** Logs the stats under a greppable tag (`QT_INPUT_STATS`) so the numbers can be read from logcat / the Metro console. */
export function logInputStats(): void {
  if (!enabled || count === 0 || typeof (globalThis as { jest?: unknown }).jest !== 'undefined') return;
  console.log(`QT_INPUT_STATS ${JSON.stringify(getInputStats())}`);
}
