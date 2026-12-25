import type { HoleDef } from './GolfTypes';

export const SCORE_TERMS = (strokes: number, par: number): string => {
  if (strokes === 1) return 'Hole in one!';
  const d = strokes - par;
  if (d <= -3) return 'Albatross';
  if (d === -2) return 'Eagle';
  if (d === -1) return 'Birdie';
  if (d === 0) return 'Par';
  if (d === 1) return 'Bogey';
  if (d === 2) return 'Double bogey';
  return `+${d}`;
};

/** Strokes recorded for a hole: strokes taken plus hazard penalties, capped by the pick-up limit. */
export const holeScore = (h: HoleDef, strokes: number, penalties: number, pickedUp: boolean): number =>
  pickedUp ? h.maxStrokes : Math.min(h.maxStrokes, strokes + penalties * h.penalty);

export type GolfFormatId = 'stroke' | 'match';
export interface HoleResult { strokes: number; pickedUp: boolean }

export interface MatchTally { p1: number; p2: number; halved: number }
/** Match play: lower score wins the hole. */
export function matchTally(a: readonly (number | null)[], b: readonly (number | null)[]): MatchTally {
  const t: MatchTally = { p1: 0, p2: 0, halved: 0 };
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const x = a[i]; const y = b[i]; if (x === null || y === null) continue;
    if (x < y) t.p1++; else if (y < x) t.p2++; else t.halved++;
  }
  return t;
}

export const total = (s: readonly (number | null)[]): number => s.reduce<number>((acc, v) => acc + (v ?? 0), 0);
export const vsPar = (s: readonly (number | null)[], holes: readonly HoleDef[]): number => s.reduce<number>((acc, v, i) => acc + (v === null ? 0 : v - holes[i].par), 0);

/** Match play is decided early once the lead exceeds the holes left. */
export const matchDecided = (t: MatchTally, holesLeft: number): 0 | 1 | 2 => (t.p1 - t.p2 > holesLeft ? 1 : t.p2 - t.p1 > holesLeft ? 2 : 0);

/** Who wins stroke play, or 0 for a tie (which goes to a playoff hole). */
export function strokeWinner(a: readonly (number | null)[], b: readonly (number | null)[]): 0 | 1 | 2 {
  const x = total(a); const y = total(b);
  return x < y ? 1 : y < x ? 2 : 0;
}
export const MAX_PLAYOFFS = 3;
