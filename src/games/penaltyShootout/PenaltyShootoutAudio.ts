import type { EngineContext } from '../shared/core/GameTypes';
import type { ShotOutcome } from './PenaltyShootoutTypes';

type Sink = Pick<EngineContext<never>, 'sound' | 'haptic'>;
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

export function shotLaunchSound(ctx: Sink, power: number): void {
  if (power > 0.65) { ctx.sound('kickPower', 0.6 + power * 0.4); ctx.haptic('medium'); }
  else { ctx.sound('kick', 0.5 + power * 0.6); ctx.haptic('light'); }
}

/** Impact sounds scale with how hard the ball hit. */
export function impactSound(ctx: Sink, id: string, impact: number): void {
  const v = clamp(impact / 22, 0.15, 1);
  if (id === 'postL' || id === 'postR') { ctx.sound('goalPost', v); if (impact > 6) ctx.haptic('medium'); }
  else if (id === 'bar') { ctx.sound('crossbar', v); if (impact > 6) ctx.haptic('medium'); }
  else if (id.startsWith('kp-')) { ctx.sound('keeperSave', v); ctx.haptic('light'); }
  else if (id.startsWith('net')) ctx.sound('netHit', clamp(impact / 14, 0.2, 0.9));
  else if (id === 'ground' && impact > 2.5) ctx.sound('kick', clamp(impact / 40, 0.1, 0.4));
}

export function resultSound(ctx: Sink, outcome: ShotOutcome): void {
  if (outcome === 'goal' || outcome === 'target') { ctx.sound('goalCheer', 1); ctx.haptic('heavy'); }
  else if (outcome === 'save') { ctx.sound('keeperSave', 0.9); ctx.haptic('medium'); }
  else ctx.sound('missGroan', 0.8);
}

export const whistle = (ctx: Sink): void => ctx.sound('whistle', 0.8);
