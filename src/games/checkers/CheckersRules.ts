import { VARIANTS, isDark, type CheckersMove, type CheckersPosition, type Side, type Variant, type VariantSpec } from './CheckersTypes';

const DIRS: ReadonlyArray<readonly [number, number]> = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

export const specOf = (v: Variant): VariantSpec => VARIANTS[v];

export function initialPosition(variant: Variant = 'american'): CheckersPosition {
  const { size, startRows } = VARIANTS[variant];
  const board = new Int8Array(size * size);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!isDark(size, r * size + c)) continue;
      if (r < startRows) board[r * size + c] = -1;
      else if (r >= size - startRows) board[r * size + c] = 1;
    }
  }
  return { variant, board, turn: 1, quiet: 0 };
}

const promoRow = (size: number, side: Side): number => (side === 1 ? 0 : size - 1);
const sideOf = (v: number): Side => (v > 0 ? 1 : -1);

interface Search {
  spec: VariantSpec;
  board: Int8Array;
  side: Side;
  out: CheckersMove[];
  from: number;
  captured: Set<number>;
}

/**
 * Depth-first capture search. Captured pieces stay on the board until the whole sequence ends (so they still block, and can
 * never be jumped twice); the moving piece's origin is treated as empty. Only maximal sequences are recorded, because a
 * player must keep jumping while a jump is available.
 */
function captures(s: Search, sq: number, king: boolean, path: number[], took: number[]): void {
  const { spec, board, side } = s;
  const n = spec.size; const r0 = (sq / n) | 0; const c0 = sq % n;
  let found = false;
  for (const [dr, dc] of DIRS) {
    if (!king && !spec.menCaptureBackward && dr !== (side === 1 ? -1 : 1)) continue;
    let r = r0 + dr; let c = c0 + dc;
    if (king && spec.flyingKings) while (r >= 0 && r < n && c >= 0 && c < n && board[r * n + c] === 0) { r += dr; c += dc; }
    if (r < 0 || r >= n || c < 0 || c >= n) continue;
    const victim = r * n + c; const v = board[victim];
    if (v === 0 || sideOf(v) === side || s.captured.has(victim)) continue;
    // landing squares: the one right behind, plus further empties for a flying king
    let lr = r + dr; let lc = c + dc;
    const landings: number[] = [];
    while (lr >= 0 && lr < n && lc >= 0 && lc < n && board[lr * n + lc] === 0) {
      landings.push(lr * n + lc);
      if (!(king && spec.flyingKings)) break;
      lr += dr; lc += dc;
    }
    for (const land of landings) {
      found = true;
      s.captured.add(victim);
      path.push(land); took.push(victim);
      const crowned = !king && ((land / n) | 0) === promoRow(n, side);
      if (crowned && spec.promotionEndsTurn) s.out.push({ from: s.from, path: path.slice(), captures: took.slice(), promoted: true });
      else {
        const before = s.out.length;
        captures(s, land, king || (crowned && spec.promotionEndsTurn), path, took);
        if (s.out.length === before) s.out.push({ from: s.from, path: path.slice(), captures: took.slice(), promoted: crowned });
      }
      path.pop(); took.pop(); s.captured.delete(victim);
    }
  }
  void found;
}

/** All captures available to `side` (maximal sequences). In International draughts only the longest sequences are returned. */
export function captureMoves(pos: CheckersPosition, side: Side = pos.turn): CheckersMove[] {
  const spec = VARIANTS[pos.variant]; const n = spec.size;
  const board = pos.board.slice();
  const out: CheckersMove[] = [];
  for (let sq = 0; sq < n * n; sq++) {
    const v = board[sq];
    if (v === 0 || sideOf(v) !== side) continue;
    board[sq] = 0; // the mover has left its square
    captures({ spec, board, side, out, from: sq, captured: new Set() }, sq, Math.abs(v) === 2, [], []);
    board[sq] = v;
  }
  if (spec.maxCapture && out.length > 1) {
    const max = out.reduce((m, x) => Math.max(m, x.captures.length), 0);
    return out.filter(x => x.captures.length === max);
  }
  return out;
}

