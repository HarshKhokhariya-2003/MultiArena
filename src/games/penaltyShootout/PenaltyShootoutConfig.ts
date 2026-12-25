import type { Difficulty, MatchOptions } from '../registry/gameTypes';
import type { GameConfiguration } from '../shared/core/GameTypes';
import type { ProjectileEnv } from '../shared/projectile/GravityModel';
import type { PowerCurve } from '../shared/gestures/ShotPowerCalculator';
import type { SwipeLimits } from '../shared/gestures/GestureValidator';
import { FOOTBALL_IDS } from './PenaltyShootoutBalls';
import { KEEPER_IDS } from './goalkeeper/GoalkeeperCharacters';
import { STADIUM_IDS } from './PenaltyShootoutStadiums';

export type PenaltyMode = 'classic' | 'quick' | 'target';
export const PENALTY_MODES: readonly PenaltyMode[] = ['classic', 'quick', 'target'];

/** Logical canvas (portrait). */
export const PEN_W = 360;
export const PEN_H = 640;

/** World geometry in metres. x sideways, y up, z toward the goal. A regulation goal is 7.32 m x 2.44 m, 11 m from the spot. */
export const WORLD = {
  spotZ: 0,
  goalZ: 11,
  halfGoal: 3.66,
  goalHeight: 2.44,
  postR: 0.06,
  netDepth: 2.0,
  ballR: 0.11,
  ballMass: 0.43,
  keeperZ: 10.75,
  /** Furthest the ball can be before the shot is dead. */
  outX: 30,
  outZ: 32,
} as const;

/**
 * Projectile environment. Tunable, not exact: the drag and Magnus numbers are chosen so a hard shot loses a little speed
 * over 11 m and a full-spin curl bends about a metre and a half over the same distance.
 */
export const ENV: ProjectileEnv = { gravity: 9.81, dragK: 0.0115, magnus: 0.0098, spinDecay: 0.12, rollFriction: 1.1 };

export const SURFACES = {
  ground: { restitution: 0.58, friction: 0.35 },
  post: { restitution: 0.62, friction: 0.15 },
  net: { restitution: 0.04, friction: 0.8 },
  keeper: { restitution: 0.32, friction: 0.5 },
} as const;

export const SHOT = {
  /** Launch speed range (m/s): about 47 km/h to 115 km/h. */
  vMin: 13,
  vMax: 31.5,
  /** Maximum spin about the vertical axis (rad/s), about 11 revolutions per second. */
  maxSpin: 70,
  /** Bend below this share of the swipe length is ignored (finger wobble). */
  curveDeadzone: 0.035,
  /** Bend at which a swipe gives full spin. */
  curveFull: 0.26,
  /** The aim point is the swipe end point scaled this many times away from the ball, so a comfortable swipe reaches the goal. */
  reach: 2.15,
  /** Aim point limits on the goal plane. */
  maxAimX: 5.6,
  maxAimY: 3.4,
  minAimY: 0.08,
  /** Aim error (degrees): base + per unit power. Humans and the AI share it. */
  errBase: 0.25,
  errPower: 1.1,
  /** Below this power, aiming above this height uses a lofted chip. */
  chipPower: 0.42,
  chipHeight: 1.25,
  /** Hard cap on how long one shot may stay unresolved (seconds). */
  timeout: 5.0,
  /** After the keeper touches the ball without a goal, wait this long before ruling it saved. */
  saveSettle: 1.0,
  /** Delay after a result before roles switch (seconds). */
  resultHold: 1.5,
  /** Fixed physics substeps per 1/60 s step. */
  substeps: 4,
} as const;

export const POWER_CURVE: PowerCurve = { lengthFull: 330, speedFull: 1900, speedWeight: 0.55 };
export const SWIPE_LIMITS: SwipeLimits = { minLength: 46, minDuration: 0.04, maxDuration: 1.6, minSamples: 3, minUp: 24 };

/** Where the shooter's finger must start (logical px, in the shooter's own view) to pick the ball up. */
export const BALL_PICKUP_RADIUS = 70;

export type KeeperPhysics = {
  moveSpeed: number;       // m/s sideways while positioning
  maxX: number;            // furthest from centre when walking (m)
  diveSpeed: number;       // m/s sideways during a dive
  diveDistance: number;    // m the body travels during a dive
  jumpHeight: number;      // extra hip height of a high dive / jump (m)
  reach: number;           // arm length from shoulder (m)
  windup: number;          // s between the dive command and the body leaving the ground
  recovery: number;        // s lying down before getting up
  catchSpeed: number;      // ball speed under which a hand contact is a catch (m/s)
};

/** Human and AI goalkeepers share these physical limits. Difficulty only changes how the AI decides. */
export const KEEPER: KeeperPhysics = {
  moveSpeed: 4.4, maxX: 3.0, diveSpeed: 6.4, diveDistance: 2.9, jumpHeight: 0.55, reach: 0.78, windup: 0.07, recovery: 0.9, catchSpeed: 11.5,
};

