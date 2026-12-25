import { countPieces, simpleMoves } from './CheckersRules';
import { VARIANTS, type CheckersPosition, type Side } from './CheckersTypes';

/** Tunable weights (centipawn-like units). Exposed for tests and tuning. */
export const CK_WEIGHTS = {
  man: 100,
  king: { american: 165, international: 300 },
  advance: 5, center: 4, backRow: 7, edge: 3, vulnerable: 9, mobility: 2, kingCentre: 3, tempo: 4,
} as const;

/** Evaluation from the point of view of `pos.turn` (positive = good for the side to move). */
export function evaluateCheckers(pos: CheckersPosition): number {
  const spec = VARIANTS[pos.variant]; const n = spec.size; const b = pos.board;
  const kingValue = CK_WEIGHTS.king[pos.variant];
  let score = 0;
  for (let sq = 0; sq < n * n; sq++) {
    const v = b[sq];
    if (v === 0) continue;
    const side: Side = v > 0 ? 1 : -1;
    const r = (sq / n) | 0; const c = sq % n;
    const king = Math.abs(v) === 2;
    let s = king ? kingValue : CK_WEIGHTS.man;
    const centre = (n - 1) / 2;
    const dist = Math.abs(r - centre) + Math.abs(c - centre);
    s += (n - dist) * (king ? CK_WEIGHTS.kingCentre : CK_WEIGHTS.center) * 0.5;
    if (!king) {
      const progress = side === 1 ? n - 1 - r : r; // rows advanced toward promotion
      s += progress * CK_WEIGHTS.advance;
      if ((side === 1 && r === n - 1) || (side === -1 && r === 0)) s += CK_WEIGHTS.backRow; // back-row guard stops enemy kings
    }
    if (c === 0 || c === n - 1) s += CK_WEIGHTS.edge; // edge pieces cannot be jumped sideways
    // vulnerable: an enemy neighbour on one diagonal and an empty square directly behind us on the opposite one
    for (const dr of [-1, 1]) for (const dc of [-1, 1]) {
      const er = r + dr; const ec = c + dc; const br = r - dr; const bc = c - dc;
      if (er < 0 || er >= n || ec < 0 || ec >= n || br < 0 || br >= n || bc < 0 || bc >= n) continue;
      const e = b[er * n + ec];
      if (e !== 0 && (e > 0 ? 1 : -1) !== side && b[br * n + bc] === 0) { s -= CK_WEIGHTS.vulnerable * 0.5; }
    }
    score += side === 1 ? s : -s;
  }
  score += CK_WEIGHTS.mobility * (simpleMoves(pos, 1).length - simpleMoves(pos, -1).length);
  return (pos.turn === 1 ? score : -score) + CK_WEIGHTS.tempo;
}

export const materialCount = (pos: CheckersPosition, side: Side): number => {
  const { men, kings } = countPieces(pos.board, side);
  return men + kings * 2;
};
