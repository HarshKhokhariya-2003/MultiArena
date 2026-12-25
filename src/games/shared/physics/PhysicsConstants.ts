import type { Vec2 } from './Vector2';

/** Collision category bits. Games can define their own above bit 8. */
export const Category = {
  none: 0,
  default: 1,
  player1: 2,
  player2: 4,
  ball: 8,
  wall: 16,
  sensor: 32,
  all: 0xffff,
} as const;

export type PhysicsSettings = {
  gravity: Vec2;
  /** Hard cap on any body's speed (logical units / s) unless the body sets its own. */
  maxSpeed: number;
  /** Below this closing speed a collision is perfectly inelastic, so resting contacts do not jitter. */
  restitutionThreshold: number;
  /** Penetration tolerated before positional correction kicks in. */
  slop: number;
  /** Fraction of penetration corrected per contact (0..1). */
  correctionPercent: number;
  /** Upper bound on collision substeps for one fixed step (fast bodies get more). */
  maxSubsteps: number;
  /** Use sweep-and-prune when there are more bodies than this. */
  broadPhaseThreshold: number;
  /** Collision events quieter than this impulse are not reported unless the contact is new. */
  minReportedImpulse: number;
};

export const DEFAULT_PHYSICS: PhysicsSettings = {
  gravity: { x: 0, y: 0 },
  maxSpeed: 2400,
  restitutionThreshold: 12,
  slop: 0.02,
  correctionPercent: 0.8,
  maxSubsteps: 8,
  broadPhaseThreshold: 12,
  minReportedImpulse: 1,
};

export const FIXED_STEP = 1 / 60;
