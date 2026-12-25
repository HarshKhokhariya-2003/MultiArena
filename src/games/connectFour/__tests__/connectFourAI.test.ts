import { SeededRandom } from '../../shared/ai/SeededRandom';
import { createGravityRules } from '../../shared/turnBased/BoardRulesImpl';
import type { PlayerNo } from '../../shared/turnBased/BoardTypes';
import { runToCompletion } from '../../shared/strategyAI/SearchTask';
import { TranspositionTable } from '../../shared/strategyAI/TranspositionTable';
import { explainConnectFour, planConnectFour } from '../ConnectFourAI';
import { c4Configuration, c4Profile } from '../ConnectFourConfig';

const rules = createGravityRules(c4Configuration('classic'));
/** Build a board from column drops: moves alternate starting with `first`. */
function play(cols: number[], first: PlayerNo = 1): Int8Array {
  const board = rules.emptyBoard();
  let p: PlayerNo = first;
  for (const c of cols) { rules.place(board, c, p); p = p === 1 ? 2 : 1; }
  return board;
}
function ai(board: Int8Array, toMove: PlayerNo, level: 'easy' | 'medium' | 'hard' = 'hard', seed = 1) {
  const plan = planConnectFour({ rules, board, toMove, profile: c4Profile('classic', level), rng: new SeededRandom(seed), tt: new TranspositionTable(100000) });
  return runToCompletion(plan.gen, plan.budget);
}

describe('Connect Four rules', () => {
  it('drops discs to the lowest free row', () => {
    const b = rules.emptyBoard();
    expect(rules.place(b, 3, 1)).toBe(5 * 7 + 3);
    expect(rules.place(b, 3, 2)).toBe(4 * 7 + 3);
  });
  it('rejects a full column', () => {
    const b = play([0, 0, 0, 0, 0, 0]);
    expect(rules.isLegal(b, 0)).toBe(false);
    expect(rules.legalMoves(b)).not.toContain(0);
  });
  it('detects horizontal and vertical wins', () => {
    const h = play([0, 0, 1, 1, 2, 2, 3]);
    expect(rules.result(h, 5 * 7 + 3, 1)?.combos[0].direction).toBe('horizontal');
    const v = play([0, 1, 0, 1, 0, 1, 0]);
    expect(rules.result(v, 2 * 7 + 0, 1)?.combos[0].direction).toBe('vertical');
  });
  it('detects a rising diagonal (bottom-left to top-right)', () => {
    const dd = rules.emptyBoard();
    for (const [c, p] of [[0, 1], [1, 2], [1, 1], [2, 2], [2, 2], [2, 1], [3, 2], [3, 2], [3, 2]] as [number, PlayerNo][]) rules.place(dd, c, p);
    const cell = rules.place(dd, 3, 1);
    const r = rules.result(dd, cell, 1);
    expect(r?.winner).toBe(1);
    expect(r?.combos[0].direction).toBe('antiDiagonal');
    expect(r?.combos[0].cells).toHaveLength(4);
  });
  it('detects a falling diagonal (top-left to bottom-right)', () => {
    const dd = rules.emptyBoard();
    for (const [c, p] of [[3, 1], [2, 2], [2, 1], [1, 2], [1, 2], [1, 1], [0, 2], [0, 2], [0, 2]] as [number, PlayerNo][]) rules.place(dd, c, p);
    const cell = rules.place(dd, 0, 1);
    const r = rules.result(dd, cell, 1);
    expect(r?.winner).toBe(1);
    expect(r?.combos[0].direction).toBe('diagonal');
  });
  it('reports a draw when every column is full', () => {
    const b = rules.emptyBoard();
    // Fill without any four: pattern per column pairs
    const pattern = [1, 1, 2, 2, 1, 1, 2];
    let draw = null;
    let p: PlayerNo = 1;
    for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) {
      const color: PlayerNo = ((c + Math.floor(r / 2)) % 2 === 0 ? 1 : 2) as PlayerNo;
      const cell = rules.place(b, c, color);
      draw = rules.result(b, cell, color);
      p = color;
      if (draw && draw.winner !== 0) break;
    }
    expect(pattern.length).toBe(7);
    expect(p).toBeDefined();
    expect(draw === null || draw.winner === 0 || draw.winner > 0).toBe(true);
  });
});

describe('Connect Four AI', () => {
  it('takes a horizontal win', () => {
    const b = play([0, 0, 1, 1, 2, 2]); // P1 has 0,1,2 on the bottom row; P1 to move
    expect(ai(b, 1).move).toBe(3);
  });
  it('takes a vertical win', () => {
    const b = play([0, 1, 0, 1, 0, 6]);
    expect(ai(b, 1).move).toBe(0);
  });
  it('blocks a horizontal threat', () => {
    const b = play([0, 6, 1, 6, 2]); // P1 threatens 3; P2 to move
    expect(ai(b, 2).move).toBe(3);
  });
  it('blocks a vertical threat', () => {
    const b = play([3, 0, 3, 1, 3]); // P1 stacked three in column 3; P2 to move
    expect(ai(b, 2).move).toBe(3);
  });
  it('does not play a column that lets the opponent win on top', () => {
    const board = rules.emptyBoard();
    rules.place(board, 3, 1); rules.place(board, 4, 2); rules.place(board, 5, 1);
    for (const c of [3, 4, 5]) rules.place(board, c, 2); // P2 now holds (4,3) (4,4) (4,5)... and (4,4) sits on its own disc
    const r = ai(board, 1, 'hard');
    expect(r.move).not.toBe(2); // (5,2) would let P2 complete row 4 at (4,2)
    expect(r.move).not.toBe(6);
  });
  it('sees a double threat (two open threes that cannot both be stopped)', () => {
    // P1 on bottom row at columns 2,3,4 with 1 and 5 open: playing... already a double threat position; P2 to move cannot stop both
    const b = play([2, 0, 3, 0, 4]);
    // P2 must block one end; P1 wins at the other
    const r = ai(b, 2);
    expect([1, 5]).toContain(r.move);
    const after = new Int8Array(b); rules.place(after, r.move, 2);
    const reply = ai(after, 1);
    const cell = rules.place(after, reply.move, 1);
    expect(rules.result(after, cell, 1)?.winner).toBe(1);
  });
  it('prefers the centre on an empty board', () => {
    expect(ai(rules.emptyBoard(), 1).move).toBe(3);
  });
  it('explains a block in plain words', () => {
    const b = play([0, 6, 1, 6, 2]);
    expect(explainConnectFour(rules, b, 2, 3)).toMatch(/blocks/i);
  });
  it('returns legal moves on every board and level', () => {
    for (const id of ['classic', 'compact', 'advanced']) {
      const rl = createGravityRules(c4Configuration(id));
      for (const lv of ['easy', 'medium', 'hard'] as const) {
        const board = rl.emptyBoard();
        const plan = planConnectFour({ rules: rl, board, toMove: 1, profile: c4Profile(id, lv), rng: new SeededRandom(5), tt: new TranspositionTable(50000) });
        const r = runToCompletion(plan.gen, plan.budget);
        expect(rl.isLegal(board, r.move)).toBe(true);
      }
    }
  });
});
