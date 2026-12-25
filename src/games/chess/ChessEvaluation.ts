import { BISHOP, KING, KNIGHT, PAWN, QUEEN, ROOK } from './ChessTypes';

/** Centipawn values, indexed by piece type (1..6). */
export const PIECE_VALUE = [0, 100, 320, 330, 500, 900, 0] as const;

/** Tunable evaluation weights (centipawns). Exposed so tests and tuning can vary them. */
export const WEIGHTS = {
  bishopPair: 30, doubledPawn: 12, isolatedPawn: 14, passedPawn: [0, 5, 10, 20, 35, 60, 100, 0],
  rookOpenFile: 18, rookSemiOpen: 9, mobility: 3, kingShield: 12, tempo: 8, endgameMaterial: 1600,
  /** Minor pieces still on their starting squares in the opening. */
  undeveloped: 10,
} as const;

// Piece-square tables from white's point of view, index 0 = a8 (so they read like a board diagram). Values after Michniewski's simplified evaluation function.
const PST: Record<number, readonly number[]> = {
  [PAWN]: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
  [KNIGHT]: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
  [BISHOP]: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
  [ROOK]: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
  [QUEEN]: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
  [KING]: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
};
const KING_END: readonly number[] = [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50];

const DIAG: ReadonlyArray<readonly [number, number]> = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const ORTH: ReadonlyArray<readonly [number, number]> = [[-1, 0], [1, 0], [0, -1], [0, 1]];

function slideCount(board: Int8Array, sq: number, dirs: ReadonlyArray<readonly [number, number]>): number {
  let n = 0;
  const r0 = sq >> 3; const c0 = sq & 7;
  for (const [dr, dc] of dirs) {
    for (let r = r0 + dr, c = c0 + dc; r >= 0 && r < 8 && c >= 0 && c < 8; r += dr, c += dc) {
      n++;
      if (board[r * 8 + c] !== 0) break;
    }
  }
  return n;
}

/**
 * Static evaluation in centipawns from the point of view of the side to move (positive = good for them).
 * Terms: material, piece-square tables (with a separate endgame king table), bishop pair, pawn structure (doubled, isolated,
 * passed), rook files, slider/knight mobility, king pawn-shield, development, and a small tempo bonus.
 * Checkmate and stalemate are NOT scored here; the search handles terminal positions so mate scores always dominate.
 */
export function evaluate(board: Int8Array, whiteToMove: boolean): number {
  let nonPawn = 0;
  for (let i = 0; i < 64; i++) { const t = Math.abs(board[i]); if (t > PAWN && t < KING) nonPawn += PIECE_VALUE[t]; }
  const endgame = nonPawn <= WEIGHTS.endgameMaterial;

  // per-file pawn counts and most-advanced pawn rows for structure terms
  const wPawns = new Int8Array(8); const bPawns = new Int8Array(8);
  const wMin = new Int8Array(8).fill(8); // smallest row index (most advanced) of a white pawn per file
  const bMax = new Int8Array(8).fill(-1);
  for (let i = 0; i < 64; i++) {
    const v = board[i];
    if (v === PAWN) { wPawns[i & 7]++; if ((i >> 3) < wMin[i & 7]) wMin[i & 7] = i >> 3; }
    else if (v === -PAWN) { bPawns[i & 7]++; if ((i >> 3) > bMax[i & 7]) bMax[i & 7] = i >> 3; }
  }
  let score = 0; let wBishops = 0; let bBishops = 0;
  for (let i = 0; i < 64; i++) {
    const v = board[i];
    if (v === 0) continue;
    const t = Math.abs(v); const white = v > 0;
    const idx = white ? i : i ^ 56;
    const col = i & 7; const row = i >> 3;
    let s = PIECE_VALUE[t] + (t === KING && endgame ? KING_END[idx] : PST[t][idx]);
    if (t === PAWN) {
      const mine = white ? wPawns : bPawns; const theirs = white ? bPawns : wPawns;
      if (mine[col] > 1) s -= WEIGHTS.doubledPawn;
      if ((col === 0 || mine[col - 1] === 0) && (col === 7 || mine[col + 1] === 0)) s -= WEIGHTS.isolatedPawn;
      // passed: no enemy pawn ahead on this or an adjacent file
      let passed = true;
      for (let c = Math.max(0, col - 1); c <= Math.min(7, col + 1) && passed; c++) {
        if (theirs[c] === 0) continue;
        if (white ? bMax[c] < row : wMin[c] > row) { /* enemy pawn is behind us on that file */ } else passed = false;
      }
      if (passed) s += WEIGHTS.passedPawn[white ? 7 - row : row] * (endgame ? 1.5 : 1);
    } else if (t === ROOK) {
      const mine = white ? wPawns : bPawns; const theirs = white ? bPawns : wPawns;
      if (mine[col] === 0) s += theirs[col] === 0 ? WEIGHTS.rookOpenFile : WEIGHTS.rookSemiOpen;
      s += WEIGHTS.mobility * (slideCount(board, i, ORTH) - 7) * 0.5;
    } else if (t === BISHOP) {
      if (white) wBishops++; else bBishops++;
      s += WEIGHTS.mobility * (slideCount(board, i, DIAG) - 6);
    } else if (t === QUEEN) {
      s += WEIGHTS.mobility * 0.25 * (slideCount(board, i, DIAG) + slideCount(board, i, ORTH) - 14);
    } else if (t === KNIGHT) {
      // development: penalise knights/bishops still on the back rank while the board is full
      if (!endgame && row === (white ? 7 : 0)) s -= WEIGHTS.undeveloped;
    } else if (t === KING && !endgame) {
      // pawn shield: friendly pawns directly in front of the king
      const fr = row + (white ? -1 : 1);
      if (fr >= 0 && fr < 8) {
        for (let c = Math.max(0, col - 1); c <= Math.min(7, col + 1); c++) if (board[fr * 8 + c] === (white ? PAWN : -PAWN)) s += WEIGHTS.kingShield;
      }
    }
    if (t === BISHOP && !endgame && row === (white ? 7 : 0)) s -= WEIGHTS.undeveloped;
    score += white ? s : -s;
  }
  if (wBishops >= 2) score += WEIGHTS.bishopPair;
  if (bBishops >= 2) score -= WEIGHTS.bishopPair;
  return (whiteToMove ? score : -score) + WEIGHTS.tempo;
}
