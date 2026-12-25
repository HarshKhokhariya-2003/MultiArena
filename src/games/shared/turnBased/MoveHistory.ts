import type { PlayerId } from '../core/GameTypes';

export type MoveRecord<M, S> = { index: number; player: PlayerId; move: M; snapshot: S };

/**
 * Snapshot history for small generic games (see TurnManager): every move keeps the state it produced, and states are
 * always handed out as copies so callers cannot corrupt the record. Board games with large boards use the compact
 * BoardMoveHistory instead.
 */
export class MoveHistory<M, S> {
  private readonly states: S[];
  private readonly list: MoveRecord<M, S>[] = [];

  constructor(initial: S, private readonly clone: (s: S) => S) {
    this.states = [clone(initial)];
  }

  get moves(): readonly MoveRecord<M, S>[] { return this.list; }
  get length(): number { return this.list.length; }

  push(player: PlayerId, move: M, state: S): void {
    this.states.push(this.clone(state));
    this.list.push({ index: this.list.length + 1, player, move, snapshot: this.clone(state) });
  }

  last(): MoveRecord<M, S> | undefined { return this.list[this.list.length - 1]; }

  /** Remove the last move and return the state before it, or null when there is nothing to undo. */
  pop(): S | null {
    if (this.list.length === 0) return null;
    this.list.pop();
    this.states.pop();
    return this.clone(this.states[this.states.length - 1]);
  }

  /** The state after `index` moves (0 = start). Out-of-range indexes are clamped. */
  stateAt(index: number): S {
    const i = Math.max(0, Math.min(this.states.length - 1, Math.floor(index)));
    return this.clone(this.states[i]);
  }
}
