/** Pool Billiards shared types. Units: millimetres, seconds, radians. Logical frame: x along the long axis, y across, z up. */

export const TABLE = { L: 2540, W: 1270, R: 28.6 } as const;
export const HEAD_X = TABLE.L / 4;
export const FOOT_X = (TABLE.L * 3) / 4;

export type BallStatus = 'live' | 'pocketed';

export interface BallBody {
  id: number;
  x: number; y: number;
  vx: number; vy: number;
  /** Angular velocity (rad/s). wx, wy are roll/top/back spin, wz is side spin (english). */
  wx: number; wy: number; wz: number;
  status: BallStatus;
  pocket: number;
  /** Simulation time when the ball dropped (used by the animation only). */
  droppedAt: number;
}

/** What the cue does: direction, power and where on the cue ball it strikes. */
export interface ShotInput {
  /** Radians, logical frame. */
  angle: number;
  /** 0..1 */
  power: number;
  /** Side contact: -1 (left) .. +1 (right). */
  spinX: number;
  /** Height contact: -1 (draw / backspin) .. +1 (follow / topspin). */
  spinY: number;
}

export type PoolEvent =
  | { type: 'cue'; speed: number }
  | { type: 'ball'; a: number; b: number; speed: number; x: number; y: number }
  | { type: 'cushion'; id: number; speed: number; x: number; y: number }
  | { type: 'pocket'; id: number; pocket: number; speed: number };

/** Everything the rules need to know about one shot, collected by the physics. */
export interface ShotRecord {
  /** First ball the cue ball touched. */
  firstContact: number | null;
  /** Pocketed balls in the order they dropped. */
  pocketed: Array<{ id: number; pocket: number }>;
  /** A ball (any) reached a cushion after the cue ball's first contact. */
  railAfterContact: boolean;
  /** Distinct object balls that touched a cushion at any time (break rule). */
  objectBallsOnRail: Set<number>;
  cuePocketed: boolean;
  /** Seconds simulated. */
  duration: number;
}

export type PoolRuleset = 'eight' | 'nine';
export type Aid = 'off' | 'short' | 'standard' | 'full';
