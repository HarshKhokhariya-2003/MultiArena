import type { EngineContext } from '../shared/core/GameTypes';
import type { FoodKind } from './SnakeBattleConfig';

type Sink = Pick<EngineContext<never>, 'sound' | 'haptic'>;

/** Rapid eating is limited by the sound cooldowns in SoundIds; rare food and power-ups have their own sounds. */
export const eatFeedback = (ctx: Sink, kind: FoodKind): void => {
  ctx.sound(kind === 'crystal' || kind === 'golden' ? 'snakeRare' : 'snakeEat', 1);
  ctx.haptic('light');
};
export const powerFeedback = (ctx: Sink): void => { ctx.sound('snakePower', 1); ctx.haptic('medium'); };
export const boostFeedback = (ctx: Sink): void => ctx.sound('snakeBoost', 0.8);
export const shieldFeedback = (ctx: Sink): void => { ctx.sound('snakeShield', 1); ctx.haptic('medium'); };
export const crashFeedback = (ctx: Sink): void => { ctx.sound('snakeCrash', 1); ctx.haptic('heavy'); };
