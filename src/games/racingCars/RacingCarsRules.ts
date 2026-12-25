import type { GameRules } from '../shared/core/GameTypes';
import type { RacingState } from './RacingCarsTypes';

/** A race has no clock-based winner; the engine ends it when cars finish. Nothing for the session to decide. */
export function createRacingRules(): GameRules<RacingState> {
  return { evaluate: () => null };
}
