import type { EngineContext } from '../shared/core/GameTypes';
import { clamp } from '../shared/physics/Vector2';

type Sink = Pick<EngineContext<never>, 'sound' | 'haptic'>;

export const impactStrength = (speed: number, maxSpeed: number): number => clamp(speed / Math.max(1, maxSpeed), 0, 1);

export function strikerHitFeedback(ctx: Sink, speed: number, maxSpeed: number): void {
  const v = impactStrength(speed, maxSpeed);
  ctx.sound('hockeyStriker', v);
  ctx.haptic(v > 0.55 ? 'heavy' : v > 0.25 ? 'medium' : 'light');
}

export const wallHitFeedback = (ctx: Sink, speed: number, maxSpeed: number): void => ctx.sound('hockeyWall', impactStrength(speed, maxSpeed));
export const postHitFeedback = (ctx: Sink, speed: number, maxSpeed: number): void => ctx.sound('hockeyPost', impactStrength(speed, maxSpeed));

export function goalFeedback(ctx: Sink): void {
  ctx.sound('hockeyGoal', 1);
  ctx.haptic('heavy');
}
