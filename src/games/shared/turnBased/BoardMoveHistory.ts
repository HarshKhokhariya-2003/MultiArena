import type { BoardMove, PlayerNo } from './BoardTypes';

/** [player, move, row, col, t*1000] per move: small enough to store a whole match without board snapshots. */
export type CompactMove = [PlayerNo, number, number, number, number];

/**
 * The record of one round. Undo moves the last move onto a redo stack; any new move discards that stack, so a stale
 * branch can never be replayed.
 */
export class BoardMoveHistory {
  readonly moves: BoardMove[] = [];
  private redoStack: BoardMove[] = [];
  private nextId = 1;

  get length(): number { return this.moves.length; }
  get last(): BoardMove | undefined { return this.moves[this.moves.length - 1]; }
  get canUndo(): boolean { return this.moves.length > 0; }
  get canRedo(): boolean { return this.redoStack.length > 0; }

  push(player: PlayerNo, move: number, row: number, col: number, t: number): BoardMove {
    this.redoStack.length = 0;
    const m: BoardMove = { id: this.nextId++, player, turn: this.moves.length + 1, move, row, col, t };
    this.moves.push(m);
    return m;
  }

  /** Remove and return the last move (also remembered for redo). */
  pop(): BoardMove | undefined {
    const m = this.moves.pop();
    if (m) this.redoStack.push(m);
    return m;
  }

  /** Take the next redoable move back onto the history. The caller re-applies it to the board. */
  redo(): BoardMove | undefined {
    const m = this.redoStack.pop();
    if (m) this.moves.push(m);
    return m;
  }

  clear(): void { this.moves.length = 0; this.redoStack.length = 0; this.nextId = 1; }

  toCompact(): CompactMove[] { return this.moves.map(m => [m.player, m.move, m.row, m.col, Math.round(m.t * 1000)]); }

  /** Load a compact record (rows/cols are re-derived by the caller when needed). */
  static fromCompact(list: readonly CompactMove[]): BoardMoveHistory {
    const h = new BoardMoveHistory();
    for (const [p, mv, r, c, t] of list) h.push(p, mv, r, c, t / 1000);
    return h;
  }
}
