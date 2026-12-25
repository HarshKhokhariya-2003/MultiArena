import { CapsuleCollider, PlaneCollider, type Collider, type ContactEvent, stepWithCollisions } from '../shared/projectile/ProjectileCollision';
import { ProjectileBody } from '../shared/projectile/ProjectileBody';
import { PerspectiveProjection } from '../shared/projectile/PerspectiveProjection';
import { predictToPlaneZ, type PlaneCrossing } from '../shared/projectile/TrajectoryPredictor';
import { ENV, PEN_H, PEN_W, SHOT, SURFACES, WORLD } from './PenaltyShootoutConfig';
import type { KeeperState } from './goalkeeper/GoalkeeperController';

/** Fixed camera behind the ball. The horizon is the screen row `cy`. */
export const PROJECTION = new PerspectiveProjection({ camX: 0, camY: 2.6, camZ: -3.5, focal: 640, cx: PEN_W / 2, cy: 106 });

export const POST_ID = { left: 'postL', right: 'postR', bar: 'bar' } as const;

export type PenaltyWorld = {
  colliders: Collider[];
  ground: PlaneCollider;
  goalLine: PlaneCollider;
  targetPlane: PlaneCollider;
  nets: PlaneCollider[];
  keeperParts: CapsuleCollider[];
};

/** Build the (static) goal and pitch colliders plus the keeper's body parts. Posts and crossbar are capsules, so a fast ball can never tunnel through them. */
export function buildWorld(keeper: KeeperState): PenaltyWorld {
  const W = WORLD;
  const postX = W.halfGoal + W.postR;
  const barY = W.goalHeight + W.postR;
  const ground = new PlaneCollider('ground', 0, 1, 0, 0, SURFACES.ground);
  ground.resting = true;
  const post = (id: string, x: number): CapsuleCollider => new CapsuleCollider(id, x, 0, W.goalZ, x, barY, W.goalZ, W.postR, SURFACES.post);
  const bar = new CapsuleCollider(POST_ID.bar, -postX, barY, W.goalZ, postX, barY, W.goalZ, W.postR, SURFACES.post);
  const inside = (x: number, y: number, z: number): boolean => z >= W.goalZ - 0.2 && z <= W.goalZ + W.netDepth + 0.2 && Math.abs(x) <= W.halfGoal + 0.2 && y <= W.goalHeight + 0.4;
  const netBack = new PlaneCollider('netBack', 0, 0, -1, -(W.goalZ + W.netDepth), SURFACES.net, 'solid', inside);
  const netL = new PlaneCollider('netL', 1, 0, 0, -W.halfGoal, SURFACES.net, 'solid', (x, y, z) => z >= W.goalZ - 0.3 && z <= W.goalZ + W.netDepth + 0.2 && y <= W.goalHeight + 0.4);
  const netR = new PlaneCollider('netR', -1, 0, 0, -W.halfGoal, SURFACES.net, 'solid', (x, y, z) => z >= W.goalZ - 0.3 && z <= W.goalZ + W.netDepth + 0.2 && y <= W.goalHeight + 0.4);
  const roof = new PlaneCollider('netTop', 0, -1, 0, -W.goalHeight, SURFACES.net, 'solid', (x, y, z) => z >= W.goalZ - 0.3 && z <= W.goalZ + W.netDepth + 0.2 && Math.abs(x) <= W.halfGoal + 0.2);
  // The whole ball must be past the line: its centre reaches goalZ + radius.
  const goalLine = new PlaneCollider('goalLine', 0, 0, -1, -(W.goalZ + 2 * W.ballR), SURFACES.net, 'trigger');
  const targetPlane = new PlaneCollider('targetPlane', 0, 0, -1, -(W.goalZ + W.ballR), SURFACES.net, 'trigger');
  const parts = [keeper.parts.torso, keeper.parts.head, keeper.parts.legL, keeper.parts.legR, keeper.parts.armL, keeper.parts.armR];
  const nets = [netBack, netL, netR, roof];
  const colliders: Collider[] = [ground, post(POST_ID.left, -postX), post(POST_ID.right, postX), bar, ...nets, goalLine, targetPlane, ...parts];
  return { colliders, ground, goalLine, targetPlane, nets, keeperParts: parts };
}

/** Re-arm everything for a new kick. */
export function rearm(world: PenaltyWorld): void {
  world.goalLine.armed = true;
  world.targetPlane.armed = true;
}

