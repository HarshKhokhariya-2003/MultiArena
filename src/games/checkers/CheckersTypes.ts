/**
 * Checkers core types. The board is a flat Int8Array (size × size, row 0 at the top). Playable squares are the dark ones,
 * where (row + col) is odd. Pieces: 1 man / 2 king for side A (the bottom side, moves up the board), -1 / -2 for side B.
 */
export type Variant = 'american' | 'international';
export type Side = 1 | -1;

export interface VariantSpec {
  id: Variant;
  label: string;
  size: number;
  /** Rows of men each side starts with. */
  startRows: number;
  flyingKings: boolean;
  menCaptureBackward: boolean;
  /** International rule: the sequence capturing the most pieces must be played. */
  maxCapture: boolean;
  /** American rule: a man that reaches the far row during a capture is crowned and its turn ends. */
  promotionEndsTurn: boolean;
  /** Half-moves without a capture (and, in American, without a man move) after which the game is drawn. */
  drawPlies: number;
  /** International counts only king moves toward the draw rule. */
  drawKingOnly: boolean;
}

export const VARIANTS: Record<Variant, VariantSpec> = {
  american: { id: 'american', label: 'American Checkers (8×8)', size: 8, startRows: 3, flyingKings: false, menCaptureBackward: false, maxCapture: false, promotionEndsTurn: true, drawPlies: 80, drawKingOnly: false },
  international: { id: 'international', label: 'International Draughts (10×10)', size: 10, startRows: 4, flyingKings: true, menCaptureBackward: true, maxCapture: true, promotionEndsTurn: false, drawPlies: 50, drawKingOnly: true },
};

export interface CheckersPosition {
  variant: Variant;
  board: Int8Array;
  turn: Side;
  /** Plies since the last capture (and man move, in American; in International since the last capture or man move too: only king moves accumulate). */
  quiet: number;
}

/** A complete turn: one simple step, or an entire capture sequence (never a partial jump). */
export interface CheckersMove {
  from: number;
  /** Squares visited after `from`, in order (one entry for a simple move). */
  path: number[];
  /** Squares of the captured pieces, in capture order. */
  captures: number[];
  promoted: boolean;
}

export type CheckersEnd = 'no-pieces' | 'no-moves' | 'resignation' | 'timeout' | 'agreement' | 'repetition' | 'quiet-moves';
export interface CheckersStatus { over: boolean; winner: Side | 0 | null; reason: CheckersEnd | null }

export const isDark = (size: number, sq: number): boolean => (((sq / size) | 0) + (sq % size)) % 2 === 1;
