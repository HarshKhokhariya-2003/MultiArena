import type { GameRules, PlayerId } from '../shared/core/GameTypes';
import type { SpinnerState } from './SpinnerBattleTypes';

export const otherPlayer = (p: PlayerId): PlayerId => (p === 'p1' ? 'p2' : 'p1');

/**
 * Rounds are decided inside the engine (ring-out, spin-out, time-up by remaining energy), because the decision needs
 * the physics state. The rules object only tells the engine when the session's sudden-death overtime is running.
 */
export function createSpinnerRules(): GameRules<SpinnerState> {
  return {
    evaluate(state, ctx) {
      (state as SpinnerState).suddenDeath = ctx.overtime;
      return null;
    },
  };
}
