import type { PlayerId } from '../shared/core/GameTypes';
import type { AbilityCooldown } from '../shared/combat/AbilityCooldown';
import type { ContactBody } from '../shared/combat/ContactResolver';
import type { Meter } from '../shared/combat/Meter';
import type { RoundClock } from '../shared/combat/RoundClock';
import type { PhysicsBody } from '../shared/physics/PhysicsBody';
import type { PhysicsWorld } from '../shared/physics/PhysicsWorld';
import type { ParticleSystem } from '../shared/rendering/ParticleSystem';
import type { SumoSettings, SumoSpec } from './SumoBattleConfig';
import type { SumoStatistics } from './SumoBattleStatistics';

/** What the wrestler is doing. Only one of these at a time, so animation and rules can never disagree. */
export type SumoAction = 'idle' | 'walk' | 'charge' | 'recover' | 'guard' | 'winded' | 'stagger';

export type SumoUnit = {
  id: PlayerId;
  spec: SumoSpec;
  body: PhysicsBody;
  contact: ContactBody;
  stamina: Meter;
  chargeCd: AbilityCooldown;
  inX: number;
  inY: number;
  guardHeld: boolean;
  chargeHeld: boolean;
  chargeLatch: boolean;
  action: SumoAction;
  /** Seconds left in the current timed action (charge, recover, winded, stagger). */
  actionT: number;
  /** Direction faced (rad); drawing and the charge direction use it. */
  face: number;
  /** Seconds since stamina was last spent (regen waits for this). */
  sinceSpend: number;
  chargeCredited: boolean;
  guardCd: number;
  stride: number;
  falling: boolean;
  fallT: number;
  speedScale: number;
  preVx: number;
  preVy: number;
};

export type SumoResolution = { winner: PlayerId | null; reason: string; t: number };

export type SumoState = {
  settings: SumoSettings;
  world: PhysicsWorld;
  units: Record<PlayerId, SumoUnit>;
  clock: RoundClock;
  stats: SumoStatistics;
  particles: ParticleSystem;
  radius: number;
  suddenDeath: boolean;
  levelAtTime: boolean;
  resolution: SumoResolution | null;
  ended: boolean;
  contactTime: number;
  hitCooldown: number;
  launched: boolean;
  time: number;
  winner: PlayerId | null;
  victoryT: number;
  /** Cosmetic impact flashes: where and how long ago. */
  impacts: Array<{ x: number; y: number; age: number; strength: number }>;
};
