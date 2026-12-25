import type { PlayerId } from '../core/GameTypes';
import { MoveHistory, type MoveRecord } from './MoveHistory';
import type { MoveCheck } from './MoveValidator';

/** Game-specific rules. Everything here is pure: `apply` returns a new state and never mutates its input. */
export interface TurnRules<S, M> {
  initialState(): S;
  clone(state: S): S;
  /** Why the move is illegal for `player`, or null. */
  validate(state: Readonly<S>, move: M, player: PlayerId): MoveCheck;
  apply(state: Readonly<S>, move: M, player: PlayerId): S;
  /** Who moves next. Default: alternate. Return the same player for extra turns. */
  nextPlayer?(state: Readonly<S>, justMoved: PlayerId): PlayerId;
  outcome(state: Readonly<S>): { winner: PlayerId | 'draw' } | null;
  /** Legal moves for `player`, used by AI and hints. */
  legalMoves?(state: Readonly<S>, player: PlayerId): readonly M[];
}

export type MoveResult<S> =
  | { ok: true; state: S; winner: PlayerId | 'draw' | null }
  | { ok: false; reason: string };

export type TurnStatus = 'playing' | 'finished';

const other = (p: PlayerId): PlayerId => (p === 'p1' ? 'p2' : 'p1');

/**
 * Deterministic turn runtime: turn order, legality, history, win/draw detection and an optional per-turn timer.
 * It knows nothing about any particular game.
 */
export class TurnManager<S, M> {
  private state: S;
  private history: MoveHistory<M, S>;
  private current: PlayerId;
  private result: PlayerId | 'draw' | null = null;
  private turnElapsed = 0;

  constructor(private readonly rules: TurnRules<S, M>, readonly firstPlayer: PlayerId = 'p1', private readonly turnLimitSec: number | null = null, private readonly onTimeout?: (player: PlayerId) => void) {
    this.state = rules.initialState();
    this.history = new MoveHistory<M, S>(rules.clone(this.state), rules.clone);
    this.current = firstPlayer;
  }

  get snapshot(): Readonly<S> { return this.state; }
  get currentPlayer(): PlayerId { return this.current; }
  get status(): TurnStatus { return this.result === null ? 'playing' : 'finished'; }
  get winner(): PlayerId | 'draw' | null { return this.result; }
  get moves(): readonly MoveRecord<M, S>[] { return this.history.moves; }
  get turnTimeLeft(): number | null { return this.turnLimitSec === null ? null : Math.max(0, this.turnLimitSec - this.turnElapsed); }

  legalMoves(player: PlayerId = this.current): readonly M[] {
    return this.result === null && this.rules.legalMoves ? this.rules.legalMoves(this.state, player) : [];
  }

  /** Try a move. A rejected move changes nothing. */
  play(move: M, player: PlayerId = this.current): MoveResult<S> {
    if (this.result !== null) return { ok: false, reason: 'The game is over.' };
    if (player !== this.current) return { ok: false, reason: 'It is not your turn.' };
    const why = this.rules.validate(this.state, move, player);
    if (why !== null) return { ok: false, reason: why };
    this.state = this.rules.apply(this.state, move, player);
    this.history.push(player, move, this.state);
    const out = this.rules.outcome(this.state);
    if (out) this.result = out.winner;
    else this.current = this.rules.nextPlayer ? this.rules.nextPlayer(this.state, player) : other(player);
    this.turnElapsed = 0;
    return { ok: true, state: this.state, winner: this.result };
  }

  /** Advance the optional turn timer. Fires `onTimeout` once when the current player runs out of time. */
  tick(dt: number): void {
    if (this.turnLimitSec === null || this.result !== null) return;
    const before = this.turnElapsed;
    this.turnElapsed += dt;
    if (before < this.turnLimitSec && this.turnElapsed >= this.turnLimitSec) this.onTimeout?.(this.current);
  }

  undo(): boolean {
    if (this.result !== null && this.history.length === 0) return false;
    const last = this.history.last();
    const prev = this.history.pop();
    if (!last || prev === null) return false;
    this.state = prev;
    this.current = last.player;
    this.result = null;
    this.turnElapsed = 0;
    return true;
  }

  reset(): void {
    this.state = this.rules.initialState();
    this.history = new MoveHistory<M, S>(this.rules.clone(this.state), this.rules.clone);
    this.current = this.firstPlayer;
    this.result = null;
    this.turnElapsed = 0;
  }
}
