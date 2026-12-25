import { PerspectiveProjection } from '../shared/projectile/PerspectiveProjection';
import { ProjectileBody } from '../shared/projectile/ProjectileBody';
import { CapsuleCollider, PlaneCollider, RingCollider, stepWithCollisions, type Collider, type ContactEvent } from '../shared/projectile/ProjectileCollision';
import { integrate } from '../shared/projectile/ProjectileIntegrator';
import { samplePath } from '../shared/projectile/TrajectoryPredictor';
import { BACKSPIN, COURT, ENV, SHOT, SURFACES, type ShootingPosition } from './BasketballConfig';

export type BasketWorld = { colliders: Collider[]; floor: PlaneCollider; board: PlaneCollider; rim: RingCollider; bracket: CapsuleCollider; hoopX: number };

/** The court from the ball's point of view: a camera behind the ball, turned to face the hoop. All gameplay stays in world coordinates; only drawing and the swipe direction use this frame. */
export class LaneView {
  proj: PerspectiveProjection;
  px = 0; pz = 0; phi = 0; sinP = 0; cosP = 1;
  constructor(public width: number, focal: number, cy = 290) {
    this.proj = new PerspectiveProjection({ camX: 0, camY: COURT.cameraY, camZ: -COURT.cameraBack, focal, cx: width / 2, cy });
  }
  /** Aim the camera from the ball position at the hoop. */
  setPosition(px: number, pz: number, hoopX: number): void {
    this.px = px; this.pz = pz;
    this.phi = Math.atan2(hoopX - px, COURT.hoopZ - pz);
    this.sinP = Math.sin(this.phi); this.cosP = Math.cos(this.phi);
  }
  project(wx: number, wy: number, wz: number, out: { x: number; y: number; scale: number; depth: number }): void {
    const dx = wx - this.px; const dz = wz - this.pz;
    this.proj.project(dx * this.cosP - dz * this.sinP, wy, dx * this.sinP + dz * this.cosP, out);
  }
}

export function buildWorld(): BasketWorld {
  const C = COURT;
  const world = { hoopX: 0 } as BasketWorld;
  const floor = new PlaneCollider('floor', 0, 1, 0, 0, SURFACES.floor);
  floor.resting = true;
  const boardZ = C.hoopZ + C.boardOffset;
  const board = new PlaneCollider('board', 0, 0, -1, -boardZ, SURFACES.board, 'solid', (x, y) => Math.abs(x - world.hoopX) <= C.boardHalfW && y >= C.boardBottom && y <= C.boardTop);
  const rim = new RingCollider('rim', SURFACES.rim, 24);
  rim.set(0, C.rimY, C.hoopZ, C.rimR, C.rimTube);
  const bracket = new CapsuleCollider('bracket', 0, C.rimY, C.hoopZ + C.rimR, 0, C.rimY, boardZ, 0.03, SURFACES.rim);
  const back = new PlaneCollider('wall', 0, 0, -1, -C.backWallZ, SURFACES.wall);
  const wl = new PlaneCollider('wall', 1, 0, 0, -C.floorHalfW, SURFACES.wall);
  const wr = new PlaneCollider('wall', -1, 0, 0, -C.floorHalfW, SURFACES.wall);
  const ceil = new PlaneCollider('wall', 0, -1, 0, -12, SURFACES.wall);
  world.floor = floor; world.board = board; world.rim = rim; world.bracket = bracket;
  world.colliders = [floor, board, rim, bracket, back, wl, wr, ceil];
  return world;
}

/** Slide the hoop sideways. The rim, its bracket and the backboard window move together. */
export function placeHoop(world: BasketWorld, x: number): void {
  const dx = x - world.hoopX;
  if (dx !== 0) world.rim.moveBy(dx, 0, 0);
  world.hoopX = x;
  const C = COURT;
  world.bracket.set(x, C.rimY, C.hoopZ + C.rimR, x, C.rimY, C.hoopZ + C.boardOffset);
}

export function stepBall(world: BasketWorld, ball: ProjectileBody, dt: number, events: ContactEvent[], onSub?: () => void): void {
  const h = dt / SHOT.substeps;
  for (let i = 0; i < SHOT.substeps; i++) {
    stepWithCollisions(ball, h, ENV, world.colliders, events, { inertiaK: 0.67, restThreshold: 0.8 });
    onSub?.();
  }
}

