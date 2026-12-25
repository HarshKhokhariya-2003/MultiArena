import { toFen, toPgn, toSan, startPosition } from './ChessNotation';
import { applyMove, hasLegalMove, inCheck, legalMoves, sameMove } from './ChessRules';
import {
  BISHOP, KING, PAWN, QUEEN, ROOK, opposite, sqFromName,
  type Color, type EndReason, type GameResult, type GameStatus, type Move, type Position,
} from './ChessTypes';

/** Square colour parity (0 dark/1 light) used for same-coloured-bishop dead positions. */
const sqColor = (sq: number): number => ((sq >> 3) + (sq & 7)) & 1;

/** Repetition key: pieces, side to move, castling rights, and the en-passant square only when a legal en-passant capture exists. */
export function repetitionKey(pos: Position): string {
  let ep = '-';
  if (pos.ep >= 0 && legalMoves(pos).some(m => m.flag === 2)) ep = String(pos.ep);
  return `${Array.from(pos.board).join(',')}|${pos.turn}|${pos.castling}|${ep}`;
}

/**
 * Dead position by material alone: K v K, K+minor v K, and K+B v K+B with bishops on the same colour. Other dead positions
 * (e.g. fully blocked pawn chains) are NOT detected; that limitation is documented in the phase report.
 */
export function insufficientMaterial(board: Int8Array): boolean {
  const minors: Array<{ type: number; color: number; sq: number }> = [];
  for (let i = 0; i < 64; i++) {
    const t = Math.abs(board[i]);
    if (t === 0 || t === KING) continue;
    if (t === PAWN || t === ROOK || t === QUEEN) return false;
    minors.push({ type: t, color: board[i] > 0 ? 1 : -1, sq: i });
  }
  if (minors.length <= 1) return true;
  if (minors.every(m => m.type === BISHOP)) {
    const first = sqColor(minors[0].sq);
    return minors.every(m => sqColor(m.sq) === first);
  }
  return false;
}

/**
 * Can `color` still deliver checkmate in some legal sequence? Used for timeouts: a flag fall is a draw only if the opponent
 * cannot possibly mate. Approximation: pawns, rooks, queens or two minor pieces can; a lone minor piece can only if the other
 * side has any non-king piece (a "helpless mate" is then possible); a bare king cannot.
 */
export function canMate(board: Int8Array, color: Color): boolean {
  const sign = color === 'w' ? 1 : -1;
  let minors = 0; let theirs = 0;
  for (let i = 0; i < 64; i++) {
    const v = board[i]; const t = Math.abs(v);
    if (t === 0 || t === KING) continue;
    if (v * sign > 0) {
      if (t === PAWN || t === ROOK || t === QUEEN) return true;
      minors++;
    } else theirs++;
  }
  if (minors >= 2) return true;
  return minors === 1 && theirs > 0;
}

export type ClaimKind = 'threefold' | 'fifty';

export interface ChessClockConfig { initialMs: number; incrementMs: number }

/** Two chess clocks driven by caller-supplied timestamps, so tests (and backgrounding) never depend on real timers. */
export class ChessClock {
  private left: Record<Color, number>;
  private active: Color | null = null;
  private since = 0;
  readonly unlimited: boolean;
  constructor(private readonly cfg: ChessClockConfig) {
    this.unlimited = cfg.initialMs <= 0;
    this.left = { w: cfg.initialMs, b: cfg.initialMs };
  }
  start(color: Color, now: number): void { this.active = color; this.since = now; }
  /** Milliseconds left for `color` at time `now` (only the active side's clock runs). */
  remaining(color: Color, now: number): number {
    if (this.unlimited) return Infinity;
    return Math.max(0, this.left[color] - (this.active === color ? now - this.since : 0));
  }
  /** Stops the mover's clock, adds the increment exactly once, and starts the opponent's. Returns false when the mover had already run out. */
  press(now: number): boolean {
    if (!this.active) return true;
    const mover = this.active;
    if (!this.unlimited) {
      const left = this.left[mover] - (now - this.since);
      if (left <= 0) { this.left[mover] = 0; return false; }
      this.left[mover] = left + this.cfg.incrementMs;
    }
    this.active = opposite(mover); this.since = now;
    return true;
  }
  pause(now: number): void {
    if (!this.active || this.unlimited) return;
    this.left[this.active] = Math.max(0, this.left[this.active] - (now - this.since));
    this.since = now;
    this.paused = this.active; this.active = null;
  }
  private paused: Color | null = null;
  resume(now: number): void { if (this.paused) { this.active = this.paused; this.since = now; this.paused = null; } }
  flagged(now: number): Color | null {
    if (this.unlimited) return null;
    for (const c of ['w', 'b'] as const) if (this.active === c && this.remaining(c, now) <= 0) return c;
    return null;
  }
  snapshot(now: number): { w: number; b: number } { return { w: this.remaining('w', now), b: this.remaining('b', now) }; }
  restore(w: number, b: number): void { this.left = { w, b }; }
}

interface Ply { move: Move; san: string; before: Position; after: Position; key: string }

/**
 * One game of chess: the rules, history, repetition counts, draw claims, resignation, timeouts and undo/redo. It is the only
 * authority on legality, so animation and UI can never change the game state.
 */
export class ChessGame {
  readonly start: Position;
  private plies: Ply[] = [];
  private redoStack: Ply[] = [];
  private forced: { result: GameResult; reason: EndReason } | null = null;
  private keyCount = new Map<string, number>();
  position: Position;

