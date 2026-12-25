import type { PlayerId } from '../shared/core/GameTypes';
import type { AbilityCooldown } from '../shared/combat/AbilityCooldown';
import type { ContactBody } from '../shared/combat/ContactResolver';
import type { Meter } from '../shared/combat/Meter';
import type { RoundClock } from '../shared/combat/RoundClock';
import type { PhysicsBody } from '../shared/physics/PhysicsBody';
import type { PhysicsWorld } from '../shared/physics/PhysicsWorld';
import type { ParticleSystem } from '../shared/rendering/ParticleSystem';
import type { SpinnerSettings, SpinnerSpec } from './SpinnerBattleConfig';
import type { SpinnerStatistics } from './SpinnerBattleStatistics';

export type SpinnerUnit = {
  id: PlayerId;
  spec: SpinnerSpec;
  body: PhysicsBody;
  contact: ContactBody;
  energy: Meter;
  boostCd: AbilityCooldown;
  /** Stick direction in world coordinates, length 0..1. */
  inX: number;
  inY: number;
  boostHeld: boolean;
  boostLatch: boolean;
  /** Seconds of boosted attack left, and whether that boost has already been credited with a hit. */
  boostActive: number;
  boostCredited: boolean;
  /** Visual spin angle (rad). */
  spin: number;
  falling: boolean;
  fallT: number;
  /** Energy reached zero: the spinner has stopped. */
  stopped: boolean;
  lowWarned: boolean;
  preVx: number;
  preVy: number;
  speedScale: number;
};

export type Resolution = { winner: PlayerId | null; reason: string; t: number };

export type SpinnerRing = { x: number; y: number; age: number; strength: number };

export type SpinnerState = {
  settings: SpinnerSettings;
  world: PhysicsWorld;
  units: Record<PlayerId, SpinnerUnit>;
  clock: RoundClock;
  stats: SpinnerStatistics;
  particles: ParticleSystem;
  rings: SpinnerRing[];
  /** Platform radius now (shrinks in sudden death). */
  radius: number;
  suddenDeath: boolean;
  /** The timed-round check has been made once and found the round level. */
  levelAtTime: boolean;
  resolution: Resolution | null;
  /** The round's result has been handed to the session; nothing more may be decided until the next round. */
  ended: boolean;
  pairCooldown: number;
  launched: boolean;
  time: number;
  roundIndex: number;
  /** Seconds since the winner was decided, for the victory animation. */
  victoryT: number;
  winner: PlayerId | null;
};
