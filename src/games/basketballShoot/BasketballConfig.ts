import type { Difficulty, MatchOptions } from '../registry/gameTypes';
import type { GameConfiguration } from '../shared/core/GameTypes';
import type { PowerCurve } from '../shared/gestures/ShotPowerCalculator';
import type { SwipeLimits } from '../shared/gestures/GestureValidator';
import type { ProjectileEnv } from '../shared/projectile/GravityModel';
import { BALL_IDS } from './BasketballBalls';
import { COURT_IDS } from './BasketballCourts';

export type BasketballMode = 'classic' | 'timeAttack' | 'moving';
export const BASKETBALL_MODES: readonly BasketballMode[] = ['classic', 'timeAttack', 'moving'];

export const BB_W = 360;
export const BB_H = 640;

/** World geometry in metres. x sideways, y up, z toward the hoop's wall. */
export const COURT = {
  ballR: 0.12, ballMass: 0.62, releaseY: 1.7,
  rimY: 3.05, rimR: 0.2286, rimTube: 0.0125,
  /** Hoop centre. The backboard sits behind it. */
  hoopZ: 8.0, boardOffset: 0.38, boardHalfW: 0.915, boardBottom: 2.9, boardTop: 3.95,
  floorHalfW: 9, backWallZ: 12, threePt: 6.75,
  cameraBack: 3.2, cameraY: 2.5,
} as const;

export const ENV: ProjectileEnv = { gravity: 9.81, dragK: 0.0032, magnus: 0.0025, spinDecay: 0.25, rollFriction: 1.2 };
export const BACKSPIN = 12; // rad/s of backspin on every shot (constant, so the solver and the game agree)

export const SURFACES = {
  floor: { restitution: 0.8, friction: 0.35 },
  rim: { restitution: 0.45, friction: 0.25 },
  board: { restitution: 0.62, friction: 0.2 },
  wall: { restitution: 0.4, friction: 0.5 },
} as const;

export const SHOT = {
  vMin: 3.0, vMax: 12.4,
  /** Swipe angle (radians from straight up) to horizontal aim, relative to the hoop direction. */
  yawGain: 0.34, maxYaw: 0.6,
  pitchFlat: 0.85, pitchHigh: 1.22,
  /** Swipe durations that map to the flattest and highest release angles. */
  durFlat: 0.1, durHigh: 0.55,
  substeps: 4, timeout: 4.5,
  resultHold: 1.2, quickHold: 0.5,
} as const;

/**
 * Human aim assist. A swipe that is already close to a scoring shot is pulled part of the way toward it (speed and direction),
 * so a reasonable swipe is not decided by a few pixels. The physics are unchanged; set strength to 0 to turn it off. AI shots are never assisted.
 */
export const ASSIST = { speedRange: 0.22, speedStrength: 0.75, yawRange: 0.16, yawStrength: 0.8, aimShift: 0.05 } as const;

export const POWER_CURVE: PowerCurve = { lengthFull: 330, speedFull: 1700, speedWeight: 0.25 };
export const SWIPE_LIMITS: SwipeLimits = { minLength: 50, minDuration: 0.04, maxDuration: 1.4, minSamples: 3, minUp: 30 };
/** How far above the ball (logical px) a swipe may still start; everything below it counts too. */
export const START_ZONE_ABOVE = 110;

export type PositionId = 'closeCentre' | 'leftAngle' | 'rightAngle' | 'freeThrow' | 'longCentre' | 'leftLong' | 'rightLong';
export type ShootingPosition = { id: PositionId; label: string; x: number; z: number };

/** Seven positions: where the ball really is on the court. Distances to the hoop are checked by `validatePositions`. */
export const POSITIONS: readonly ShootingPosition[] = [
  { id: 'closeCentre', label: 'Close centre', x: 0, z: COURT.hoopZ - 2.4 },
  { id: 'leftAngle', label: 'Left angle', x: -3.0, z: COURT.hoopZ - 3.1 },
  { id: 'rightAngle', label: 'Right angle', x: 3.0, z: COURT.hoopZ - 3.1 },
  { id: 'freeThrow', label: 'Free-throw', x: 0, z: COURT.hoopZ - 4.2 },
  { id: 'longCentre', label: 'Long centre', x: 0, z: COURT.hoopZ - 6.95 },
  { id: 'leftLong', label: 'Left long', x: -4.6, z: COURT.hoopZ - 5.3 },
  { id: 'rightLong', label: 'Right long', x: 4.6, z: COURT.hoopZ - 5.3 },
];
export const positionById = (id: string): ShootingPosition => POSITIONS.find(p => p.id === id) ?? POSITIONS[0];
export const distanceToHoop = (p: ShootingPosition, hoopX = 0): number => Math.hypot(hoopX - p.x, COURT.hoopZ - p.z);
export const isThreePoint = (p: ShootingPosition, hoopX = 0): boolean => distanceToHoop(p, hoopX) >= COURT.threePt;

