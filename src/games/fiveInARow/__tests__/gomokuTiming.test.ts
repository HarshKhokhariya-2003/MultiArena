import { SeededRandom } from '../../shared/ai/SeededRandom';
import { createFreePlacementRules } from '../../shared/turnBased/BoardRulesImpl';
import { otherNo, type PlayerNo } from '../../shared/turnBased/BoardTypes';
import { runToCompletion, SearchTask } from '../../shared/strategyAI/SearchTask';
import { TranspositionTable } from '../../shared/strategyAI/TranspositionTable';
import { gomokuConfiguration, gomokuProfile } from '../GomokuConfig';
import { planGomoku } from '../GomokuSearch';

const rules = createFreePlacementRules(gomokuConfiguration('standard', 'freestyle'));
function plan(board: Int8Array, me: PlayerNo, level: 'easy' | 'medium' | 'hard', seed: number) {
  return planGomoku({ rules, board, toMove: me, profile: gomokuProfile(level), rng: new SeededRandom(seed), tt: new TranspositionTable(60000) });
}

/** A quiet middle-game position with no immediate tactics. */
function quietPosition(): Int8Array {
  const b = rules.emptyBoard();
  const stones: [number, number, PlayerNo][] = [[7, 7, 1], [7, 8, 2], [8, 9, 1], [6, 6, 2], [9, 6, 1], [5, 9, 2], [6, 10, 1], [8, 5, 2]];
  for (const [r, c, p] of stones) b[r * 15 + c] = p;
  return b;
}

/** Play `plies` moves of medium-vs-medium to reach a realistic middle game. */
export function middleGame(plies: number): Int8Array {
  const b = rules.emptyBoard();
  let p: PlayerNo = 1;
  for (let i = 0; i < plies; i++) {
    const pl = plan(b, p, 'medium', i + 1);
    const r = runToCompletion(pl.gen, pl.budget);
    const cell = rules.place(b, r.move, p);
    if (rules.result(b, cell, p)) break;
    p = otherNo(p);
  }
  return b;
}

describe('Gomoku search timing', () => {
  it('hard search finishes within its budget and in small slices', () => {
    const b = quietPosition();
    const pl = plan(b, 1, 'hard', 9);
    const task = new SearchTask(pl.gen, pl.budget);
    let slices = 0; let worst = 0;
    const t0 = Date.now();
    while (!task.step(5)) {
      slices++;
      worst = Math.max(worst, pl.budget.elapsedMs);
      if (Date.now() - t0 > 5000) break;
    }
    const r = task.result;
    expect(r).not.toBeNull();
    expect(rules.isLegal(b, (r as { move: number }).move)).toBe(true);
    console.log(`gomoku hard: slices=${slices} totalMs=${Date.now() - t0} searchMs=${pl.budget.spentMs.toFixed(0)} nodes=${pl.budget.nodes} depth=${r?.search?.depth} score=${r?.search?.score} interrupted=${r?.search?.interrupted} kind=${r?.kind}`);
    expect(Date.now() - t0).toBeLessThan(2500);
  });
  it('medium search is quick', () => {
    const b = quietPosition();
    const pl = plan(b, 1, 'medium', 4);
    const t0 = Date.now();
    const r = runToCompletion(pl.gen, pl.budget);
    console.log(`gomoku medium: totalMs=${Date.now() - t0} nodes=${pl.budget.nodes} depth=${r.search?.depth} score=${r.search?.score}`);
    expect(rules.isLegal(b, r.move)).toBe(true);
    expect(Date.now() - t0).toBeLessThan(1500);
  });
});
