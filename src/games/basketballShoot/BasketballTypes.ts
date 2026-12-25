import type { PlayerId } from '../shared/core/GameTypes';
import type { ShotGesture } from '../shared/gestures/ShotGesture';
import type { ProjectileBody } from '../shared/projectile/ProjectileBody';
import type { ContactEvent } from '../shared/projectile/ProjectileCollision';
import type { ShotLifecycle } from '../shared/sports/ShotLifecycle';
import type { ParticleSystem } from '../shared/rendering/ParticleSystem';
import type { BasketballSettings, ShootingPosition } from './BasketballConfig';
import type { BasketWorld, LaneView } from './BasketballPhysics';

export type BasketShot = {
  id: number;
  age: number;
  power: number;
  rimHits: number;
  boardHits: number;
  floorHits: number;
  /** The ball has been above the rim plane (so a later downward crossing is a real entry from above). */
  wasAbove: boolean;
  /** The ball went up through the hoop from below: it can no longer score. */
  fromBelow: boolean;
  scored: boolean;
  resolved: boolean;
  points: number;
  clean: boolean;
  bank: boolean;
  three: boolean;
  bonus: number;
};

export type NetBump = { age: number; strength: number };

export type LaneStats = { shots: number; baskets: number; misses: number; clean: number; bank: number; three: number; bestCombo: number; longestStreak: number; points: number };

export type Lane = {
  index: 0 | 1;
  /** Who shoots in this lane (fixed in Time Attack; the current shooter in turn-based modes). */
  owner: PlayerId;
  x0: number; width: number;
  ball: ProjectileBody;
  world: BasketWorld;
  view: LaneView;
  life: ShotLifecycle;
  gesture: ShotGesture;
  posSeq: number;
  pos: ShootingPosition;
  hoopX: number;
  shot: BasketShot | null;
  bumps: NetBump[];
  combo: number;
  streak: number;
  hold: number;
  banner: { text: string; color: string; t: number } | null;
  events: ContactEvent[];
  trail: Float32Array; trailN: number; trailHead: number;
  /** Trajectory preview: recomputed only when the aim changes. */
  preview: Float32Array; previewN: number; previewKey: number;
  shotsTaken: number;
  /** Difficulty step of the moving hoop for the current shot; fixed from the start of the turn to its end. */
  moveN: number;
  /** Time Attack lanes of an AI player are driven by the computer. */
  ai: boolean;
};

export type BasketballState = {
  settings: BasketballSettings;
  time: number;
  clock: number;
  lanes: Lane[];
  /** Turn-based modes: whose turn it is. */
  shooter: PlayerId;
  kick: number;
  flip: boolean;
  sudden: boolean;
  finished: boolean;
  winner: PlayerId | 'draw' | null;
  stats: Record<PlayerId, LaneStats>;
  history: Array<{ player: PlayerId; made: boolean }>;
  particles: ParticleSystem;
  hoopPhase: number;
  shotCounter: number;
  lastEnd: boolean;
};
