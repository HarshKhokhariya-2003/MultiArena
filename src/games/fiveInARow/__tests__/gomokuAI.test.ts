import { SeededRandom } from '../../shared/ai/SeededRandom';
import { createFreePlacementRules } from '../../shared/turnBased/BoardRulesImpl';
import type { PlayerNo } from '../../shared/turnBased/BoardTypes';
import { runToCompletion } from '../../shared/strategyAI/SearchTask';
import { TranspositionTable } from '../../shared/strategyAI/TranspositionTable';
import { gomokuConfiguration, gomokuProfile } from '../GomokuConfig';
import { explainGomoku, planGomoku } from '../GomokuSearch';

const W = 15;
const free = createFreePlacementRules(gomokuConfiguration('standard', 'freestyle'));
const exactRules = createFreePlacementRules(gomokuConfiguration('standard', 'exact'));
const at = (r: number, c: number): number => r * W + c;
function board(stones: [number, number, PlayerNo][]): Int8Array { const b = new Int8Array(W * W); for (const [r, c, p] of stones) b[at(r, c)] = p; return b; }
function ai(b: Int8Array, me: PlayerNo, level: 'easy' | 'medium' | 'hard' = 'hard', rules = free, seed = 3) {
  const plan = planGomoku({ rules, board: b, toMove: me, profile: gomokuProfile(level), rng: new SeededRandom(seed), tt: new TranspositionTable(50000) });
  return runToCompletion(plan.gen, plan.budget);
}

describe('Gomoku AI tactics', () => {
  it('opens in the middle', () => { expect(ai(new Int8Array(W * W), 1).move).toBeGreaterThanOrEqual(at(6, 6)); });
  it('completes five', () => {
    const b = board([[7, 3, 1], [7, 4, 1], [7, 5, 1], [7, 6, 1], [8, 3, 2], [8, 4, 2], [9, 9, 2]]);
    const r = ai(b, 1);
    expect([at(7, 2), at(7, 7)]).toContain(r.move);
    expect(r.kind).toBe('win');
  });
  it('blocks a closed four', () => {
    const b = board([[7, 3, 2], [7, 4, 2], [7, 5, 2], [7, 6, 2], [7, 2, 1], [8, 4, 1], [9, 9, 1]]);
    expect(ai(b, 1).move).toBe(at(7, 7));
  });
  it('blocks a broken four', () => {
    const b = board([[7, 3, 2], [7, 4, 2], [7, 6, 2], [7, 7, 2], [8, 4, 1], [6, 5, 1], [9, 9, 1]]);
    expect(ai(b, 1).move).toBe(at(7, 5));
  });
  it('answers an open three on a side that stops it becoming an open four', () => {
    const b = board([[7, 5, 2], [7, 6, 2], [7, 7, 2], [8, 6, 1], [9, 6, 1]]);
    const r = ai(b, 1);
    expect([at(7, 4), at(7, 8)]).toContain(r.move);
  });
  it('makes an open four when it can', () => {
    const b = board([[7, 5, 1], [7, 6, 1], [7, 7, 1], [9, 5, 2], [9, 6, 2], [3, 3, 2]]);
    const r = ai(b, 1);
    expect([at(7, 4), at(7, 8)]).toContain(r.move);
  });
  it('plays a four-three when available', () => {
    const b = board([[7, 4, 1], [7, 5, 1], [7, 6, 1], [5, 7, 1], [6, 7, 1], [7, 3, 2], [3, 3, 2], [3, 5, 2]]);
    const r = ai(b, 1);
    expect(r.move).toBe(at(7, 7));
  });
  it('works at the board edge', () => {
    const b = board([[0, 0, 1], [0, 1, 1], [0, 2, 1], [0, 3, 1], [1, 1, 2], [2, 2, 2], [3, 3, 2]]);
    expect(ai(b, 1).move).toBe(at(0, 4));
  });
  it('exact five: does not treat an overline as a win to complete or to fear', () => {
    // O has five-in-row potential only as an overline: XXXXX_ then a stone would make six
    const b = board([[7, 3, 2], [7, 4, 2], [7, 5, 2], [7, 6, 2], [7, 7, 2], [10, 10, 1]]);
    // five already exists (not a legal reachable state) -- instead: O has 2 3 4 5 and 7: filling 6 makes SIX 2..7 -> not a win in exact
    const c = board([[7, 2, 2], [7, 3, 2], [7, 4, 2], [7, 5, 2], [7, 7, 2], [10, 10, 1], [10, 11, 1]]);
    expect(b[at(7, 3)]).toBe(2);
    const exactMove = ai(c, 2, 'hard', exactRules);
    // For O in exact mode, (7,6) makes SIX (2..7): not a win. (7,1) makes five exactly (1..5) -> a win.
    expect(exactMove.move).toBe(at(7, 1));
    const freeMove = ai(c, 2, 'hard', free);
    expect([at(7, 6), at(7, 1)]).toContain(freeMove.move);
  });
  it('explains moves from real patterns', () => {
    const b = board([[7, 3, 2], [7, 4, 2], [7, 5, 2], [7, 6, 2], [7, 2, 1], [8, 4, 1]]);
    expect(explainGomoku(free, b, 1, at(7, 7))).toMatch(/one move from five|blocks/i);
  });
  it('every level returns a legal move', () => {
    const b = board([[7, 7, 1], [7, 8, 2], [8, 7, 1]]);
    for (const lv of ['easy', 'medium', 'hard'] as const) expect(free.isLegal(b, ai(b, 2, lv).move)).toBe(true);
  });
});
