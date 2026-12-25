import { BoardMoveHistory } from '../turnBased/BoardMoveHistory';
import { createFreePlacementRules } from '../turnBased/BoardRulesImpl';
import { findAllLines, findLinesThrough } from '../turnBased/LineScan';
import { moveNotation } from '../turnBased/moveNotation';
import { TurnTimer } from '../turnBased/TurnTimer';
import { replayFrames } from '../turnBased/replay';
import { tttConfiguration } from '../../ticTacToe/TicTacToeConfig';
import type { ReplayRecord } from '../../../stores/useBoardGameStore';

const place = (b: Int8Array, cells: number[], p: 1 | 2) => cells.forEach(c => { b[c] = p; });

describe('line detection', () => {
  it('finds a line anywhere, in all four directions, with every cell and its length', () => {
    const w = 8;
    const horizontal = new Int8Array(64); place(horizontal, [18, 19, 20, 21, 22], 1);
    expect(findLinesThrough(horizontal, w, w, 20, 5, false)[0]).toMatchObject({ direction: 'horizontal', length: 5, cells: [18, 19, 20, 21, 22] });
    const vertical = new Int8Array(64); place(vertical, [2, 10, 18, 26, 34], 2);
    expect(findLinesThrough(vertical, w, w, 18, 5, false)[0].direction).toBe('vertical');
    const diag = new Int8Array(64); place(diag, [9, 18, 27, 36, 45], 1);
    expect(findLinesThrough(diag, w, w, 27, 5, false)[0].direction).toBe('diagonal');
    const anti = new Int8Array(64); place(anti, [14, 21, 28, 35, 42], 1);
    expect(findLinesThrough(anti, w, w, 28, 5, false)[0].direction).toBe('antiDiagonal');
  });
  it('finds offset diagonals (not only the main ones) on a 4×4 board', () => {
    const b = new Int8Array(16); place(b, [1, 6, 11], 1); // too short for k=4
    expect(findLinesThrough(b, 4, 4, 6, 4, false)).toHaveLength(0);
    const k3 = findLinesThrough(b, 4, 4, 6, 3, false);
    expect(k3[0].cells).toEqual([1, 6, 11]);
  });
  it('reports several simultaneous lines through the same stone', () => {
    const b = new Int8Array(25); place(b, [10, 11, 12, 13, 2, 7, 17, 22], 1);
    const res = findLinesThrough(b, 5, 5, 12, 4, false);
    expect(res.map(r => r.direction).sort()).toEqual(['horizontal', 'vertical']);
  });
  it('exact mode rejects an overline; freestyle accepts it', () => {
    const b = new Int8Array(64); place(b, [24, 25, 26, 27, 28, 29], 1);
    expect(findLinesThrough(b, 8, 8, 26, 5, false)[0].length).toBe(6);
    expect(findLinesThrough(b, 8, 8, 26, 5, true)).toHaveLength(0);
    const five = new Int8Array(64); place(five, [24, 25, 26, 27, 28], 1);
    expect(findLinesThrough(five, 8, 8, 26, 5, true)).toHaveLength(1);
  });
  it('scans a whole board for validation', () => {
    const b = new Int8Array(9); place(b, [0, 1, 2], 2);
    expect(findAllLines(b, 3, 3, 3, false)).toHaveLength(1);
    expect(findAllLines(new Int8Array(9), 3, 3, 3, false)).toHaveLength(0);
  });
  it('a winning move that also fills the board is a win, not a draw', () => {
    const rules = createFreePlacementRules(tttConfiguration('classic'));
    const win = Int8Array.from([1, 2, 2, 2, 1, 1, 1, 2, 0]);
    rules.place(win, 8, 1);
    expect(rules.result(win, 8, 1)?.winner).toBe(1); // diagonal 0-4-8 on a full board
  });
});

describe('free placement rules by board', () => {
  it.each([['classic', 3, 3], ['advanced', 4, 4], ['expert', 5, 4]])('%s board: size %i, %i in a row', (id, size, k) => {
    const rules = createFreePlacementRules(tttConfiguration(id));
    expect(rules.config).toMatchObject({ width: size, height: size, winLength: k });
    const b = rules.emptyBoard();
    for (let i = 0; i < k - 1; i++) rules.place(b, i, 1);
    expect(rules.result(b, k - 2, 1)).toBeNull();
    const cell = rules.place(b, k - 1, 1);
    expect(rules.result(b, cell, 1)?.winner).toBe(1);
  });
});

