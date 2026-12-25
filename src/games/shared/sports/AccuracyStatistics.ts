/** Safe ratio: zero attempts give 0 instead of NaN or Infinity. */
export const ratio = (part: number, whole: number): number => (whole > 0 && Number.isFinite(part / whole) ? Math.min(1, Math.max(0, part / whole)) : 0);
export const percent = (part: number, whole: number): number => Math.round(ratio(part, whole) * 100);

/** Longest run of consecutive successes in an ordered list of results. */
export function longestStreak(results: readonly boolean[]): number {
  let best = 0; let cur = 0;
  for (const r of results) { cur = r ? cur + 1 : 0; if (cur > best) best = cur; }
  return best;
}
