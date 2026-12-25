import {
  BISHOP, CASTLE_BK, CASTLE_BQ, CASTLE_WK, CASTLE_WQ, F_CASTLE_K, F_CASTLE_Q, F_DOUBLE, F_EP, F_NONE, KING, KNIGHT, PAWN, QUEEN, ROOK, opposite,
  type Color, type Move, type PieceType, type Position,
} from './ChessTypes';

/**
 * Pure chess rules: attack detection, legal move generation (copy-make with a king-safety filter), and move application.
 * Written from scratch rather than depending on a library so it is Hermes-safe, has no licence obligations, and can be
 * verified against published perft counts (see __tests__/chessRules.test.ts).
 */

const KNIGHT_D = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const KING_D = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]];

const build = (deltas: number[][]): Int8Array[] => {
  const out: Int8Array[] = [];
  for (let s = 0; s < 64; s++) {
    const r = s >> 3; const c = s & 7; const t: number[] = [];
    for (const [dr, dc] of deltas) { const rr = r + dr; const cc = c + dc; if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) t.push(rr * 8 + cc); }
    out.push(Int8Array.from(t));
  }
  return out;
};
const rays = (dirs: number[][]): Int8Array[][] => {
  const out: Int8Array[][] = [];
  for (let s = 0; s < 64; s++) {
    const r = s >> 3; const c = s & 7; const per: Int8Array[] = [];
    for (const [dr, dc] of dirs) {
      const line: number[] = [];
      for (let rr = r + dr, cc = c + dc; rr >= 0 && rr < 8 && cc >= 0 && cc < 8; rr += dr, cc += dc) line.push(rr * 8 + cc);
      per.push(Int8Array.from(line));
    }
    out.push(per);
  }
  return out;
};
const KNIGHT_T = build(KNIGHT_D);
const KING_T = build(KING_D);
const DIAG_R = rays(DIAG);
const ORTH_R = rays(ORTH);

export const WHITE_START = 56; // a1

/** Is `sq` attacked by any piece of colour `by`? */
export function isAttacked(board: Int8Array, sq: number, by: Color): boolean {
  const sign = by === 'w' ? 1 : -1;
  const r = sq >> 3; const c = sq & 7;
  // pawns: a white pawn attacks up the board (towards row 0), so it sits one row below the target
  const pr = by === 'w' ? r + 1 : r - 1;
  if (pr >= 0 && pr < 8) {
    if (c > 0 && board[pr * 8 + c - 1] === sign * PAWN) return true;
    if (c < 7 && board[pr * 8 + c + 1] === sign * PAWN) return true;
  }
  for (const t of KNIGHT_T[sq]) if (board[t] === sign * KNIGHT) return true;
  for (const t of KING_T[sq]) if (board[t] === sign * KING) return true;
  for (const line of DIAG_R[sq]) {
    for (const t of line) {
      const p = board[t];
      if (p === 0) continue;
      if (p === sign * BISHOP || p === sign * QUEEN) return true;
      break;
    }
  }
  for (const line of ORTH_R[sq]) {
    for (const t of line) {
      const p = board[t];
      if (p === 0) continue;
      if (p === sign * ROOK || p === sign * QUEEN) return true;
      break;
    }
  }
  return false;
}

export function kingSquare(board: Int8Array, color: Color): number {
  const k = color === 'w' ? KING : -KING;
  for (let i = 0; i < 64; i++) if (board[i] === k) return i;
  return -1;
}

export const inCheck = (pos: Position, color: Color = pos.turn): boolean => {
  const k = kingSquare(pos.board, color);
  return k >= 0 && isAttacked(pos.board, k, opposite(color));
};

const PROMOS: readonly PieceType[] = [QUEEN, ROOK, BISHOP, KNIGHT];

function pseudoMoves(pos: Position): Move[] {
  const out: Move[] = [];
  const { board, turn } = pos;
  const sign = turn === 'w' ? 1 : -1;
  const push = (from: number, to: number, piece: PieceType, captured: number, flag = F_NONE) => {
    const toRow = to >> 3;
    if (piece === PAWN && (toRow === 0 || toRow === 7)) {
      for (const promo of PROMOS) out.push({ from, to, piece, captured, promo, flag });
    } else out.push({ from, to, piece, captured, promo: 0, flag });
  };
  for (let from = 0; from < 64; from++) {
    const v = board[from];
    if (v === 0 || (v > 0) !== (sign > 0)) continue;
    const type = Math.abs(v) as PieceType;
    const r = from >> 3; const c = from & 7;
    if (type === PAWN) {
      const dir = turn === 'w' ? -1 : 1;
      const startRow = turn === 'w' ? 6 : 1;
      const one = from + dir * 8;
      if (one >= 0 && one < 64 && board[one] === 0) {
        push(from, one, type, 0);
        const two = from + dir * 16;
        if (r === startRow && board[two] === 0) push(from, two, type, 0, F_DOUBLE);
      }
      for (const dc of [-1, 1]) {
        const cc = c + dc; const rr = r + dir;
        if (cc < 0 || cc > 7 || rr < 0 || rr > 7) continue;
        const to = rr * 8 + cc;
        const t = board[to];
        if (t !== 0 && (t > 0) !== (sign > 0)) push(from, to, type, Math.abs(t));
        else if (to === pos.ep) push(from, to, type, PAWN, F_EP);
      }
    } else if (type === KNIGHT || type === KING) {
      for (const to of type === KNIGHT ? KNIGHT_T[from] : KING_T[from]) {
        const t = board[to];
        if (t === 0) push(from, to, type, 0);
        else if ((t > 0) !== (sign > 0)) push(from, to, type, Math.abs(t));
      }
      if (type === KING) castleMoves(pos, from, out);
    } else {
      const lines = type === BISHOP ? DIAG_R[from] : type === ROOK ? ORTH_R[from] : DIAG_R[from].concat(ORTH_R[from]);
      for (const line of lines) {
        for (const to of line) {
          const t = board[to];
          if (t === 0) { push(from, to, type, 0); continue; }
          if ((t > 0) !== (sign > 0)) push(from, to, type, Math.abs(t));
          break;
        }
      }
    }
  }
  return out;
}

