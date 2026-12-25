import type { PlayerId } from '../shared/core/GameTypes';
import { Meter } from '../shared/combat/Meter';
import { PathTrail } from '../shared/movement/PathTrail';
import type { ParticleSystem } from '../shared/rendering/ParticleSystem';
import type { SpatialHash } from '../shared/spatial/SpatialHash';
import type { FoodKind, PowerKind, SnakeSettings } from './SnakeBattleConfig';

export type SnakeEffects = { speed: number; double: number; magnet: number; shield: number };

export type SnakeUnit = {
  id: PlayerId;
  x: number; y: number;
  /** Direction of travel, radians. */
  dir: number;
  /** Direction the stick asks for (equals `dir` when there is no input). */
  target: number;
  hasInput: boolean;
  speed: number;
  trail: PathTrail;
  /** Body length in units now, and the length it is growing toward. */
  length: number;
  targetLength: number;
  energy: Meter;
  boosting: boolean;
  boostHeld: boolean;
  sinceBoost: number;
  inX: number; inY: number;
  effects: SnakeEffects;
  /** Invulnerability after a shield absorbs a hit, or after respawning. */
  grace: number;
  alive: boolean;
  /** Seconds since death (animation) / until respawn (score mode). */
  deadT: number;
  respawnT: number;
  cause: string | null;
  slowed: boolean;
  /** Visual-only. */
  eat: number;
  growPulse: number;
  maxLen: number;
};

export type FoodItem = { id: number; kind: FoodKind; x: number; y: number; age: number; life: number; born: number; active: boolean };
export type PowerItem = { id: number; kind: PowerKind; x: number; y: number; age: number; active: boolean };
export type SlowField = { x: number; y: number; r: number; t: number; owner: PlayerId; active: boolean };

export type SnakeStats = {
  food: [number, number];
  maxLength: [number, number];
  powerUps: [number, number];
  boostSeconds: [number, number];
  survival: [number, number];
  eliminations: [number, number];
  /** Per-round snapshot of how long each snake lived. */
  roundStart: number;
};

export type Resolution = { winner: PlayerId | null; reason: string; t: number };

export type SnakeState = {
  settings: SnakeSettings;
  units: Record<PlayerId, SnakeUnit>;
  food: FoodItem[];
  powers: PowerItem[];
  field: SlowField;
  hash: SpatialHash;
  particles: ParticleSystem;
  stats: SnakeStats;
  nextId: number;
  foodTimer: number;
  powerTimer: number;
  time: number;
  roundTime: number;
  resolution: Resolution | null;
  ended: boolean;
  suddenDeath: boolean;
  victoryT: number;
  winner: PlayerId | null;
  /** Floating score popups, bounded. */
  pops: { x: number; y: number; text: string; age: number; color: string }[];
  roundIndex: number;
};

export const makeTrail = (): PathTrail => new PathTrail(1.75, 1100);
export const makeEnergy = (): Meter => new Meter(100);