describe('compact move history', () => {
  it('undo and redo move moves between the two stacks, and a new move clears redo', () => {
    const h = new BoardMoveHistory();
    h.push(1, 4, 1, 1, 0.5); h.push(2, 0, 0, 0, 1.2); h.push(1, 8, 2, 2, 2);
    expect(h.length).toBe(3);
    expect(h.pop()?.move).toBe(8);
    expect(h.canRedo).toBe(true);
    expect(h.redo()?.move).toBe(8);
    h.pop(); h.pop();
    expect(h.length).toBe(1);
    h.push(2, 5, 1, 2, 3);
    expect(h.canRedo).toBe(false);
    expect(h.moves.map(m => m.turn)).toEqual([1, 2]);
  });
  it('round-trips through the compact form', () => {
    const h = new BoardMoveHistory();
    h.push(1, 4, 1, 1, 0.5); h.push(2, 0, 0, 0, 1.25);
    const again = BoardMoveHistory.fromCompact(h.toCompact());
    expect(again.moves.map(m => [m.player, m.move, m.row, m.col])).toEqual(h.moves.map(m => [m.player, m.move, m.row, m.col]));
    expect(again.last?.t).toBeCloseTo(1.25, 2);
  });
});

describe('turn timer', () => {
  it('is based on elapsed time, so skipped frames and long pauses cannot drift it', () => {
    const t = new TurnTimer(10);
    t.start(100);
    expect(t.remaining(103.5)).toBeCloseTo(6.5);
    expect(t.expired(109.9)).toBe(false);
    expect(t.expired(110)).toBe(true);
    expect(t.low(106)).toBe(false);
    expect(t.low(108)).toBe(true);
  });
  it('can resume part-way through a turn and is disabled at zero', () => {
    const t = new TurnTimer(10);
    t.start(50, 6);
    expect(t.remaining(52)).toBeCloseTo(2);
    const off = new TurnTimer(0);
    off.start(0);
    expect(off.expired(1e6)).toBe(false);
    expect(off.remaining(5)).toBe(Infinity);
  });
});

describe('move notation', () => {
  it('names moves for each game', () => {
    expect(moveNotation('ticTacToe', 1, 2, 3)).toBe('C2');
    expect(moveNotation('connectFour', 5, 3, 6)).toBe('Column 4');
    expect(moveNotation('fiveInARow', 7, 7, 15)).toBe('H8');
    expect(moveNotation('fiveInARow', 0, 9, 15)).toBe('K15'); // there is no I
  });
});

describe('match replay', () => {
  const record: ReplayRecord = {
    gameId: 'ticTacToe', width: 3, height: 3, winLength: 3, exact: false, gravity: false, theme: 'classicWood', style: 'classic', names: ['Ann', 'Ben'],
    rounds: [{ starter: 1, winner: 1, reason: 'line', combos: [], moves: [[1, 0, 0, 0, 100], [2, 3, 1, 0, 900], [1, 1, 0, 1, 1500], [2, 4, 1, 1, 2000], [1, 2, 0, 2, 2600]] }], finishedAt: 1,
  };
  it('rebuilds every position from the record without touching it', () => {
    const copy = JSON.stringify(record);
    const f = replayFrames(record, 0);
    expect(f?.steps).toHaveLength(5);
    expect(Array.from(f!.steps[0].board)).toEqual([1, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(f!.steps[4].board[2]).toBe(1);
    expect(JSON.stringify(record)).toBe(copy);
  });
  it('refuses a damaged record and an unknown round', () => {
    const bad: ReplayRecord = { ...record, rounds: [{ ...record.rounds[0], moves: [[1, 0, 0, 0, 1], [2, 0, 0, 0, 2]] }] };
    expect(replayFrames(bad, 0)).toBeNull();
    expect(replayFrames(record, 3)).toBeNull();
  });
});
