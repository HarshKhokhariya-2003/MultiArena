import type { EngineContext } from '../shared/core/GameTypes';
import { clamp } from '../shared/physics/Vector2';

type Sink = Pick<EngineContext<never>, 'sound' | 'haptic'>;

/** Impact strength 0..1 from a speed relative to the game's top speed. */
export const impactStrength = (speed: number, maxSpeed: number): number => clamp(speed / Math.max(1, maxSpeed), 0, 1);

export function paddleHitFeedback(ctx: Sink, speed: number, maxSpeed: number): void {
  const v = impactStrength(speed, maxSpeed);
  ctx.sound('pingPaddle', v);
  ctx.haptic(v > 0.6 ? 'medium' : 'light');
}

export function wallBounceFeedback(ctx: Sink, speed: number, maxSpeed: number): void {
  ctx.sound('pingWall', impactStrength(speed, maxSpeed));
}

export const serveFeedback = (ctx: Sink): void => ctx.sound('pingServe', 0.8);

export function pointFeedback(ctx: Sink): void {
  ctx.sound('pingScore', 1);
  ctx.haptic('medium');
}
