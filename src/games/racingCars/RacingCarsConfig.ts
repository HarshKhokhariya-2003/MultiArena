import type { Difficulty, MatchOptions } from '../registry/gameTypes';
import type { GameConfiguration } from '../shared/core/GameTypes';
import { CAR_IDS, DEFAULT_CAR_P1, DEFAULT_CAR_P2, findCar, type CarModel } from './RacingCarsVehicles';
import { DEFAULT_TRACK, findTrackDef, TRACK_IDS } from './track/tracks';
import type { TrackDefinition } from './track/TrackDefinition';

export type RaceMode = 'quick' | 'trial' | 'championship';
export const RACE_MODES: readonly RaceMode[] = ['quick', 'trial', 'championship'];
export type CameraMode = 'follow' | 'shared';
export type ControlMode = 'buttons' | 'wheel';

/** Tunables for the vehicle model and the race. Speeds in units/s, accelerations in units/s^2, angles in radians. */
export const PHYS = {
  /** Acceleration used for tyre grip: lateral force limit = grip * surfaceGrip * G * axleLoad. */
  g: 260,
  slipScale: 0.14,
  maxSlip: 0.75,
  minSlipSpeed: 30,
  /** Rolling resistance and the extra off-road slowdown, per second of speed. */
  roll: 0.035,
  offroadDrag: 0.2,
  aero: 0.00035,
  yawDamp: 1.2,
  maxYaw: 3.6,
  throttleUp: 4.5, throttleDown: 8, brakeRate: 10,
  /** Weight transfer: height of the centre of mass (affects front/rear load under braking). */
  cgHeight: 6,
  drift: { speedMin: 60, steerMin: 0.25, brakeMin: 0.5, rateIn: 7, rateOut: 2.5, brakeShare: 0.4 },
  slide: { threshold: 0.35, loss: 1.1 },
  nitro: { capacity: 100, drain: 26, regen: 5, regenDelay: 1.5, minToStart: 20, lapBonus: 25, rampUp: 3, rampDown: 5 },
  /** Stuck recovery: seconds without moving before the car is put back on the road, and the time penalty. */
  recover: { stuckTime: 3, penalty: 4, speed: 8 },
  /** Collisions. */
  hit: { restitution: 0.28, maxDelta: 120, wallRestitution: 0.22, wallMaxDelta: 140, cooldown: 0.4, minSpeed: 22, wallScrape: 0.4 },
  kmh: 0.9,
  /** After the first car finishes the other has this long to finish before it is ranked on distance. */
  finishGrace: 7,
  resolveDelay: 1.4,
} as const;

export type RacingSettings = {
  mode: RaceMode;
  /** The mode actually played: time trial is single-player, so a two-player match falls back to a quick race. */
  effectiveMode: RaceMode;
  track: TrackDefinition;
  p1: CarModel; p2: CarModel;
  laps: number;
  camera: CameraMode;
  control: ControlMode;
  auto: boolean;
  zoom: number;
  steerSensitivity: number;
  controlSize: number;
  quality: 'auto' | 'low' | 'medium' | 'high';
  local: boolean;
};

const asMode = (v: unknown): RaceMode => (RACE_MODES as readonly unknown[]).includes(v) ? (v as RaceMode) : 'quick';

export function resolveRacingSettings(config: Pick<GameConfiguration, 'options' | 'mode'>): RacingSettings {
  const o = config.options;
  const mode = asMode(o.mode);
  const local = config.mode === 'local';
  const effectiveMode: RaceMode = mode === 'trial' && local ? 'quick' : mode;
  const rawLaps = typeof o.laps === 'number' && o.laps >= 1 && o.laps <= 8 ? Math.round(o.laps) : 3;
  const laps = effectiveMode === 'championship' ? Math.max(3, rawLaps) : rawLaps;
  const cam: CameraMode = local ? 'shared' : o.camera === 'shared' ? 'shared' : 'follow';
  const zoom = o.zoom === 'close' ? 1.25 : o.zoom === 'far' ? 0.8 : 1;
  const sens = o.sensitivity === 'low' ? 0.75 : o.sensitivity === 'high' ? 1.25 : 1;
  const size = o.controlSize === 'small' ? 0.85 : o.controlSize === 'large' ? 1.15 : 1;
  const q = o.quality === 'low' || o.quality === 'medium' || o.quality === 'high' ? o.quality : 'auto';
  return {
    mode, effectiveMode, track: findTrackDef(o.arena ?? DEFAULT_TRACK), p1: findCar(o.p1Character ?? DEFAULT_CAR_P1), p2: findCar(o.p2Character ?? DEFAULT_CAR_P2),
    laps, camera: cam, control: o.control === 'wheel' ? 'wheel' : 'buttons', auto: o.auto === 'on', zoom, steerSensitivity: sens, controlSize: size, quality: q, local,
  };
}

export function validateRacingOptions(options: MatchOptions): string | null {
  if (options.mode !== undefined && !(RACE_MODES as readonly unknown[]).includes(options.mode)) return 'Unknown race mode';
  for (const k of ['p1Character', 'p2Character'] as const) if (options[k] !== undefined && !CAR_IDS.includes(String(options[k]))) return 'Unknown car';
  if (options.arena !== undefined && !TRACK_IDS.includes(String(options.arena))) return 'Unknown track';
  const laps = options.laps;
  if (laps !== undefined && !(typeof laps === 'number' && laps >= 1 && laps <= 8)) return 'Laps must be between 1 and 8';
  return null;
}

export type RacingAIStyle = {
  /** Fraction of the planned corner speed it is willing to carry. Never above 1: it cannot out-drive the physics. */
  pace: number;
  /** Seconds the stick takes to react / decision interval (custom: racing needs faster steering updates than other games). */
  reaction: number;
  interval: number;
  /** Random steering wobble, 0..1 of full lock. */
  wobble: number;
  nitroSkill: number;
  overtakes: boolean;
  /** Extra metres of braking margin (multiplies planned deceleration distance). */
  brakeMargin: number;
  lookahead: number;
  recoverAfter: number;
};

export const RACING_AI_STYLE: Record<Difficulty, RacingAIStyle> = {
  easy: { pace: 0.7, reaction: 0.2, interval: 0.09, wobble: 0.07, nitroSkill: 0.1, overtakes: false, brakeMargin: 1.35, lookahead: 0.85, recoverAfter: 2.2 },
  medium: { pace: 0.86, reaction: 0.11, interval: 0.06, wobble: 0.03, nitroSkill: 0.5, overtakes: true, brakeMargin: 1.15, lookahead: 1, recoverAfter: 1.6 },
  hard: { pace: 0.97, reaction: 0.06, interval: 0.034, wobble: 0.008, nitroSkill: 0.9, overtakes: true, brakeMargin: 1.0, lookahead: 1.1, recoverAfter: 1.0 },
};
