import type { PlayerId } from '../shared/core/GameTypes';
import type { ShotGesture } from '../shared/gestures/ShotGesture';
import type { ParticleSystem } from '../shared/rendering/ParticleSystem';
import type { ProjectileBody } from '../shared/projectile/ProjectileBody';
import type { ContactEvent } from '../shared/projectile/ProjectileCollision';
import type { ShotLifecycle } from '../shared/sports/ShotLifecycle';
import type { AttemptManager } from '../shared/sports/AttemptManager';
import type { PenaltySettings } from './PenaltyShootoutConfig';
import type { KeeperState } from './goalkeeper/GoalkeeperController';
import type { PenaltyWorld } from './PenaltyShootoutPhysics';

export type ShotOutcome = 'goal' | 'save' | 'post' | 'miss' | 'target';

export type Target = { x: number; y: number; r: number; points: number };

export type PlayerPenaltyStats = {
  shots: number; goals: number; misses: number; saves: number; postHits: number; curved: number; streak: number; bestStreak: number; faced: number; points: number;
};

export type ShotInfo = {
  /** Unique id of this shot, so a result can be applied only once. */
  id: number;
  shooter: PlayerId;
  power: number;
  curve: number;
  curved: boolean;
  chip: boolean;
  keeperTouched: boolean;
  caught: boolean;
  postHit: boolean;
  goal: boolean;
  /** Entire ball crossed the goal line outside the opening, or passed the target plane. */
  crossedOutside: boolean;
  targetPoints: number;
  age: number;
  settle: number;
  resolved: boolean;
};

export type NetBump = { x: number; y: number; z: number; age: number; strength: number };

export type KeeperGestureState = { active: boolean; sx: number; sy: number; st: number; lx: number; ly: number };

export type PenaltyState = {
  settings: PenaltySettings;
  time: number;
  life: ShotLifecycle;
  /** Kicks taken so far (0-based index of the kick being prepared). */
  kick: number;
  shooter: PlayerId;
  keeperPlayer: PlayerId;
  /** The picture is turned 180 degrees so the shooter at the top of the device sees it upright (local play, player 2 shooting). */
  flip: boolean;
  ball: ProjectileBody;
  keeper: KeeperState;
  world: PenaltyWorld;
  gestures: Record<PlayerId, ShotGesture>;
  keeperGesture: Record<PlayerId, KeeperGestureState>;
  attempts: AttemptManager;
  sudden: boolean;
  targets: Target[];
  shot: ShotInfo | null;
  lastOutcome: ShotOutcome | null;
  /** Result text shown over the pitch ("GOAL!", "SAVED!"). */
  banner: { text: string; color: string; t: number } | null;
  events: ContactEvent[];
  particles: ParticleSystem;
  trail: Float32Array;
  trailN: number;
  trailHead: number;
  bumps: NetBump[];
  stats: Record<PlayerId, PlayerPenaltyStats>;
  history: Array<{ player: PlayerId; outcome: ShotOutcome }>;
  finished: boolean;
  winner: PlayerId | 'draw' | null;
  /** Seconds to wait before roles switch. */
  hold: number;
  /** Screen shake after a big impact (0..1, drawing only). */
  shake: number;
};