function castleMoves(pos: Position, from: number, out: Move[]): void {
  const { board, turn, castling } = pos;
  const white = turn === 'w';
  const home = white ? 60 : 4;
  if (from !== home) return;
  const enemy = opposite(turn);
  const kSide = white ? CASTLE_WK : CASTLE_BK;
  const qSide = white ? CASTLE_WQ : CASTLE_BQ;
  const rook = white ? ROOK : -ROOK;
  if (!(castling & (kSide | qSide)) || isAttacked(board, home, enemy)) return;
  if ((castling & kSide) && board[home + 3] === rook && board[home + 1] === 0 && board[home + 2] === 0
    && !isAttacked(board, home + 1, enemy) && !isAttacked(board, home + 2, enemy)) {
    out.push({ from, to: home + 2, piece: KING, captured: 0, promo: 0, flag: F_CASTLE_K });
  }
  if ((castling & qSide) && board[home - 4] === rook && board[home - 1] === 0 && board[home - 2] === 0 && board[home - 3] === 0
    && !isAttacked(board, home - 1, enemy) && !isAttacked(board, home - 2, enemy)) {
    out.push({ from, to: home - 2, piece: KING, captured: 0, promo: 0, flag: F_CASTLE_Q });
  }
}

/** Applies a (legal) move and returns the new position. The input is never mutated. */
export function applyMove(pos: Position, m: Move): Position {
  const board = pos.board.slice();
  const sign = pos.turn === 'w' ? 1 : -1;
  board[m.from] = 0;
  board[m.to] = sign * (m.promo || m.piece);
  if (m.flag === F_EP) board[m.to + (pos.turn === 'w' ? 8 : -8)] = 0;
  if (m.flag === F_CASTLE_K) { board[m.to + 1] = 0; board[m.to - 1] = sign * ROOK; }
  if (m.flag === F_CASTLE_Q) { board[m.to - 2] = 0; board[m.to + 1] = sign * ROOK; }
  let castling = pos.castling;
  if (m.piece === KING) castling &= pos.turn === 'w' ? ~(CASTLE_WK | CASTLE_WQ) : ~(CASTLE_BK | CASTLE_BQ);
  for (const sq of [m.from, m.to]) {
    if (sq === 63) castling &= ~CASTLE_WK;
    else if (sq === 56) castling &= ~CASTLE_WQ;
    else if (sq === 7) castling &= ~CASTLE_BK;
    else if (sq === 0) castling &= ~CASTLE_BQ;
  }
  return {
    board,
    turn: opposite(pos.turn),
    castling,
    ep: m.flag === F_DOUBLE ? (m.from + m.to) >> 1 : -1,
    halfmove: m.piece === PAWN || m.captured ? 0 : pos.halfmove + 1,
    fullmove: pos.turn === 'b' ? pos.fullmove + 1 : pos.fullmove,
  };
}

/** Every legal move for the side to move. A move that leaves the mover's own king attacked is never returned. */
export function legalMoves(pos: Position): Move[] {
  const me = pos.turn;
  const res: Move[] = [];
  for (const m of pseudoMoves(pos)) {
    const next = applyMove(pos, m);
    const k = kingSquare(next.board, me);
    if (k >= 0 && !isAttacked(next.board, k, opposite(me))) res.push(m);
  }
  return res;
}

export const hasLegalMove = (pos: Position): boolean => legalMoves(pos).length > 0;

/** Cheaper variant for search: pseudo-legal moves; the caller filters by checking the king after applying. */
export const pseudoLegalMoves = pseudoMoves;

export function perft(pos: Position, depth: number): number {
  const moves = legalMoves(pos);
  if (depth <= 1) return moves.length;
  let n = 0;
  for (const m of moves) n += perft(applyMove(pos, m), depth - 1);
  return n;
}

export const sameMove = (a: Move, b: Move): boolean => a.from === b.from && a.to === b.to && a.promo === b.promo;