  constructor(start: Position = startPosition()) {
    this.start = start;
    this.position = start;
    this.keyCount.set(repetitionKey(start), 1);
  }

  get moveCount(): number { return this.plies.length; }
  get turn(): Color { return this.position.turn; }
  get history(): readonly Move[] { return this.plies.map(p => p.move); }
  get sans(): readonly string[] { return this.plies.map(p => p.san); }
  get canRedo(): boolean { return this.redoStack.length > 0; }
  lastMove(): Move | null { return this.plies.length ? this.plies[this.plies.length - 1].move : null; }
  legal(): Move[] { return this.forced ? [] : legalMoves(this.position); }
  positionAt(ply: number): Position { return ply <= 0 ? this.start : this.plies[Math.min(ply, this.plies.length) - 1].after; }

  /** Plays the legal move matching from/to(/promo). Returns the move, or null if illegal / game over (state untouched). */
  play(from: number, to: number, promo = 0): Move | null {
    if (this.status().over) return null;
    const legal = legalMoves(this.position);
    const m = legal.find(l => l.from === from && l.to === to && l.promo === promo);
    if (!m) return null;
    this.commit(m, legal);
    return m;
  }
  playMove(m: Move): Move | null { return this.play(m.from, m.to, m.promo); }
  playSan(san: string): Move | null {
    const legal = legalMoves(this.position);
    const m = legal.find(l => toSan(this.position, l, legal).replace(/[+#]/g, '') === san.replace(/[+#]/g, ''));
    return m ? this.play(m.from, m.to, m.promo) : null;
  }
  /** True when from→to is a promotion move (so the UI must ask which piece before calling `play`). */
  needsPromotion(from: number, to: number): boolean { return legalMoves(this.position).some(l => l.from === from && l.to === to && l.promo > 0); }

  private commit(m: Move, legal: Move[]): void {
    const before = this.position;
    const after = applyMove(before, m);
    const key = repetitionKey(after);
    this.plies.push({ move: m, san: toSan(before, m, legal), before, after, key });
    this.keyCount.set(key, (this.keyCount.get(key) ?? 0) + 1);
    this.position = after;
    this.redoStack = [];
  }

  undo(): Move | null {
    const p = this.plies.pop();
    if (!p) return null;
    this.keyCount.set(p.key, (this.keyCount.get(p.key) ?? 1) - 1);
    this.position = p.before;
    this.redoStack.push(p);
    this.forced = null;
    return p.move;
  }
  redo(): Move | null {
    const p = this.redoStack.pop();
    if (!p) return null;
    this.plies.push(p);
    this.keyCount.set(p.key, (this.keyCount.get(p.key) ?? 0) + 1);
    this.position = p.after;
    return p.move;
  }

  repetitions(): number { return this.keyCount.get(repetitionKey(this.position)) ?? 1; }

  /** A draw the side to move may claim (threefold repetition or fifty-move rule); never applied automatically. */
  claimable(): ClaimKind | null {
    if (this.status().over) return null;
    if (this.repetitions() >= 3) return 'threefold';
    if (this.position.halfmove >= 100) return 'fifty';
    return null;
  }
  claimDraw(): boolean {
    const k = this.claimable();
    if (!k) return false;
    this.forced = { result: 'draw', reason: k };
    return true;
  }
  resign(color: Color): void { if (!this.status().over) this.forced = { result: opposite(color), reason: 'resignation' }; }
  agreeDraw(): void { if (!this.status().over) this.forced = { result: 'draw', reason: 'agreement' }; }
  /** `color` ran out of time. A loss, unless the opponent has no way to ever mate (then a draw). */
  timeout(color: Color): void {
    if (this.status().over) return;
    this.forced = canMate(this.position.board, opposite(color)) ? { result: opposite(color), reason: 'timeout' } : { result: 'draw', reason: 'timeout-insufficient' };
  }

  /** Game state. Order matters: checkmate and stalemate take precedence over the automatic 75-move / fivefold / dead-position draws. */
  status(): GameStatus {
    if (this.forced) return { over: true, result: this.forced.result, reason: this.forced.reason, check: false };
    const pos = this.position;
    const check = inCheck(pos);
    if (!hasLegalMove(pos)) {
      return check ? { over: true, result: opposite(pos.turn), reason: 'checkmate', check } : { over: true, result: 'draw', reason: 'stalemate', check };
    }
    if (insufficientMaterial(pos.board)) return { over: true, result: 'draw', reason: 'insufficient-material', check };
    if (this.repetitions() >= 5) return { over: true, result: 'draw', reason: 'fivefold', check };
    if (pos.halfmove >= 150) return { over: true, result: 'draw', reason: 'seventyfive', check };
    return { over: false, result: null, reason: null, check };
  }

  fen(): string { return toFen(this.position); }
  pgn(headers: Record<string, string> = {}): string {
    const st = this.status();
    const result = st.result === 'w' ? '1-0' : st.result === 'b' ? '0-1' : st.result === 'draw' ? '1/2-1/2' : '*';
    return toPgn(this.start, this.history, headers, result);
  }
  /** Rebuilds a game from a start position and a move list (used by save/restore and PGN import). Returns null if any move is illegal. */
  static replay(start: Position, moves: readonly Move[]): ChessGame | null {
    const g = new ChessGame(start);
    for (const m of moves) if (!g.playMove(m)) return null;
    return g;
  }
}

export const squareOf = sqFromName;
