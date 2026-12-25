import type { EngineContext } from '../shared/core/GameTypes';
import type { CarUnit, RacingState } from './RacingCarsTypes';

type Sink = Pick<EngineContext<never>, 'sound' | 'haptic' | 'loop'>;
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

export const GEARS = 5;

/** Engine speed (0..1) for a road speed: a rising sawtooth inside each of five gears, so it drops at every shift. */
export function rpmFor(forward: number, topSpeed: number, throttle: number): { rpm: number; gear: number } {
  const ratio = clamp(Math.abs(forward) / topSpeed, 0, 1);
  const pos = ratio * GEARS;
  const gear = Math.min(GEARS - 1, Math.floor(pos));
  const frac = Math.min(1, pos - gear);
  const rpm = 0.14 + 0.86 * (0.28 + 0.72 * frac) * (0.5 + 0.5 * throttle);
  return { rpm: clamp(rpm, 0, 1), gear };
}

/** Which car's engine is heard: the human in single player; in two-player the faster of the two. */
function driver(s: RacingState): CarUnit {
  const a = s.cars.p1;
  const b = s.cars.p2;
  if (!s.settings.local || !b.active) return a;
  return b.speed > a.speed ? b : a;
}

/**
 * Engine and tyre sound. Two looping engine samples (low and high) are cross-faded by smoothed engine speed and throttle,
 * and their pitch moves slightly with it. Tyre squeal fades in only above a slip threshold (or a hard brake), never in
 * ordinary cornering. All gains move through first-order smoothing, so levels never jump.
 */
export function updateRacingAudio(ctx: Sink, s: RacingState, dt: number, live: boolean): void {
  const a = s.audio;
  if (!live) {
    ctx.loop('engLow', false); ctx.loop('engHigh', false); ctx.loop('skid', false);
    return;
  }
  const d = driver(s);
  const top = d.spec.vmax * (1 + d.spec.nitroSpeed * d.nitroLevel);
  const target = rpmFor(d.forward, top, d.throttle);
  const k = 1 - Math.exp(-(target.gear < a.gear ? 20 : 7) * dt);
  a.rpm += (target.rpm - a.rpm) * k;
  a.gear = target.gear;
  a.throttle += (d.throttle - a.throttle) * (1 - Math.exp(-8 * dt));
  const low = clamp((1 - a.rpm) * (0.55 + 0.45 * a.throttle) + 0.12, 0, 1);
  const high = clamp(a.rpm * (0.35 + 0.65 * a.throttle), 0, 1);
  ctx.loop('engLow', true, low, 0.82 + a.rpm * 0.5);
  ctx.loop('engHigh', true, high, 0.8 + a.rpm * 0.55);

  let slip = 0;
  for (const c of [s.cars.p1, s.cars.p2]) if (c.active && c.speed > 40) slip = Math.max(slip, c.slip);
  a.slip += (slip - a.slip) * (1 - Math.exp(-(slip > a.slip ? 14 : 6) * dt));
  if (a.slip > 0.06) ctx.loop('skid', true, clamp(a.slip * 0.85, 0, 0.85)); else ctx.loop('skid', false);
}

/** One-shot sounds, called from the engine when something happens. Cooldowns live in SoundIds so nothing machine-guns. */
export const crashFeedback = (ctx: Sink, impact: number): void => { ctx.sound('carCrash', clamp(impact / 200, 0.15, 1)); ctx.haptic(impact > 120 ? 'heavy' : impact > 60 ? 'medium' : 'light'); };
export const nitroFeedback = (ctx: Sink): void => { ctx.sound('nitro', 1); ctx.haptic('medium'); };
export const lapFeedback = (ctx: Sink): void => { ctx.sound('lapDone', 1); };
export const finishFeedback = (ctx: Sink): void => { ctx.sound('raceWin', 1); ctx.haptic('heavy'); };
export const brakeFeedback = (ctx: Sink, speed: number): void => ctx.sound('brake', clamp((speed - 90) / 200, 0.15, 0.5));