export type GoalkeeperAIProfile = {
  /** Seconds between seeing the ball leave the foot and starting to react. */
  reaction: number;
  /** Fraction of the keeper's walking speed it commands. */
  moveFactor: number;
  /** Standard deviation of the landing-point estimate (m). */
  predictionError: number;
  /** Chance of choosing the wrong dive direction. */
  wrongDive: number;
  /** Whether it reads the ball's spin when predicting the path. */
  readsSpin: boolean;
  /** Dive only when the ball is predicted within this distance of reach (m) beyond the keeper's own reach. */
  reachMargin: number;
  /** Seconds the keeper has to hold the guess before diving for a late-decision penalty. */
  positioning: number;
};

export const KEEPER_AI: Record<Difficulty, GoalkeeperAIProfile> = {
  easy: { reaction: 0.34, moveFactor: 0.55, predictionError: 0.95, wrongDive: 0.22, readsSpin: false, reachMargin: -0.15, positioning: 0.2 },
  medium: { reaction: 0.2, moveFactor: 0.8, predictionError: 0.5, wrongDive: 0.07, readsSpin: false, reachMargin: 0.1, positioning: 0.5 },
  hard: { reaction: 0.12, moveFactor: 1, predictionError: 0.22, wrongDive: 0.015, readsSpin: true, reachMargin: 0.3, positioning: 0.9 },
};

export type ShooterAIProfile = {
  /** Seconds the AI takes before starting its swipe. */
  prepare: number;
  /** Standard deviation of target error (m). */
  aimError: number;
  /** Preferred power range. */
  powerMin: number;
  powerMax: number;
  /** Chance of choosing a corner (otherwise a safer, more central target). */
  cornerChance: number;
  /** Chance of using a curved shot. */
  curveChance: number;
  /** Chance of aiming away from the keeper's lean. */
  readsKeeper: number;
  /** Chance of a deliberately poor shot (skied, scuffed). */
  slipChance: number;
};

export const SHOOTER_AI: Record<Difficulty, ShooterAIProfile> = {
  easy: { prepare: 1.1, aimError: 0.8, powerMin: 0.4, powerMax: 0.65, cornerChance: 0.25, curveChance: 0, readsKeeper: 0, slipChance: 0.12 },
  medium: { prepare: 0.8, aimError: 0.42, powerMin: 0.5, powerMax: 0.85, cornerChance: 0.55, curveChance: 0.18, readsKeeper: 0.5, slipChance: 0.04 },
  hard: { prepare: 0.6, aimError: 0.2, powerMin: 0.55, powerMax: 1, cornerChance: 0.85, curveChance: 0.4, readsKeeper: 0.85, slipChance: 0.01 },
};

export type PenaltySettings = {
  mode: PenaltyMode;
  ball: string;
  ballP2: string;
  keeper: string;
  stadium: string;
  /** Kicks each. Fixed for Classic (5) and Quick (3); chosen for Target Challenge. */
  attempts: number;
  guide: boolean;
  sensitivity: number;
  local: boolean;
  hasAI: boolean;
  difficulty: Difficulty;
  quality: 'auto' | 'low' | 'medium' | 'high';
  names: readonly [string, string];
  colors: readonly [string, string];
};

const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const pickId = (list: readonly string[], v: unknown, fallback: string): string => (typeof v === 'string' && list.includes(v) ? v : fallback);

export function resolvePenaltySettings(config: Pick<GameConfiguration, 'options' | 'mode' | 'difficulty' | 'players'>): PenaltySettings {
  const o = config.options;
  const mode: PenaltyMode = (PENALTY_MODES as readonly unknown[]).includes(o.mode) ? (o.mode as PenaltyMode) : 'classic';
  const rawAttempts = Math.round(num(o.attempts, 5));
  const attempts = mode === 'classic' ? 5 : mode === 'quick' ? 3 : Math.min(10, Math.max(1, rawAttempts));
  const sens = o.sensitivity === 'low' ? 0.8 : o.sensitivity === 'high' ? 1.25 : 1;
  const q = o.quality === 'low' || o.quality === 'medium' || o.quality === 'high' ? o.quality : 'auto';
  return {
    mode, ball: pickId(FOOTBALL_IDS, o.p1Character, FOOTBALL_IDS[0]), ballP2: pickId(FOOTBALL_IDS, o.p2Character, FOOTBALL_IDS[1]),
    keeper: pickId(KEEPER_IDS, o.keeper, KEEPER_IDS[0]), stadium: pickId(STADIUM_IDS, o.arena, STADIUM_IDS[0]),
    attempts, guide: o.guide !== 'off', sensitivity: sens, local: config.mode === 'local', hasAI: config.mode === 'ai', difficulty: config.difficulty, quality: q,
    names: [config.players[0].name, config.players[1].name], colors: [config.players[0].color, config.players[1].color],
  };
}

export function validatePenaltyOptions(options: MatchOptions): string | null {
  if (options.mode !== undefined && !(PENALTY_MODES as readonly unknown[]).includes(options.mode)) return 'Unknown game mode';
  for (const k of ['p1Character', 'p2Character'] as const) if (options[k] !== undefined && !FOOTBALL_IDS.includes(String(options[k]))) return 'Unknown football';
  if (options.keeper !== undefined && !KEEPER_IDS.includes(String(options.keeper))) return 'Unknown goalkeeper';
  if (options.arena !== undefined && !STADIUM_IDS.includes(String(options.arena))) return 'Unknown stadium';
  const a = options.attempts;
  if (a !== undefined && !(typeof a === 'number' && a >= 1 && a <= 10)) return 'Attempts must be between 1 and 10';
  return null;
}
