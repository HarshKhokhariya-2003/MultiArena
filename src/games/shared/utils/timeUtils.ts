export const msToSeconds = (ms: number): number => ms / 1000;

/** `m:ss` for a number of seconds (rounded up, never negative). */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

type PerfLike = { now?: () => number };
export const monotonicNow = (): number => {
  const p = (globalThis as { performance?: PerfLike }).performance;
  return p && typeof p.now === 'function' ? p.now() : Date.now();
};