export type LaunchVec = { vx: number; vy: number; vz: number; wx: number; wy: number; wz: number };

/** Launch velocity and spin for a speed, release pitch and world yaw. The spin is a fixed backspin about the horizontal axis across the travel direction. */
export function launchVector(speed: number, pitch: number, yaw: number, out: LaunchVec): LaunchVec {
  const cp = Math.cos(pitch);
  out.vx = Math.sin(yaw) * cp * speed; out.vy = Math.sin(pitch) * speed; out.vz = Math.cos(yaw) * cp * speed;
  out.wx = -BACKSPIN * Math.cos(yaw); out.wy = 0; out.wz = BACKSPIN * Math.sin(yaw);
  return out;
}

const body = new ProjectileBody({ radius: COURT.ballR, mass: COURT.ballMass });
const lv: LaunchVec = { vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0 };

/** Where a free-flight shot is when it comes down through the rim plane (x, z), or null if it never does. */
export function rimCrossing(x0: number, z0: number, speed: number, pitch: number, yaw: number, out: { x: number; z: number; t: number }): boolean {
  body.place(x0, COURT.releaseY, z0);
  launchVector(speed, pitch, yaw, lv);
  body.launch(lv.vx, lv.vy, lv.vz, lv.wx, lv.wy, lv.wz);
  const dt = 1 / 120;
  for (let i = 0; i < 480; i++) {
    integrate(body, dt, ENV);
    if (body.vy < 0 && body.py > COURT.rimY && body.y <= COURT.rimY) {
      const f = (body.py - COURT.rimY) / ((body.py - body.y) || 1);
      out.x = body.px + (body.x - body.px) * f; out.z = body.pz + (body.z - body.pz) * f; out.t = (i + f) * dt;
      return true;
    }
    if (body.y < 0) return false;
  }
  return false;
}

const hit = { x: 0, z: 0, t: 0 };

/** The launch speed that drops the ball through the rim centre for a given release pitch, found by bisection on the same integrator the game uses. Returns NaN if no speed works. */
export function solveSpeed(pos: ShootingPosition, hoopX: number, pitch: number, shift = 0): number {
  const yaw = Math.atan2(hoopX - pos.x, COURT.hoopZ - pos.z);
  const want = Math.hypot(hoopX - pos.x, COURT.hoopZ - pos.z) - shift;
  let lo = 3; let hi = 18;
  for (let i = 0; i < 28; i++) {
    const mid = (lo + hi) / 2;
    if (!rimCrossing(pos.x, pos.z, mid, pitch, yaw, hit)) { lo = mid; continue; }
    const d = Math.hypot(hit.x - pos.x, hit.z - pos.z);
    if (d < want) lo = mid; else hi = mid;
  }
  const v = (lo + hi) / 2;
  if (!rimCrossing(pos.x, pos.z, v, pitch, yaw, hit)) return NaN;
  return Math.abs(Math.hypot(hit.x - pos.x, hit.z - pos.z) - want) < 0.03 ? v : NaN;
}

/** Sample a shot's path with the exact physics of play (free flight), at most `maxPoints` points. Used by the aiming preview. */
export function previewPath(x0: number, z0: number, speed: number, pitch: number, yaw: number, out: Float32Array, maxPoints: number): number {
  launchVector(speed, pitch, yaw, lv);
  return samplePath(ENV, x0, COURT.releaseY, z0, lv.vx, lv.vy, lv.vz, lv.wx, lv.wy, lv.wz, out, maxPoints, 3, 1 / 120, COURT.rimY - 0.5);
}

/** Moving Hoop: the hoop swings wider and faster as shots pile up. Deterministic in time, so the AI can anticipate it exactly as far as its skill allows. */
export function hoopOffset(shotsTaken: number, time: number): number {
  const amp = Math.min(1.3, 0.4 + 0.07 * shotsTaken);
  const w = Math.min(0.9, 0.6 + 0.02 * shotsTaken);
  return amp * Math.sin(time * w);
}

/** Seconds a free-flight shot takes to come down through the rim plane (NaN if it does not). */
export function flightTime(pos: ShootingPosition, hoopX: number, pitch: number, speed: number): number {
  const yaw = Math.atan2(hoopX - pos.x, COURT.hoopZ - pos.z);
  return rimCrossing(pos.x, pos.z, speed, pitch, yaw, hit) ? hit.t : NaN;
}
