import type { SeededRandom } from '../shared/ai/SeededRandom';
import type { AIPlan, DifficultyProfile } from '../shared/strategyAI/AIPlan';
import type { SearchResult } from '../shared/strategyAI/Negamax';
import type { TranspositionTable } from '../shared/strategyAI/TranspositionTable';
import { planWindowMove } from '../shared/strategyAI/WindowAI';
import { explainWindowMove } from '../shared/strategyAI/WindowExplain';
import type { WindowEvalOptions } from '../shared/strategyAI/WindowSearchGame';
import type { BoardRules, PlayerNo } from '../shared/turnBased/BoardTypes';

/** Window counts weighted by how close each is to four (or five), a preference for the middle columns, and a bonus for threats that can be played right now. */
export function c4Eval(rules: BoardRules): WindowEvalOptions {
  const { width: w, height: h, winLength: k } = rules.config;
  const cw = new Float32Array(w * h);
  const cx = (w - 1) / 2;
  for (let i = 0; i < cw.length; i++) cw[i] = 1.4 - 0.45 * Math.abs((i % w) - cx);
  const weight = [0]; for (let n = 1; n <= k; n++) weight.push(Math.pow(4, n - 1));
  return { windowWeight: weight, cellWeight: cw, playableThreat: Math.pow(4, k - 2) / 2, moveLimit: 0 };
}

export function planConnectFour(a: { rules: BoardRules; board: Readonly<Int8Array>; toMove: PlayerNo; profile: DifficultyProfile; rng: SeededRandom; tt: TranspositionTable }): AIPlan {
  return planWindowMove({ ...a, evalOptions: c4Eval(a.rules) });
}

export const explainConnectFour = (rules: BoardRules, board: Readonly<Int8Array>, player: PlayerNo, move: number, search?: SearchResult): string =>
  explainWindowMove(rules, board, player, move, c4Eval(rules), search);
