import type { PhysicsBody } from '../shared/physics/PhysicsBody';
import type { PhysicsWorld } from '../shared/physics/PhysicsWorld';
import type { ParticleSystem } from '../shared/rendering/ParticleSystem';
import type { PlayerId } from '../shared/core/GameTypes';
import type { PingPongSettings } from './PingPongConfig';
import type { PingPongStatistics } from './PingPongStatistics';

export type PaddleState = {
  id: PlayerId;
  body: PhysicsBody;
  /** Where the player wants the paddle (logical x). Movement toward it is rate- and acceleration-limited. */
  targetX: number;
  /** Fraction of the maximum paddle speed this paddle may use (AI difficulty; always <= 1). */
  speedScale: number;
  /** Last pointer x, for relative dragging. */
  lastDragX: number | null;
  /** Whether a finger currently owns this paddle (for the on-screen indicator). */
  touching: boolean;
};

/** serve: ball held at centre. live: in play. scored: ball is out and the point is being shown. */
export type PingPongPhase = 'serve' | 'live' | 'scored';

export type ImpactRing = { x: number; y: number; age: number; strength: number };

export type PingPongState = {
  settings: PingPongSettings;
  world: PhysicsWorld;
  ball: PhysicsBody;
  paddles: Record<PlayerId, PaddleState>;
  phase: PingPongPhase;
  /** Seconds left in the current phase delay (serve or scored). */
  phaseTimer: number;
  /** Player the next serve is sent toward. */
  serveToward: PlayerId;
  /** Target ball speed for the current rally. The ball is held to this every step. */
  speed: number;
  /** Paddle hits in the current rally. */
  rallyHits: number;
  /** Sideways curve (rad/s applied to the velocity direction). Positive turns clockwise on screen. */
  spin: number;
  /** Visual spin angle of the ball. */
  ballAngle: number;
  /** Seconds since each paddle last deflected the ball (duplicate-hit guard). */
  sinceHit: Record<PlayerId, number>;
  /** Point counter used to build unique score event ids. */
  pointIndex: number;
  stats: PingPongStatistics;
  particles: ParticleSystem;
  rings: ImpactRing[];
  /** Recent ball positions for the trail (ring buffer, x/y pairs). */
  trail: Float32Array;
  trailHead: number;
  /** Seconds the last scorer's flash lasts (cosmetic). */
  flash: { player: PlayerId | null; t: number };
  /** Cosmetic clock for animation. */
  clock: number;
  /** Round score mirror for drawing only; the session owns the real scores. */
  scores: [number, number];
};
