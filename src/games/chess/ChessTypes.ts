/** Chess core types. Squares are 0..63 in FEN order: 0 = a8, 7 = h8, 56 = a1, 63 = h1. Pieces are signed: + white, - black. */
export type Color = 'w' | 'b';
export const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
export type PieceType = 1 | 2 | 3 | 4 | 5 | 6;

export const CASTLE_WK = 1, CASTLE_WQ = 2, CASTLE_BK = 4, CASTLE_BQ = 8;

/** Move flags. */
export const F_NONE = 0, F_DOUBLE = 1, F_EP = 2, F_CASTLE_K = 3, F_CASTLE_Q = 4;

export interface Position {
  board: Int8Array;
  turn: Color;
  /** Bitmask of CASTLE_*. */
  castling: number;
  /** En-passant target square (the square the capturing pawn lands on) or -1. */
  ep: number;
  halfmove: number;
  fullmove: number;
}

export interface Move {
  from: number;
  to: number;
  /** Moving piece type (1..6, unsigned). */
  piece: PieceType;
  /** Captured piece type (0 when none; for en passant this is PAWN). */
  captured: number;
  /** Promotion piece type (QUEEN/ROOK/BISHOP/KNIGHT) or 0. */
  promo: number;
  flag: number;
}

export type GameResult = 'w' | 'b' | 'draw';
export type EndReason =
  | 'checkmate' | 'stalemate' | 'resignation' | 'timeout' | 'timeout-insufficient' | 'agreement'
  | 'insufficient-material' | 'fivefold' | 'seventyfive' | 'threefold' | 'fifty';

export interface GameStatus {
  over: boolean;
  result: GameResult | null;
  reason: EndReason | null;
  check: boolean;
}

export const opposite = (c: Color): Color => (c === 'w' ? 'b' : 'w');
export const sqName = (sq: number): string => String.fromCharCode(97 + (sq & 7)) + String(8 - (sq >> 3));
export const sqFromName = (n: string): number => {
  if (!/^[a-h][1-8]$/.test(n)) return -1;
  return (8 - Number(n[1])) * 8 + (n.charCodeAt(0) - 97);
};
