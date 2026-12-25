import type { ReplayRecord } from '../../../stores/useBoardGameStore';
import { createFreePlacementRules, createGravityRules } from './BoardRulesImpl';
import type { BoardRules, PlayerNo } from './BoardTypes';

export const rulesForReplay = (r: ReplayRecord): BoardRules => {
  const config = { width: r.width, height: r.height, winLength: r.winLength, gravity: r.gravity, exact: r.exact };
  return r.gravity ? createGravityRules(config) : createFreePlacementRules(config);
};

export type ReplayStep = { board: Int8Array; player: PlayerNo; cell: number; move: number };

/**
 * Every position of one round, rebuilt from the stored moves. Nothing here touches a live match: replaying only reads the record,
 * so reviewing a game can never change its result or statistics.
 */
export function replayFrames(record: ReplayRecord, roundIndex: number): { rules: BoardRules; start: Int8Array; steps: ReplayStep[] } | null {
  const round = record.rounds[roundIndex];
  if (!round) return null;
  const rules = rulesForReplay(record);
  const board = rules.emptyBoard();
  const steps: ReplayStep[] = [];
  for (const [player, move] of round.moves) {
    if (!rules.isLegal(board, move)) return null; // a damaged record is refused rather than half-shown
    const cell = rules.place(board, move, player);
    steps.push({ board: new Int8Array(board), player, cell, move });
  }
  return { rules, start: rules.emptyBoard(), steps };
}
