import type { PlayerId } from '../core/GameTypes';
import type { RoundRecord } from './RoundManager';

export type MatchResult = {
  sessionId: string;
  winner: PlayerId | 'draw';
  /** Total points scored across all rounds. */
  totalScores: readonly [number, number];
  roundsWon: readonly [number, number];
  rounds: readonly RoundRecord[];
  durationSec: number;
  reason: 'score' | 'rounds' | 'time' | 'forfeit';
  /** Game-specific statistics (see GameModule.getStats). */
  stats: Readonly<Record<string, number>>;
};

export function buildMatchResult(args: {
  sessionId: string;
  winner: PlayerId | 'draw';
  rounds: readonly RoundRecord[];
  roundsWon: readonly [number, number];
  durationSec: number;
  reason?: MatchResult['reason'];
  stats?: Record<string, number>;
}): MatchResult {
  const total: [number, number] = [0, 0];
  for (const r of args.rounds) { total[0] += r.scores[0]; total[1] += r.scores[1]; }
  return {
    sessionId: args.sessionId,
    winner: args.winner,
    totalScores: total,
    roundsWon: args.roundsWon,
    rounds: args.rounds,
    durationSec: args.durationSec,
    reason: args.reason ?? (args.rounds.length > 1 ? 'rounds' : 'score'),
    stats: args.stats ?? {},
  };
}
