import { AXES, type Direction } from '../shared/turnBased/BoardTypes';

/** What one stone makes of a line, best pattern first. */
export const enum Pat { None = 0, OpenTwo = 1, ClosedThree = 2, OpenThree = 3, ClosedFour = 4, OpenFour = 5, Five = 6 }
export const PATTERN_NAMES: Record<number, string> = { 0: 'nothing', 1: 'open two', 2: 'closed three', 3: 'open three', 4: 'closed four', 5: 'open four', 6: 'five' };

/** Starting weights for each pattern (five, open four, closed four, open three, closed three, open two). */
export const PATTERN_WEIGHT: readonly number[] = [0, 100, 300, 2000, 10000, 100000, 1000000];

const SPAN = 5; // cells looked at on each side of the stone
const LEN = 2 * SPAN + 1;
const CENTRE = SPAN;
const POW3 = Array.from({ length: LEN }, (_, i) => Math.pow(3, i));

/** Completion points of a five through the centre: the empty cells that would make exactly/at-least five. */
function completions(c: Int8Array, exact: boolean): number[] {
  const pts: number[] = [];
  for (let s = 1; s <= CENTRE; s++) {
    let mine = 0; let empty = -1; let bad = false;
    for (let i = s; i < s + 5; i++) {
      const v = c[i];
      if (v === 1) mine++; else if (v === 0) { if (empty >= 0) { bad = true; break; } empty = i; } else { bad = true; break; }
    }
    if (bad || mine !== 4 || empty < 0) continue;
    if (pts.includes(empty)) continue;
    c[empty] = 1;
    const ok = isFiveThrough(c, empty, exact);
    c[empty] = 0;
    if (ok) pts.push(empty);
  }
  return pts;
}

/** Does the run containing index `i` count as a win? (exactly five when `exact`, five or more otherwise.) */
function isFiveThrough(c: Int8Array, i: number, exact: boolean): boolean {
  let a = i; while (a > 0 && c[a - 1] === 1) a--;
  let b = i; while (b < LEN - 1 && c[b + 1] === 1) b++;
  const n = b - a + 1;
  return exact ? n === 5 : n >= 5;
}

function hasFiveThroughCentre(c: Int8Array, exact: boolean): boolean { return isFiveThrough(c, CENTRE, exact); }

function classifyCells(c: Int8Array, exact: boolean, depth: number): Pat {
  c[CENTRE] = 1;
  if (hasFiveThroughCentre(c, exact)) return Pat.Five;
  const four = completions(c, exact);
  if (four.length >= 2) return Pat.OpenFour;
  if (four.length === 1) return Pat.ClosedFour;
  let best: Pat = Pat.None;
  for (let x = 1; x < LEN - 1; x++) {
    if (c[x] !== 0) continue;
    c[x] = 1;
    const pts = completions(c, exact);
    c[x] = 0;
    if (pts.length >= 2) return Pat.OpenThree;
    if (pts.length === 1) best = Pat.ClosedThree;
  }
  if (best === Pat.ClosedThree) return best;
  if (depth > 0) {
    for (let x = 1; x < LEN - 1; x++) {
      if (c[x] !== 0) continue;
      c[x] = 1;
      const r = classifyCells(c, exact, depth - 1);
      c[x] = 0;
      c[CENTRE] = 1;
      if (r === Pat.OpenThree || r === Pat.OpenFour) return Pat.OpenTwo;
    }
  }
  return Pat.None;
}

const memoFree = new Int8Array(Math.pow(3, LEN)).fill(-1);
const memoExact = new Int8Array(Math.pow(3, LEN)).fill(-1);
const scratch = new Int8Array(LEN);

/** Classify an 11-cell line around a stone. 0 = empty, 1 = the stone's colour, 2 = rival or edge. Cached. */
export function classifyKey(key: number, exact: boolean): Pat {
  const memo = exact ? memoExact : memoFree;
  const hit = memo[key];
  if (hit >= 0) return hit as Pat;
  let k = key;
  for (let i = 0; i < LEN; i++) { scratch[i] = k % 3; k = Math.floor(k / 3); }
  const r = classifyCells(scratch, exact, 1);
  memo[key] = r;
  return r;
}

/** Build the line key for `player` as if a stone stood on `cell`. */
export function axisKey(board: Readonly<Int8Array>, w: number, h: number, cell: number, dr: number, dc: number, player: number): number {
  const r0 = Math.floor(cell / w); const c0 = cell % w;
  let key = 0;
  for (let o = -SPAN; o <= SPAN; o++) {
    let v: number;
    if (o === 0) v = 1;
    else {
      const r = r0 + dr * o; const c = c0 + dc * o;
      if (r < 0 || r >= h || c < 0 || c >= w) v = 2;
      else { const b = board[r * w + c]; v = b === 0 ? 0 : b === player ? 1 : 2; }
    }
    key += v * POW3[o + SPAN];
  }
  return key;
}

export type CellAnalysis = {
  /** Best pattern on each axis (horizontal, vertical, diagonal, antiDiagonal). */
  axes: [Pat, Pat, Pat, Pat];
  five: boolean; openFour: boolean; fours: number; openThrees: number; closedThrees: number; openTwos: number;
  doubleFour: boolean; fourThree: boolean; doubleThree: boolean;
  /** Combined strength using the pattern weights and bonuses for combinations. */
  score: number;
  /** The strongest pattern name, for explanations. */
  best: Pat;
};

/** What a stone of `player` on empty `cell` would create. The board is not changed. */
export function analyzeCell(board: Readonly<Int8Array>, w: number, h: number, cell: number, player: number, exact: boolean): CellAnalysis {
  const axes: [Pat, Pat, Pat, Pat] = [0, 0, 0, 0];
  let fours = 0; let openThrees = 0; let closedThrees = 0; let openTwos = 0; let openFour = false; let five = false; let best: Pat = Pat.None;
  for (let i = 0; i < 4; i++) {
    const a = AXES[i];
    const p = classifyKey(axisKey(board, w, h, cell, a.dr, a.dc, player), exact);
    axes[i] = p;
    if (p > best) best = p;
    if (p === Pat.Five) five = true;
    else if (p === Pat.OpenFour) { openFour = true; fours++; }
    else if (p === Pat.ClosedFour) fours++;
    else if (p === Pat.OpenThree) openThrees++;
    else if (p === Pat.ClosedThree) closedThrees++;
    else if (p === Pat.OpenTwo) openTwos++;
  }
  const doubleFour = fours >= 2;
  const fourThree = fours >= 1 && openThrees >= 1;
  const doubleThree = openThrees >= 2;
  let score: number;
  if (five) score = PATTERN_WEIGHT[Pat.Five];
  else if (openFour || doubleFour) score = PATTERN_WEIGHT[Pat.OpenFour] + 5000 * fours;
  else if (fourThree) score = PATTERN_WEIGHT[Pat.OpenFour] * 0.6 + 2000 * openThrees;
  else if (doubleThree) score = PATTERN_WEIGHT[Pat.OpenThree] * 4 + 300 * closedThrees;
  else score = fours * PATTERN_WEIGHT[Pat.ClosedFour] + openThrees * PATTERN_WEIGHT[Pat.OpenThree] + closedThrees * PATTERN_WEIGHT[Pat.ClosedThree] + openTwos * PATTERN_WEIGHT[Pat.OpenTwo];
  return { axes, five, openFour, fours, openThrees, closedThrees, openTwos, doubleFour, fourThree, doubleThree, score, best };
}

export const axisDirection = (i: number): Direction => AXES[i].dir;
