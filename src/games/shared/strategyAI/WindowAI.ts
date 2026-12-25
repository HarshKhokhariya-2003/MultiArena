import type { SeededRandom } from '../ai/SeededRandom';
import type { BoardRules, PlayerNo } from '../turnBased/BoardTypes';
import { otherNo } from '../turnBased/BoardTypes';
import type { AIMove, AIPlan, DifficultyProfile } from './AIPlan';
import { iterativeDeepening } from './Negamax';
import { SearchBudget } from './SearchBudget';
import type { TranspositionTable } from './TranspositionTable';
import { WindowSearchGame, type WindowEvalOptions } from './WindowSearchGame';

export type WindowPlanArgs = {
  rules: BoardRules;
  board: Readonly<Int8Array>;
  toMove: PlayerNo;
  profile: DifficultyProfile;
  rng: SeededRandom;
  evalOptions: WindowEvalOptions;
  tt?: TranspositionTable | null;
  now?: () => number;
};

/** Moves that win at once for `player` on this board (gravity respected). */
export function immediateWins(rules: BoardRules, board: Readonly<Int8Array>, player: PlayerNo, evalOptions: WindowEvalOptions): number[] {
  const g = new WindowSearchGame(rules, board, player, evalOptions);
  return rules.legalMoves(board).filter(m => g.winsNow(m));
}

/**
 * Choose a move for Tic Tac Toe or Connect Four: take a win, stop a loss, otherwise search (or, on easy, play at random).
 * Returned as a plan so the caller can run it a few milliseconds per frame and cancel it.
 */
export function planWindowMove(a: WindowPlanArgs): AIPlan {
  const { rules, board, toMove, profile, rng, evalOptions } = a;
  const budget = new SearchBudget(profile.budget, a.now);
  function* run(): Generator<void, AIMove> {
    const legal = rules.legalMoves(board);
    if (legal.length === 0) return { move: -1, kind: 'random' };
    const wins = immediateWins(rules, board, toMove, evalOptions);
    if (wins.length > 0 && rng.chance(profile.winChance)) return { move: wins[Math.floor(rng.next() * wins.length)], kind: 'win' };
    const losses = immediateWins(rules, board, otherNo(toMove), evalOptions).filter(m => legal.includes(m));
    if (losses.length > 0 && rng.chance(profile.blockChance)) return { move: losses[0], kind: 'block' };
    if (!profile.useSearch) return { move: legal[Math.floor(rng.next() * legal.length)], kind: 'random' };
    const g = new WindowSearchGame(rules, board, toMove, evalOptions);
    const res = yield* iterativeDeepening(g, budget, { maxDepth: profile.budget.maxDepth, tt: a.tt ?? null, random: profile.randomTies ? rng : null, fallback: legal[0] });
    let move = res.move;
    let kind: AIMove['kind'] = 'search';
    if (profile.mistakeRate > 0 && wins.length === 0 && losses.length === 0 && res.ranked.length > 1 && rng.chance(profile.mistakeRate)) {
      const pool = res.ranked.slice(1, Math.max(2, profile.mistakeTop));
      move = pool[Math.floor(rng.next() * pool.length)].move;
      kind = 'mistake';
    }
    return { move, kind, search: res };
  }
  return { gen: run(), budget };
}