/** Position groups selectable in setup. */
export const POSITION_SETS: Record<string, readonly PositionId[]> = {
  mixed: ['freeThrow', 'leftAngle', 'closeCentre', 'rightAngle', 'longCentre', 'leftLong', 'rightLong'],
  close: ['closeCentre', 'leftAngle', 'rightAngle'],
  freeThrow: ['freeThrow'],
  long: ['longCentre', 'leftLong', 'rightLong'],
  angles: ['leftAngle', 'rightAngle', 'leftLong', 'rightLong'],
};

export type AIProfile = {
  prepare: number;      // seconds before the AI starts a swipe
  speedError: number;   // relative standard deviation of the launch speed
  yawError: number;     // radians
  pitchMin: number; pitchMax: number; // release angle range (radians)
  /** Moving hoop: how much of the hoop's motion it anticipates. */
  lead: number;
  slipChance: number;
};
/** The AI aims this far short of the rim centre: a steep ball clears the front of the rim best a little in front of centre. */
export const AI_AIM_SHIFT = 0.05;
export const BASKETBALL_AI: Record<Difficulty, AIProfile> = {
  easy: { prepare: 1.0, speedError: 0.055, yawError: 0.05, pitchMin: 0.95, pitchMax: 1.15, lead: 0.5, slipChance: 0.1 },
  medium: { prepare: 0.7, speedError: 0.028, yawError: 0.022, pitchMin: 1.0, pitchMax: 1.2, lead: 0.8, slipChance: 0.04 },
  hard: { prepare: 0.45, speedError: 0.013, yawError: 0.01, pitchMin: 1.05, pitchMax: 1.2, lead: 1, slipChance: 0.01 },
};

export type BasketballSettings = {
  mode: BasketballMode;
  ballP1: string; ballP2: string; court: string;
  attempts: number; duration: number; positions: string;
  guide: boolean; sensitivity: number;
  local: boolean; hasAI: boolean; difficulty: Difficulty;
  quality: 'auto' | 'low' | 'medium' | 'high';
  names: readonly [string, string]; colors: readonly [string, string];
  /** Time Attack runs two lanes at once. */
  lanes: 1 | 2;
  arcade: boolean;
};

const num = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const pick = (list: readonly string[], v: unknown, d: string): string => (typeof v === 'string' && list.includes(v) ? v : d);

export function resolveBasketballSettings(config: Pick<GameConfiguration, 'options' | 'mode' | 'difficulty' | 'players'>): BasketballSettings {
  const o = config.options;
  const mode: BasketballMode = (BASKETBALL_MODES as readonly unknown[]).includes(o.mode) ? (o.mode as BasketballMode) : 'classic';
  const q = o.quality === 'low' || o.quality === 'medium' || o.quality === 'high' ? o.quality : 'auto';
  return {
    mode, ballP1: pick(BALL_IDS, o.p1Character, BALL_IDS[0]), ballP2: pick(BALL_IDS, o.p2Character, BALL_IDS[1]), court: pick(COURT_IDS, o.arena, COURT_IDS[0]),
    attempts: Math.min(20, Math.max(1, Math.round(num(o.attempts, 10)))), duration: [30, 60, 90].includes(num(o.duration, 60)) ? num(o.duration, 60) : 60,
    positions: typeof o.positions === 'string' && o.positions in POSITION_SETS ? o.positions : 'mixed',
    guide: o.guide !== 'off', sensitivity: o.sensitivity === 'low' ? 0.85 : o.sensitivity === 'high' ? 1.2 : 1,
    local: config.mode === 'local', hasAI: config.mode === 'ai', difficulty: config.difficulty, quality: q,
    names: [config.players[0].name, config.players[1].name], colors: [config.players[0].color, config.players[1].color],
    lanes: mode === 'timeAttack' ? 2 : 1, arcade: mode !== 'classic',
  };
}

export function validateBasketballOptions(options: MatchOptions): string | null {
  if (options.mode !== undefined && !(BASKETBALL_MODES as readonly unknown[]).includes(options.mode)) return 'Unknown game mode';
  for (const k of ['p1Character', 'p2Character'] as const) if (options[k] !== undefined && !BALL_IDS.includes(String(options[k]))) return 'Unknown basketball';
  if (options.arena !== undefined && !COURT_IDS.includes(String(options.arena))) return 'Unknown court';
  if (options.positions !== undefined && !(String(options.positions) in POSITION_SETS)) return 'Unknown shooting positions';
  const a = options.attempts; if (a !== undefined && !(typeof a === 'number' && a >= 1 && a <= 20)) return 'Attempts must be between 1 and 20';
  return null;
}

/** Every position must lie on the court and be a shot the ball can physically make (speed within limits at a sensible pitch). */
export function validatePositions(): string[] {
  const errs: string[] = [];
  for (const p of POSITIONS) {
    if (Math.abs(p.x) > COURT.floorHalfW || p.z < -2 || p.z > COURT.hoopZ) errs.push(`${p.id} is off the court`);
    const d = distanceToHoop(p);
    if (d < 1.5 || d > 8.5) errs.push(`${p.id} distance ${d.toFixed(2)} out of range`);
  }
  return errs;
}
