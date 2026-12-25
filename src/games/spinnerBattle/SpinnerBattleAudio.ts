import type { EngineContext } from '../shared/core/GameTypes';

type Sink = Pick<EngineContext<never>, 'sound' | 'haptic' | 'loop'>;

export const HEAVY_HIT_SPEED = 260;

export function hitFeedback(ctx: Sink, closing: number): void {
  const heavy = closing >= HEAVY_HIT_SPEED;
  ctx.sound(heavy ? 'spinHitHeavy' : 'spinHitLight', Math.min(1, closing / 500));
  ctx.haptic(heavy ? 'heavy' : 'light');
}
export const boostFeedback = (ctx: Sink): void => { ctx.sound('spinBoost', 1); ctx.haptic('medium'); };
export const ringOutFeedback = (ctx: Sink): void => { ctx.sound('ringOut', 1); ctx.haptic('heavy'); };
export const hum = (ctx: Sink, on: boolean): void => ctx.loop('spinHum', on, 1);
