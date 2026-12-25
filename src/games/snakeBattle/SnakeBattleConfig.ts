import type { Difficulty, MatchOptions } from '../registry/gameTypes';
import type { GameConfiguration } from '../shared/core/GameTypes';
import { DEFAULT_SKIN_P1, DEFAULT_SKIN_P2, findSkin, SKIN_IDS, type SnakeSkin } from './SnakeBattleSkins';
import { DEFAULT_SNAKE_ARENA, findSnakeArena, SNAKE_ARENAS, type SnakeArena } from './SnakeBattleArenas';

export type SnakeMode = 'classic' | 'score' | 'power';
export const SNAKE_MODES: readonly SnakeMode[] = ['classic', 'score', 'power'];
export type FoodKind = 'normal' | 'golden' | 'energy' | 'crystal';
export type PowerKind = 'speed' | 'shield' | 'magnet' | 'double' | 'slow';
export const POWER_KINDS: readonly PowerKind[] = ['speed', 'shield', 'magnet', 'double', 'slow'];

/**
 * Every balancing number for Snake Battle. Movement is continuous: speeds are in logical units per second, angles in
 * radians. The playfield is 324 x 320 units.
 */
export const SNAKE = {
  /** Distance between body segments, and between recorded trail points (one quarter of a segment). */
  segGap: 7,
  trailStep: 1.75,
  headR: 5,
  bodyR: 4.5,
  /** Head to body-sample distance that counts as a hit. */
  hitDist: 8,
  /** The first part of a snake's own body (arc length) cannot hit that snake: the neck always overlaps the head. */
  neckLen: 26,
  baseSpeed: 80,
  boostFactor: 1.65,
  /** Hard ceiling on speed whatever stacks (boost + speed power-up). Keeps the simulation inside safe limits. */
  maxSpeed: 170,
  turnRate: 3.9,
  boostTurnFactor: 0.8,
  /** Slippery-ice special mode: turn rate multiplier and how quickly the heading follows the target. */
  iceTurnFactor: 0.55,
  /** Largest distance moved between collision checks: a substep is taken whenever a step would travel further. */
  maxSubstep: 3,
  maxLen: 170,
  growSpeed: 90,
  deadZone: 0.18,
  boost: { max: 100, drain: 30, regen: 9, regenDelay: 0.7, minToStart: 10, energyFruit: 35 },
  start: { lengthSegs: 5, offsetX: 52, offsetY: 56 },
  food: { max: 5, interval: 1.1, lifetime: { golden: 9, crystal: 7, energy: 12, normal: 0 }, weights: { normal: 62, golden: 14, energy: 17, crystal: 7 }, r: 5.5, margin: 16, attempts: 24 },
  power: { max: 2, intervalMin: 8, intervalMax: 13, r: 8, duration: { speed: 6, double: 8, magnet: 7, slow: 6 }, shieldMax: 14, shieldGrace: 0.7, speedBonus: 1.3, magnetRadius: 64, magnetPull: 110, slowRadius: 52, slowFactor: 0.55 },
  /** Score Challenge. */
  score: { respawnDelay: 2, penalty: 15, spawnShield: 1.5 },
  /** Delay before a decided round is reported, so the elimination animation can play. */
  resolveDelay: 1,
  /** Head-on rule: a snake this many segments longer survives; otherwise both are eliminated. */
  headOnMargin: 2,
} as const;

export const FOOD_TABLE: Record<FoodKind, { growth: number; score: number; color: string; energy: number }> = {
  normal: { growth: 1, score: 10, color: '#FF4B4B', energy: 0 },
  golden: { growth: 3, score: 30, color: '#FFD23F', energy: 0 },
  energy: { growth: 1, score: 15, color: '#3DD6FF', energy: SNAKE.boost.energyFruit },
  crystal: { growth: 5, score: 50, color: '#C77DFF', energy: 0 },
};

export type SnakeSettings = {
  mode: SnakeMode;
  p1: SnakeSkin; p2: SnakeSkin;
  arena: SnakeArena;
  startSegs: number;
  powerUps: boolean;
  slippery: boolean;
  sensitivity: number;
  /** Two people on one device: player 2's HUD is turned to face them. */
  local: boolean;
};

const SENS: Record<string, number> = { low: 0.8, normal: 1, high: 1.25 };
const asMode = (v: unknown): SnakeMode => (SNAKE_MODES as readonly unknown[]).includes(v) ? (v as SnakeMode) : 'classic';

export function resolveSnakeSettings(config: GameConfiguration): SnakeSettings {
  const o = config.options;
  const mode = asMode(o.mode);
  const power = o.powerUps === 'on' ? true : o.powerUps === 'off' ? false : mode === 'power';
  const len = typeof o.startLength === 'number' && o.startLength >= 3 && o.startLength <= 12 ? Math.round(o.startLength) : SNAKE.start.lengthSegs;
  return {
    mode, p1: findSkin(o.p1Character ?? DEFAULT_SKIN_P1), p2: findSkin(o.p2Character ?? DEFAULT_SKIN_P2),
    arena: findSnakeArena(o.arena ?? DEFAULT_SNAKE_ARENA), startSegs: len, powerUps: power, slippery: o.slippery === 'on',
    sensitivity: SENS[String(o.sensitivity ?? 'normal')] ?? 1, local: config.mode === 'local',
  };
}

/** Returns a message when the options are unusable, else null. */
export function validateSnakeOptions(options: MatchOptions): string | null {
  if (options.mode !== undefined && !(SNAKE_MODES as readonly unknown[]).includes(options.mode)) return 'Unknown game mode';
  for (const k of ['p1Character', 'p2Character'] as const) if (options[k] !== undefined && !SKIN_IDS.includes(String(options[k]))) return 'Unknown snake skin';
  if (options.arena !== undefined && !SNAKE_ARENAS.some(a => a.id === options.arena)) return 'Unknown arena';
  const len = options.startLength;
  if (len !== undefined && !(typeof len === 'number' && len >= 3 && len <= 12)) return 'Starting length must be between 3 and 12';
  return null;
}

export type SnakeAIStyle = {
  /** Straight-line probe distances used to look ahead. */
  probes: readonly number[];
  /** Chance per decision of an avoidable mistake (turns toward a random safe-looking heading). */
  mistake: number;
  /** Seconds ahead used to predict the opponent's head. */
  predict: number;
  boostSkill: number;
  /** Radius within which the AI notices food and power-ups (it does not see the whole arena at once). */
  vision: number;
  hunts: boolean;
  powerUpInterest: number;
};

export const SNAKE_AI_STYLE: Record<Difficulty, SnakeAIStyle> = {
  easy: { probes: [16, 30], mistake: 0.08, predict: 0, boostSkill: 0.1, vision: 120, hunts: false, powerUpInterest: 0.3 },
  medium: { probes: [16, 32, 52], mistake: 0.02, predict: 0.25, boostSkill: 0.5, vision: 190, hunts: false, powerUpInterest: 0.7 },
  hard: { probes: [16, 32, 52, 80], mistake: 0, predict: 0.5, boostSkill: 0.9, vision: 280, hunts: true, powerUpInterest: 1 },
};
