import type { GameRules, PlayerId, RoundOutcome } from '../shared/core/GameTypes';
import type { PingPongSettings } from './PingPongConfig';
import type { PingPongState } from './PingPongTypes';

/** The round winner for the given scores, or null while the round is still open. */
export function roundWinner(scores: readonly [number, number], targetScore: number, winByTwo: boolean): PlayerId | null {
  const [a, b] = scores;
  const top = Math.max(a, b);
  if (top < targetScore) return null;
  if (winByTwo && Math.abs(a - b) < 2) return null;
  if (a === b) return null;
  return a > b ? 'p1' : 'p2';
}

export const otherPlayer = (p: PlayerId): PlayerId => (p === 'p1' ? 'p2' : 'p1');

export function createPingPongRules(): GameRules<PingPongState> {
  return {
    evaluate(state, ctx): RoundOutcome | null {
      const s: PingPongSettings = state.settings;
      const w = roundWinner(ctx.scores, s.targetScore, s.winByTwo);
      return w ? { winner: w, reason: 'score' } : null;
    },
  };
}
