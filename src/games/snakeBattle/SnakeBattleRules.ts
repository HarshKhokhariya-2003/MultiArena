import type { GameRules } from '../shared/core/GameTypes';
import type { SnakeState } from './SnakeBattleTypes';

/**
 * Eliminations are decided in the engine (they depend on collisions). The rules object handles the overtime that
 * follows a level time-up: the sudden-death flag is copied into the state, and the first snake to score ahead wins.
 * A timed round that ends level and stays level through overtime is a draw.
 */
export function createSnakeRules(): GameRules<SnakeState> {
  return {
    evaluate(state, ctx) {
      (state as SnakeState).suddenDeath = ctx.overtime;
      if (ctx.overtime && ctx.scores[0] !== ctx.scores[1]) return { winner: ctx.scores[0] > ctx.scores[1] ? 'p1' : 'p2', reason: 'overtime' };
      return null;
    },
  };
}
