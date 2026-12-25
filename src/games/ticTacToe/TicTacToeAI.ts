import type { SeededRandom } from '../shared/ai/SeededRandom';
import type { AIPlan, DifficultyProfile } from '../shared/strategyAI/AIPlan';
import type { TranspositionTable } from '../shared/strategyAI/TranspositionTable';
import { explainWindowMove } from '../shared/strategyAI/WindowExplain';
import { planWindowMove } from '../shared/strategyAI/WindowAI';
import type { WindowEvalOptions } from '../shared/strategyAI/WindowSearchGame';
import type { BoardRules, PlayerNo } from '../shared/turnBased/BoardTypes';
import type { SearchResult } from '../shared/strategyAI/Negamax';

/** Evaluation: every winning window counts for the side that owns it alone, with a small pull towards the centre. */
export function tttEval(rules: BoardRules): WindowEvalOptions {
  const { width: w, height: h, winLength: k } = rules.config;
  const cw = new Float32Array(w * h);
  const cx = (w - 1) / 2; const cy = (h - 1) / 2;
  for (let i = 0; i < cw.length; i++) cw[i] = 0.6 - 0.2 * Math.hypot(Math.floor(i / w) - cy, (i % w) - cx);
  const weight = [0]; for (let n = 1; n <= k; n++) weight.push(Math.pow(6, n - 1));
  return { windowWeight: weight, cellWeight: cw, playableThreat: 0, moveLimit: 0 };
}

export function planTicTacToe(a: { rules: BoardRules; board: Readonly<Int8Array>; toMove: PlayerNo; profile: DifficultyProfile; rng: SeededRandom; tt: TranspositionTable }): AIPlan {
  return planWindowMove({ ...a, evalOptions: tttEval(a.rules) });
}

export const explainTicTacToe = (rules: BoardRules, board: Readonly<Int8Array>, player: PlayerNo, move: number, search?: SearchResult): string =>
  explainWindowMove(rules, board, player, move, tttEval(rules), search);