/** True when a ball whose centre is at (x, y) lies entirely inside the goal opening (posts, crossbar, ground). */
export function insideOpening(x: number, y: number, r = WORLD.ballR): boolean {
  return Math.abs(x) + r <= WORLD.halfGoal + 1e-6 && y + r <= WORLD.goalHeight + 1e-6 && y - r >= -1e-3;
}

const SUB = SHOT.substeps;

/** Advance the ball by one 1/60 s step in `SHOT.substeps` swept substeps. Contacts are appended to `events` in time order. */
export function stepBall(world: PenaltyWorld, ball: ProjectileBody, dt: number, events: ContactEvent[]): void {
  const h = dt / SUB;
  for (let i = 0; i < SUB; i++) {
    stepWithCollisions(ball, h, ENV, world.colliders, events, { inertiaK: 0.67, restThreshold: 0.9 });
    // Inside the net the ball loses energy quickly.
    if (ball.z > WORLD.goalZ + WORLD.ballR && Math.abs(ball.x) < WORLD.halfGoal) { const k = Math.exp(-3.2 * h); ball.vx *= k; ball.vy *= k; ball.vz *= k; }
  }
}

// ---- launch from a swipe -----------------------------------------------------------------------------------------------

export type LaunchSolution = { yaw: number; pitch: number; speed: number; spin: number; x: number; y: number };
const cross: PlaneCrossing = { x: 0, y: 0, t: 0, vx: 0, vy: 0, vz: 0, reached: false };

function fly(speed: number, yaw: number, pitch: number, spin: number, x0: number, z0: number): PlaneCrossing {
  const cp = Math.cos(pitch);
  return predictToPlaneZ(ENV, x0, WORLD.ballR, z0, Math.sin(yaw) * cp * speed, Math.sin(pitch) * speed, Math.cos(yaw) * cp * speed, 0, spin, 0, WORLD.goalZ, cross, 1 / 90, 2.2);
}

/**
 * Find the launch direction that sends the ball through (tx, ty) on the goal plane at the given speed and spin, using the
 * same drag, gravity and Magnus model the game flies the ball with (free flight). The lowest pitch that reaches the height
 * wins, so a hard shot stays flat and only a slow, high target needs a lob. If nothing reaches it, the closest try is used and
 * the shot simply falls short: weak shots are weak.
 */
export function solveLaunch(speed: number, spin: number, tx: number, ty: number, x0: number, z0: number, out: LaunchSolution): LaunchSolution {
  let yaw = Math.atan2(tx - x0, WORLD.goalZ - z0);
  let bestPitch = 0.1; let bestErr = Infinity;
  for (let it = 0; it < 3; it++) {
    bestPitch = 0.1; bestErr = Infinity;
    let lowOk = -1;
    for (let deg = 2; deg <= 74; deg += 2) {
      const pitch = (deg * Math.PI) / 180;
      const c = fly(speed, yaw, pitch, spin, x0, z0);
      const err = c.reached ? c.y - ty : -9;
      if (c.reached && Math.abs(err) < 0.12 && lowOk < 0) { lowOk = pitch; }
      if (Math.abs(err) < bestErr) { bestErr = Math.abs(err); bestPitch = pitch; }
    }
    if (lowOk >= 0) bestPitch = lowOk;
    // Refine the pitch with a couple of secant steps.
    for (let r = 0; r < 3; r++) {
      const c = fly(speed, yaw, bestPitch, spin, x0, z0);
      if (!c.reached) break;
      const e = c.y - ty;
      if (Math.abs(e) < 0.02) break;
      const c2 = fly(speed, yaw, bestPitch + 0.01, spin, x0, z0);
      const slope = (c2.y - c.y) / 0.01;
      if (!c2.reached || Math.abs(slope) < 0.5) break;
      bestPitch = Math.min(1.31, Math.max(0.02, bestPitch - e / slope));
    }
    const c = fly(speed, yaw, bestPitch, spin, x0, z0);
    if (c.reached) yaw += Math.atan2(tx - c.x, WORLD.goalZ - z0);
  }
  const c = fly(speed, yaw, bestPitch, spin, x0, z0);
  out.yaw = yaw; out.pitch = bestPitch; out.speed = speed; out.spin = spin; out.x = c.x; out.y = c.y;
  return out;
}

export { PEN_H };
