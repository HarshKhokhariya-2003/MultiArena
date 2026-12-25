import { applyMove, hasLegalMove, inCheck, legalMoves } from './ChessRules';
import {
  CASTLE_BK, CASTLE_BQ, CASTLE_WK, CASTLE_WQ, F_CASTLE_K, F_CASTLE_Q, KING, PAWN, ROOK, sqFromName, sqName,
  type Move, type Position,
} from './ChessTypes';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const FEN_CHAR: Record<string, number> = { p: 1, n: 2, b: 3, r: 4, q: 5, k: 6 };
const LETTER = ['', 'P', 'N', 'B', 'R', 'Q', 'K'];

/** Parses and validates a FEN. Returns null (never throws) when the string is malformed or the position is impossible. */
export function parseFen(fen: string): Position | null {
  const parts = fen.trim().split(/\s+/);
  if (parts.length < 4) return null;
  const rows = parts[0].split('/');
  if (rows.length !== 8) return null;
  const board = new Int8Array(64);
  for (let r = 0; r < 8; r++) {
    let c = 0;
    for (const ch of rows[r]) {
      if (/[1-8]/.test(ch)) c += Number(ch);
      else {
        const t = FEN_CHAR[ch.toLowerCase()];
        if (!t || c > 7) return null;
        board[r * 8 + c] = ch === ch.toLowerCase() ? -t : t;
        c++;
      }
    }
    if (c !== 8) return null;
  }
  if (parts[1] !== 'w' && parts[1] !== 'b') return null;
  let castling = 0;
  if (parts[2] !== '-') {
    if (!/^[KQkq]+$/.test(parts[2])) return null;
    if (parts[2].includes('K')) castling |= CASTLE_WK;
    if (parts[2].includes('Q')) castling |= CASTLE_WQ;
    if (parts[2].includes('k')) castling |= CASTLE_BK;
    if (parts[2].includes('q')) castling |= CASTLE_BQ;
  }
  const ep = parts[3] === '-' ? -1 : sqFromName(parts[3]);
  if (parts[3] !== '-' && ep < 0) return null;
  const halfmove = parts[4] === undefined ? 0 : Number(parts[4]);
  const fullmove = parts[5] === undefined ? 1 : Number(parts[5]);
  if (!Number.isInteger(halfmove) || halfmove < 0 || !Number.isInteger(fullmove) || fullmove < 1) return null;
  const pos: Position = { board, turn: parts[1], castling, ep, halfmove, fullmove };
  return validatePosition(pos) ? pos : null;
}

/** Board validation: exactly one king each, no pawns on the back ranks, kings not adjacent, side not to move is not in check, castling/en-passant consistent. */
export function validatePosition(pos: Position): boolean {
  let wk = 0; let bk = 0;
  for (let i = 0; i < 64; i++) {
    const p = pos.board[i];
    if (p === KING) wk++;
    if (p === -KING) bk++;
    if (Math.abs(p) === PAWN && (i < 8 || i >= 56)) return false;
  }
  if (wk !== 1 || bk !== 1) return false;
  const other = pos.turn === 'w' ? 'b' : 'w';
  if (inCheck(pos, other)) return false;
  if ((pos.castling & CASTLE_WK) && !(pos.board[60] === KING && pos.board[63] === ROOK)) return false;
  if ((pos.castling & CASTLE_WQ) && !(pos.board[60] === KING && pos.board[56] === ROOK)) return false;
  if ((pos.castling & CASTLE_BK) && !(pos.board[4] === -KING && pos.board[7] === -ROOK)) return false;
  if ((pos.castling & CASTLE_BQ) && !(pos.board[4] === -KING && pos.board[0] === -ROOK)) return false;
  if (pos.ep >= 0) {
    const row = pos.ep >> 3;
    if (pos.turn === 'w' ? row !== 2 : row !== 5) return false;
    const pawnSq = pos.ep + (pos.turn === 'w' ? 8 : -8);
    if (pos.board[pawnSq] !== (pos.turn === 'w' ? -PAWN : PAWN) || pos.board[pos.ep] !== 0) return false;
  }
  return true;
}

export function toFen(pos: Position): string {
  const rows: string[] = [];
  for (let r = 0; r < 8; r++) {
    let s = ''; let empty = 0;
    for (let c = 0; c < 8; c++) {
      const p = pos.board[r * 8 + c];
      if (p === 0) { empty++; continue; }
      if (empty) { s += empty; empty = 0; }
      const ch = LETTER[Math.abs(p)];
      s += p > 0 ? ch : ch.toLowerCase();
    }
    if (empty) s += empty;
    rows.push(s);
  }
  const cs = (pos.castling & CASTLE_WK ? 'K' : '') + (pos.castling & CASTLE_WQ ? 'Q' : '') + (pos.castling & CASTLE_BK ? 'k' : '') + (pos.castling & CASTLE_BQ ? 'q' : '');
  return `${rows.join('/')} ${pos.turn} ${cs || '-'} ${pos.ep >= 0 ? sqName(pos.ep) : '-'} ${pos.halfmove} ${pos.fullmove}`;
}