export function simpleMoves(pos: CheckersPosition, side: Side = pos.turn): CheckersMove[] {
  const spec = VARIANTS[pos.variant]; const n = spec.size; const { board } = pos;
  const out: CheckersMove[] = [];
  for (let sq = 0; sq < n * n; sq++) {
    const v = board[sq];
    if (v === 0 || sideOf(v) !== side) continue;
    const king = Math.abs(v) === 2; const r0 = (sq / n) | 0; const c0 = sq % n;
    for (const [dr, dc] of DIRS) {
      if (!king && dr !== (side === 1 ? -1 : 1)) continue;
      let r = r0 + dr; let c = c0 + dc;
      while (r >= 0 && r < n && c >= 0 && c < n && board[r * n + c] === 0) {
        out.push({ from: sq, path: [r * n + c], captures: [], promoted: !king && r === promoRow(n, side) });
        if (!(king && spec.flyingKings)) break;
        r += dr; c += dc;
      }
    }
  }
  return out;
}

/** Legal moves for the side to move. If any capture exists, only captures are returned (capturing is mandatory). */
export function legalMoves(pos: CheckersPosition): CheckersMove[] {
  const caps = captureMoves(pos);
  return caps.length ? caps : simpleMoves(pos);
}

export const mustCapture = (pos: CheckersPosition): boolean => captureMoves(pos).length > 0;

export function applyMove(pos: CheckersPosition, m: CheckersMove): CheckersPosition {
  const board = pos.board.slice();
  const piece = board[m.from];
  board[m.from] = 0;
  for (const c of m.captures) board[c] = 0;
  const to = m.path[m.path.length - 1];
  board[to] = m.promoted ? Math.sign(piece) * 2 : piece;
  // The draw counter restarts on any capture or man move; only quiet king moves accumulate.
  const resets = m.captures.length > 0 || Math.abs(piece) === 1;
  return { variant: pos.variant, board, turn: (pos.turn === 1 ? -1 : 1) as Side, quiet: resets ? 0 : pos.quiet + 1 };
}

export const sameMove = (a: CheckersMove, b: CheckersMove): boolean =>
  a.from === b.from && a.path.length === b.path.length && a.path.every((p, i) => p === b.path[i]);

export function countPieces(board: Int8Array, side: Side): { men: number; kings: number } {
  let men = 0; let kings = 0;
  for (const v of board) { if (v !== 0 && sideOf(v) === side) { if (Math.abs(v) === 2) kings++; else men++; } }
  return { men, kings };
}

export function positionKey(pos: CheckersPosition): string { return `${pos.turn}|${Array.from(pos.board).join('')}`; }

/** Square number (1-based, row-major over dark squares from the top-left) used in move notation: American 1-32, International 1-50. */
export function squareNumber(variant: Variant, sq: number): number {
  const n = VARIANTS[variant].size;
  const r = (sq / n) | 0; const c = sq % n;
  return r * (n / 2) + ((c - (r % 2 === 0 ? 1 : 0)) >> 1) + 1;
}
export function squareFromNumber(variant: Variant, num: number): number {
  const n = VARIANTS[variant].size;
  const k = num - 1; const r = (k / (n / 2)) | 0; const i = k % (n / 2);
  return r * n + i * 2 + (r % 2 === 0 ? 1 : 0);
}

/** "32-28" for a step, "28x19x10" for a capture sequence (the standard notation for both variants). */
export function notate(variant: Variant, m: CheckersMove): string {
  const parts = [m.from, ...m.path].map(s => squareNumber(variant, s));
  return parts.join(m.captures.length ? 'x' : '-');
}

export function checkResult(pos: CheckersPosition): { over: boolean; winner: Side | 0 | null; reason: 'no-pieces' | 'no-moves' | null } {
  const mine = countPieces(pos.board, pos.turn);
  if (mine.men + mine.kings === 0) return { over: true, winner: (pos.turn === 1 ? -1 : 1) as Side, reason: 'no-pieces' };
  if (legalMoves(pos).length === 0) return { over: true, winner: (pos.turn === 1 ? -1 : 1) as Side, reason: 'no-moves' };
  return { over: false, winner: null, reason: null };
}
