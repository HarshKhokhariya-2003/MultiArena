import { SeededRandom } from '../../shared/ai/SeededRandom';
import { createFreePlacementRules } from '../../shared/turnBased/BoardRulesImpl';
import { otherNo, type PlayerNo } from '../../shared/turnBased/BoardTypes';
import { runToCompletion } from '../../shared/strategyAI/SearchTask';
import { TranspositionTable } from '../../shared/strategyAI/TranspositionTable';
import { explainTicTacToe, planTicTacToe } from '../TicTacToeAI';
import { tttConfiguration, tttProfile } from '../TicTacToeConfig';

const rules3 = createFreePlacementRules(tttConfiguration('classic'));

function aiMove(rules = rules3, board: Int8Array, toMove: PlayerNo, level: 'easy' | 'medium' | 'hard', seed = 1, boardId = 'classic') {
  const plan = planTicTacToe({ rules, board, toMove, profile: tttProfile(boardId, level), rng: new SeededRandom(seed), tt: new TranspositionTable(50000) });
  return runToCompletion(plan.gen, plan.budget);
}
const b = (s: string): Int8Array => Int8Array.from(s.replace(/\s/g, '').split('').map(c => (c === 'X' ? 1 : c === 'O' ? 2 : 0)));

describe('Tic Tac Toe AI', () => {
  it('takes an immediate win', () => {
    const r = aiMove(rules3, b('XX. OO. ...'), 1, 'hard');
    expect(r.move).toBe(2);
    expect(r.kind).toBe('win');
  });
  it('blocks an immediate loss', () => {
    const r = aiMove(rules3, b('XX. .O. ...'), 2, 'hard');
    expect(r.move).toBe(2);
    expect(r.kind).toBe('block');
  });
  it('finds a fork', () => {
    // X: corners 0 and 8, O: centre -> X must not let O fork; O to move after X plays the opposite corner
    const r = aiMove(rules3, b('X.. .O. ..X'), 2, 'hard');
    expect([1, 3, 5, 7]).toContain(r.move); // an edge, never a corner, or O loses
  });
  it('creates a double threat when one exists, and explains it', () => {
    const board = b('.X. XO. ..O');
    const r = aiMove(rules3, board, 1, 'hard');
    expect(r.move).toBe(0); // blocks O's diagonal and threatens both 2 and 6
    expect(explainTicTacToe(rules3, board, 1, r.move, r.search)).toMatch(/double threat|blocks/);
  });
  it('plays to a draw from an empty board on hard', () => {
    const r = aiMove(rules3, new Int8Array(9), 1, 'hard');
    expect(r.search?.interrupted).toBe(false);
    expect(r.search?.depth).toBe(9);
  });
  it('easy sometimes misses a block (it is beatable)', () => {
    let missed = 0;
    for (let s = 1; s <= 40; s++) if (aiMove(rules3, b('XX. .O. ...'), 2, 'easy', s).move !== 2) missed++;
    expect(missed).toBeGreaterThan(5);
  });
  it('returns a legal move on every board size and level', () => {
    for (const id of ['classic', 'advanced', 'expert']) {
      const rules = createFreePlacementRules(tttConfiguration(id));
      for (const lv of ['easy', 'medium', 'hard'] as const) {
        const board = rules.emptyBoard();
        const r = aiMove(rules, board, 1, lv, 3, id);
        expect(rules.isLegal(board, r.move)).toBe(true);
      }
    }
  });
});

describe('Tic Tac Toe Hard never loses (exhaustive)', () => {
  // Every possible sequence of opponent moves against Hard, with Hard playing either side.
  const hardProfile = tttProfile('classic', 'hard');
  function hardReply(board: Int8Array, me: PlayerNo): number {
    const plan = planTicTacToe({ rules: rules3, board, toMove: me, profile: { ...hardProfile, randomTies: false, minThinkSec: 0 }, rng: new SeededRandom(7), tt: new TranspositionTable(50000) });
    return runToCompletion(plan.gen, plan.budget).move;
  }
  let games = 0; let hardLosses = 0;
  function explore(board: Int8Array, toMove: PlayerNo, hardIs: PlayerNo, last: number): void {
    if (last >= 0) {
      const res = rules3.result(board, last, otherNo(toMove));
      if (res) { games++; if (res.winner !== 0 && res.winner !== hardIs) hardLosses++; return; }
    }
    if (toMove === hardIs) {
      const m = hardReply(board, hardIs);
      rules3.place(board, m, toMove); explore(board, otherNo(toMove), hardIs, m); rules3.remove(board, m);
    } else {
      for (const m of rules3.legalMoves(board)) { rules3.place(board, m, toMove); explore(board, otherNo(toMove), hardIs, m); rules3.remove(board, m); }
    }
  }
  it('as first player', () => { games = 0; hardLosses = 0; explore(new Int8Array(9), 1, 1, -1); expect(games).toBeGreaterThan(50); expect(hardLosses).toBe(0); });
  it('as second player', () => { games = 0; hardLosses = 0; explore(new Int8Array(9), 1, 2, -1); expect(games).toBeGreaterThan(100); expect(hardLosses).toBe(0); });
});