export const startPosition = (): Position => parseFen(START_FEN) as Position;

/** Standard Algebraic Notation for a legal move in `pos`, with disambiguation and check / mate suffix. */
export function toSan(pos: Position, m: Move, legal: readonly Move[] = legalMoves(pos)): string {
  let s: string;
  if (m.flag === F_CASTLE_K) s = 'O-O';
  else if (m.flag === F_CASTLE_Q) s = 'O-O-O';
  else {
    const file = (sq: number) => String.fromCharCode(97 + (sq & 7));
    const rank = (sq: number) => String(8 - (sq >> 3));
    if (m.piece === PAWN) {
      s = m.captured ? `${file(m.from)}x${sqName(m.to)}` : sqName(m.to);
      if (m.promo) s += `=${LETTER[m.promo]}`;
    } else {
      const rivals = legal.filter(o => o.piece === m.piece && o.to === m.to && o.from !== m.from);
      let dis = '';
      if (rivals.length) {
        if (!rivals.some(o => (o.from & 7) === (m.from & 7))) dis = file(m.from);
        else if (!rivals.some(o => (o.from >> 3) === (m.from >> 3))) dis = rank(m.from);
        else dis = file(m.from) + rank(m.from);
      }
      s = `${LETTER[m.piece]}${dis}${m.captured ? 'x' : ''}${sqName(m.to)}`;
    }
  }
  const next = applyMove(pos, m);
  if (inCheck(next)) s += hasLegalMove(next) ? '+' : '#';
  return s;
}

/** Finds the legal move that a SAN string (with or without check/annotation marks) denotes, or null. */
export function fromSan(pos: Position, san: string): Move | null {
  const clean = san.replace(/[+#!?]/g, '').replace(/0/g, 'O').replace('e.p.', '').trim();
  const legal = legalMoves(pos);
  for (const m of legal) if (toSan(pos, m, legal).replace(/[+#]/g, '') === clean) return m;
  return null;
}

export const uci = (m: Move): string => sqName(m.from) + sqName(m.to) + (m.promo ? LETTER[m.promo].toLowerCase() : '');

export type PgnHeaders = Record<string, string>;

/** Builds PGN movetext + headers for a game that started at `start` (the standard position when it equals START_FEN). */
export function toPgn(start: Position, moves: readonly Move[], headers: PgnHeaders = {}, result = '*'): string {
  const startFen = toFen(start);
  const h: PgnHeaders = { Event: 'MultiArena casual game', Site: 'MultiArena', Date: '????.??.??', Round: '-', White: 'White', Black: 'Black', Result: result, ...headers };
  if (startFen !== START_FEN) { h.SetUp = '1'; h.FEN = startFen; }
  const tags = Object.entries(h).map(([k, v]) => `[${k} "${v.replace(/"/g, "'")}"]`).join('\n');
  let pos = start; const parts: string[] = [];
  moves.forEach((m, i) => {
    if (pos.turn === 'w') parts.push(`${pos.fullmove}.`);
    else if (i === 0) parts.push(`${pos.fullmove}...`);
    parts.push(toSan(pos, m));
    pos = applyMove(pos, m);
  });
  return `${tags}\n\n${parts.join(' ')} ${result}`.trim();
}

/** Parses PGN text (tags, comments, variations in parentheses and NAGs are skipped). Returns null if any move is illegal. */
export function fromPgn(text: string): { headers: PgnHeaders; start: Position; moves: Move[]; result: string } | null {
  const headers: PgnHeaders = {};
  for (const m of text.matchAll(/\[(\w+)\s+"([^"]*)"\]/g)) headers[m[1]] = m[2];
  const start = headers.FEN ? parseFen(headers.FEN) : startPosition();
  if (!start) return null;
  let body = text.replace(/\[[^\]]*\]/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ');
  let prev = '';
  while (prev !== body) { prev = body; body = body.replace(/\([^()]*\)/g, ' '); }
  body = body.replace(/\$\d+/g, ' ').replace(/\d+\.(\.\.)?/g, ' ');
  let pos = start; const moves: Move[] = []; let result = headers.Result ?? '*';
  for (const tok of body.split(/\s+/).filter(Boolean)) {
    if (tok === '1-0' || tok === '0-1' || tok === '1/2-1/2' || tok === '*') { result = tok; continue; }
    const m = fromSan(pos, tok);
    if (!m) return null;
    moves.push(m);
    pos = applyMove(pos, m);
  }
  return { headers, start, moves, result };
}
