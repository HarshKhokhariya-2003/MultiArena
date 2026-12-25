import type { GameRules, PlayerId } from '../shared/core/GameTypes';
import type { SumoState } from './SumoBattleTypes';

export const otherPlayer = (p: PlayerId): PlayerId => (p === 'p1' ? 'p2' : 'p1');

/** Rounds are decided in the engine (they need positions). The rules only pass on the session's overtime flag. */
export function createSumoRules(): GameRules<SumoState> {
  return { evaluate(state, ctx) { (state as SumoState).suddenDeath = ctx.overtime; return null; } };
}
