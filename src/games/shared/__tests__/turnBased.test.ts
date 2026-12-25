import { TurnManager, type TurnRules } from '../turnBased/TurnManager';
import { MoveHistory } from '../turnBased/MoveHistory';
import { allOf, rejectIf } from '../turnBased/MoveValidator';
import type { PlayerId } from '../core/GameTypes';

// A tiny Tic Tac Toe used only to exercise the shared runtime; real game rules live in their own modules.
type Board = ('X' | 'O' | null)[];
type Move = number;
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const mark = (p: PlayerId) => (p === 'p1' ? 'X' : 'O');

const validate = allOf<Board, Move>(
  rejectIf((_b, m) => !Number.isInteger(m) || m < 0 || m > 8, 'Pick a square on the board.'),
  rejectIf((b, m) => b[m] !== null, 'That square is taken.'),
);
const rules: TurnRules<Board, Move> = {
  initialState: () => Array(9).fill(null),
  clone: b => b.slice(),
  validate: (b, m) => validate(b, m),
  apply: (b, m, p) => { const n = b.slice(); n[m] = mark(p); return n; },
  outcome: b => {
    for (const [x, y, z] of LINES) if (b[x] && b[x] === b[y] && b[y] === b[z]) return { winner: b[x] === 'X' ? 'p1' : 'p2' };
    return b.every(c => c !== null) ? { winner: 'draw' } : null;
  },
  legalMoves: b => b.flatMap((c, i) => (c === null ? [i] : [])),
};

describe('TurnManager', () => {
  it('alternates players and applies moves', () => {
    const t = new TurnManager(rules);
    expect(t.currentPlayer).toBe('p1');
    expect(t.play(4).ok).toBe(true);
    expect(t.currentPlayer).toBe('p2');
    expect(t.play(0).ok).toBe(true);
    expect(t.currentPlayer).toBe('p1');
    expect(t.snapshot[4]).toBe('X');
    expect(t.snapshot[0]).toBe('O');
  });

  it('rejects illegal moves without changing anything', () => {
    const t = new TurnManager(rules);
    t.play(4);
    const before = t.snapshot.slice();
    const r = t.play(4);
    expect(r).toEqual({ ok: false, reason: 'That square is taken.' });
    expect(t.play(-1).ok).toBe(false);
    expect(t.play(9).ok).toBe(false);
    expect(t.play(1.5).ok).toBe(false);
    expect(t.snapshot).toEqual(before);
    expect(t.currentPlayer).toBe('p2');
    expect(t.moves).toHaveLength(1);
  });

  it('rejects a move from the wrong player', () => {
    const t = new TurnManager(rules);
    expect(t.play(0, 'p2')).toEqual({ ok: false, reason: 'It is not your turn.' });
  });

  it('keeps a move history with snapshots', () => {
    const t = new TurnManager(rules);
    t.play(0); t.play(1); t.play(2);
    expect(t.moves.map(m => [m.player, m.move])).toEqual([['p1', 0], ['p2', 1], ['p1', 2]]);
    expect(t.moves[0].snapshot.filter(Boolean)).toHaveLength(1);
    expect(t.moves[2].snapshot.filter(Boolean)).toHaveLength(3);
  });

  it('detects a win and then refuses more moves', () => {
    const t = new TurnManager(rules);
    for (const m of [0, 3, 1, 4]) t.play(m);
    const r = t.play(2);
    expect(r).toMatchObject({ ok: true, winner: 'p1' });
    expect(t.status).toBe('finished');
    expect(t.winner).toBe('p1');
    expect(t.play(8)).toEqual({ ok: false, reason: 'The game is over.' });
    expect(t.legalMoves()).toEqual([]);
  });

  it('detects a draw', () => {
    const t = new TurnManager(rules);
    for (const m of [0, 1, 2, 4, 3, 5, 7, 6, 8]) expect(t.play(m).ok).toBe(true);
    expect(t.winner).toBe('draw');
  });

  it('is deterministic: the same moves always produce the same state', () => {
    const play = () => { const t = new TurnManager(rules); [4, 0, 8, 2, 6].forEach(m => t.play(m)); return JSON.stringify([t.snapshot, t.winner, t.currentPlayer]); };
    expect(play()).toBe(play());
  });

  it('never mutates a previous snapshot', () => {
    const t = new TurnManager(rules);
    t.play(0);
    const first = t.moves[0].snapshot.slice();
    t.play(1); t.play(2);
    expect(t.moves[0].snapshot).toEqual(first);
  });

  it('lists legal moves for the current player', () => {
    const t = new TurnManager(rules);
    t.play(4);
    expect(t.legalMoves()).toEqual([0, 1, 2, 3, 5, 6, 7, 8]);
  });

  it('undoes the last move and restores the turn', () => {
    const t = new TurnManager(rules);
    t.play(0); t.play(1);
    expect(t.undo()).toBe(true);
    expect(t.currentPlayer).toBe('p2');
    expect(t.snapshot[1]).toBeNull();
    expect(t.moves).toHaveLength(1);
    t.undo();
    expect(t.undo()).toBe(false);
  });

  it('undo after a winning move reopens the game', () => {
    const t = new TurnManager(rules);
    for (const m of [0, 3, 1, 4, 2]) t.play(m);
    expect(t.status).toBe('finished');
    t.undo();
    expect(t.status).toBe('playing');
    expect(t.winner).toBeNull();
  });

  it('resets to a fresh game', () => {
    const t = new TurnManager(rules);
    t.play(0); t.play(1);
    t.reset();
    expect(t.snapshot.every(c => c === null)).toBe(true);
    expect(t.currentPlayer).toBe('p1');
    expect(t.moves).toHaveLength(0);
    expect(t.status).toBe('playing');
  });

  it('supports extra turns through nextPlayer', () => {
    const extra: TurnRules<Board, Move> = { ...rules, nextPlayer: (_b, last) => last };
    const t = new TurnManager(extra);
    t.play(0);
    expect(t.currentPlayer).toBe('p1');
  });

  it('fires the turn timeout exactly once', () => {
    const onTimeout = jest.fn();
    const t = new TurnManager(rules, 'p1', 10, onTimeout);
    t.tick(4);
    expect(t.turnTimeLeft).toBeCloseTo(6);
    t.tick(7);
    t.tick(5);
    expect(onTimeout).toHaveBeenCalledTimes(1);
    expect(onTimeout).toHaveBeenCalledWith('p1');
    t.play(0, 'p1'); // a move resets the timer
    expect(t.turnTimeLeft).toBe(10);
  });

  it('has no timer when no limit is set', () => {
    const t = new TurnManager(rules);
    t.tick(1000);
    expect(t.turnTimeLeft).toBeNull();
  });
});

describe('MoveHistory', () => {
  it('returns independent copies of past states', () => {
    const h = new MoveHistory<number, number[]>([0], s => s.slice());
    h.push('p1', 1, [1]);
    const s = h.stateAt(1);
    s.push(99);
    expect(h.stateAt(1)).toEqual([1]);
    expect(h.stateAt(0)).toEqual([0]);
    expect(h.stateAt(50)).toEqual([1]);
  });
});
