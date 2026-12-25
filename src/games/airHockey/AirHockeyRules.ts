import type { GameRules, PlayerId, RoundOutcome } from '../shared/core/GameTypes';
import type { AirHockeyState } from './AirHockeyTypes';

export const otherPlayer = (p: PlayerId): PlayerId => (p === 'p1' ? 'p2' : 'p1');

/**
 * A round ends when someone reaches the goal target, or in overtime (the level-at-full-time sudden-death period)
 * on the first goal. Running out of regulation time is handled by the session: the leader wins, and a level round
 * goes to overtime and then, if still level, ends as a draw.
 */
export function createAirHockeyRules(): GameRules<AirHockeyState> {
  return {
    evaluate(state, ctx): RoundOutcome | null {
      const [a, b] = ctx.scores;
      if (Math.max(a, b) >= state.settings.targetGoals && a !== b) return { winner: a > b ? 'p1' : 'p2', reason: 'score' };
      if (ctx.overtime && a !== b) return { winner: a > b ? 'p1' : 'p2', reason: 'overtime' };
      return null;
    },
  };
}
