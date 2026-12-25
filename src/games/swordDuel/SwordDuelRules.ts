import type { GameRules, PlayerId } from '../shared/core/GameTypes';
import type { SwordState } from './SwordDuelTypes';

export const otherPlayer = (p: PlayerId): PlayerId => (p === 'p1' ? 'p2' : 'p1');

/** Rounds are decided in the engine; the rules pass on the session's overtime flag (sudden death: first damage is final). */
export function createSwordRules(): GameRules<SwordState> {
  return { evaluate(state, ctx) { (state as SwordState).suddenDeath = ctx.overtime; return null; } };
}
