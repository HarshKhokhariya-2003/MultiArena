import type { PlayerId } from '../shared/core/GameTypes';
import type { PhysicsBody } from '../shared/physics/PhysicsBody';
import type { PhysicsWorld } from '../shared/physics/PhysicsWorld';
import type { ParticleSystem } from '../shared/rendering/ParticleSystem';
import type { AirHockeySettings } from './AirHockeyConfig';
import type { AirHockeyStatistics } from './AirHockeyStatistics';

export type StrikerState = {
  id: PlayerId;
  body: PhysicsBody;
  /** Where the player wants the striker (logical coordinates). Movement toward it is speed- and acceleration-limited. */
  targetX: number;
  targetY: number;
  /** Fraction of the maximum striker speed this striker may use (AI difficulty; always <= 1). */
  speedScale: number;
  lastDragX: number | null;
  lastDragY: number | null;
  touching: boolean;
  /** Seconds since this striker last hit the puck (duplicate-hit guard). */
  sinceHit: number;
};

/** serve: puck frozen, nobody can score. live: in play. scored: a goal is being shown. */
export type AirHockeyPhase = 'serve' | 'live' | 'scored';

export type ImpactRing = { x: number; y: number; age: number; strength: number };

export type AirHockeyState = {
  settings: AirHockeySettings;
  world: PhysicsWorld;
  puck: PhysicsBody;
  strikers: Record<PlayerId, StrikerState>;
  phase: AirHockeyPhase;
  phaseTimer: number;
  /** The half the puck is placed in after a goal (the player who conceded). */
  serveSide: PlayerId;
  /** Puck velocity at the start of the step, used to compute hit responses from the pre-collision state. */
  preVx: number;
  preVy: number;
  pointIndex: number;
  stats: AirHockeyStatistics;
  particles: ParticleSystem;
  rings: ImpactRing[];
  trail: Float32Array;
  trailHead: number;
  /** Goal light: which goal is lit and for how long (cosmetic). */
  goalLight: { player: PlayerId | null; t: number };
  clock: number;
  /** Round score mirror for drawing only; the session owns the real scores. */
  scores: [number, number];
  /** Invalid goal attempts rejected (puck left the table somewhere other than a goal mouth). */
  rejectedGoals: number;
  /** Seconds the live puck has been at rest. */
  restTimer: number;
};
