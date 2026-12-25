import { applyMove, checkResult, initialPosition, legalMoves, notate, positionKey, sameMove, specOf } from './CheckersRules';
import type { CheckersEnd, CheckersMove, CheckersPosition, CheckersStatus, Side, Variant } from './CheckersTypes';

interface Ply { move: CheckersMove; note: string; before: CheckersPosition; after: CheckersPosition; key: string }

/** One game of checkers: rules, history, undo/redo, repetition and quiet-move draws, resignation, timeout. The only authority on legality. */
export class CheckersGame {
  readonly variant: Variant;
  readonly start: CheckersPosition;
  position: CheckersPosition;
  private plies: Ply[] = [];
  private redoStack: Ply[] = [];
  private counts = new Map<string, number>();
  private forced: { winner: Side | 0; reason: CheckersEnd } | null = null;

  constructor(variantOrStart: Variant | CheckersPosition = 'american') {
    this.start = typeof variantOrStart === 'string' ? initialPosition(variantOrStart) : variantOrStart;
    this.variant = this.start.variant;
    this.position = this.start;
    this.counts.set(positionKey(this.start), 1);
  }

  get turn(): Side { return this.position.turn; }
  get moveCount(): number { return this.plies.length; }
  get history(): readonly CheckersMove[] { return this.plies.map(p => p.move); }
  get notation(): readonly string[] { return this.plies.map(p => p.note); }
  get canRedo(): boolean { return this.redoStack.length > 0; }
  lastMove(): CheckersMove | null { return this.plies.length ? this.plies[this.plies.length - 1].move : null; }
  positionAt(ply: number): CheckersPosition { return ply <= 0 ? this.start : this.plies[Math.min(ply, this.plies.length) - 1].after; }
  legal(): CheckersMove[] { return this.status().over ? [] : legalMoves(this.position); }

  /** Plays a move equal to `m` (same origin and path) if it is legal. Returns the legal move, or null (state untouched). */
  play(m: Pick<CheckersMove, 'from' | 'path'>): CheckersMove | null {
    if (this.status().over) return null;
    const legal = legalMoves(this.position).find(l => sameMove(l, m as CheckersMove));
    if (!legal) return null;
    const before = this.position;
    const after = applyMove(before, legal);
    const key = positionKey(after);
    this.plies.push({ move: legal, note: notate(this.variant, legal), before, after, key });
    this.counts.set(key, (this.counts.get(key) ?? 0) + 1);
    this.position = after;
    this.redoStack = [];
    return legal;
  }

  undo(): CheckersMove | null {
    const p = this.plies.pop();
    if (!p) return null;
    this.counts.set(p.key, (this.counts.get(p.key) ?? 1) - 1);
    this.position = p.before; this.redoStack.push(p); this.forced = null;
    return p.move;
  }
  redo(): CheckersMove | null {
    const p = this.redoStack.pop();
    if (!p) return null;
    this.plies.push(p); this.counts.set(p.key, (this.counts.get(p.key) ?? 0) + 1); this.position = p.after;
    return p.move;
  }

  resign(side: Side): void { if (!this.status().over) this.forced = { winner: (side === 1 ? -1 : 1) as Side, reason: 'resignation' }; }
  agreeDraw(): void { if (!this.status().over) this.forced = { winner: 0, reason: 'agreement' }; }
  timeout(side: Side): void { if (!this.status().over) this.forced = { winner: (side === 1 ? -1 : 1) as Side, reason: 'timeout' }; }
  repetitions(): number { return this.counts.get(positionKey(this.position)) ?? 1; }

  status(): CheckersStatus {
    if (this.forced) return { over: true, winner: this.forced.winner, reason: this.forced.reason };
    const r = checkResult(this.position);
    if (r.over) return { over: true, winner: r.winner, reason: r.reason };
    if (this.repetitions() >= 3) return { over: true, winner: 0, reason: 'repetition' };
    if (this.position.quiet >= specOf(this.variant).drawPlies) return { over: true, winner: 0, reason: 'quiet-moves' };
    return { over: false, winner: null, reason: null };
  }

  static replay(start: CheckersPosition, moves: readonly CheckersMove[]): CheckersGame | null {
    const g = new CheckersGame(start);
    for (const m of moves) if (!g.play(m)) return null;
    return g;
  }
}
