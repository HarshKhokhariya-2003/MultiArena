import { CapsuleCollider } from '../../shared/projectile/ProjectileCollision';
import { SURFACES, KEEPER, WORLD, type KeeperPhysics } from '../PenaltyShootoutConfig';

export type KeeperMode = 'ready' | 'windup' | 'dive' | 'lie' | 'recover';
export type DiveLevel = 0 | 1 | 2;

/** Body parts as capsules in the x-y plane at the keeper's depth. Their shapes follow the pose that is drawn. */
export type KeeperParts = { torso: CapsuleCollider; head: CapsuleCollider; legL: CapsuleCollider; legR: CapsuleCollider; armL: CapsuleCollider; armR: CapsuleCollider };

export type KeeperState = {
  active: boolean;
  mode: KeeperMode;
  /** Hip position (m). */
  x: number;
  hipY: number;
  /** Lean of the body axis in radians; positive leans toward +x. */
  tilt: number;
  targetX: number;
  dir: -1 | 0 | 1;
  level: DiveLevel;
  /** 0..1 progress of the current dive. */
  p: number;
  fromX: number;
  fromHip: number;
  timer: number;
  /** Current velocity of the body (m/s), handed to the ball on contact. */
  vx: number;
  vy: number;
  /** Ball held in the gloves. */
  caught: boolean;
  celebrate: number;
  /** Hand positions after the last pose update (for catching and drawing). */
  handLx: number; handLy: number; handRx: number; handRy: number;
  /** Walk cycle phase (drawing only). */
  step: number;
  parts: KeeperParts;
};

const STAND_HIP = 0.95;
const HIP_AT_LEVEL: readonly [number, number, number] = [0.42, 0.78, 1.25];
const MAX_TILT = 1.22; // about 70 degrees
const R = { torso: 0.2, head: 0.12, leg: 0.11, arm: 0.1 };

const ease = (p: number): number => 1 - (1 - p) * (1 - p);
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

export function createKeeper(): KeeperState {
  const cap = (id: string, r: number): CapsuleCollider => new CapsuleCollider(id, 0, 0, WORLD.keeperZ, 0, 0, WORLD.keeperZ, r, SURFACES.keeper);
  const k: KeeperState = {
    active: true, mode: 'ready', x: 0, hipY: STAND_HIP, tilt: 0, targetX: 0, dir: 0, level: 1, p: 0, fromX: 0, fromHip: STAND_HIP, timer: 0, vx: 0, vy: 0, caught: false, celebrate: 0,
    handLx: 0, handLy: 0, handRx: 0, handRy: 0, step: 0,
    parts: { torso: cap('kp-torso', R.torso), head: cap('kp-head', R.head), legL: cap('kp-legL', R.leg), legR: cap('kp-legR', R.leg), armL: cap('kp-armL', R.arm), armR: cap('kp-armR', R.arm) },
  };
  updateParts(k, KEEPER);
  return k;
}

export function resetKeeper(k: KeeperState, phys: KeeperPhysics = KEEPER): void {
  k.mode = 'ready'; k.x = 0; k.targetX = 0; k.hipY = STAND_HIP; k.tilt = 0; k.dir = 0; k.level = 1; k.p = 0; k.timer = 0; k.vx = 0; k.vy = 0; k.caught = false; k.celebrate = 0;
  updateParts(k, phys);
}

/** Turn the keeper on or off (Target Challenge has none). An inactive keeper has no collision shapes at all. */
export function setKeeperActive(k: KeeperState, active: boolean, phys: KeeperPhysics = KEEPER): void {
  k.active = active;
  updateParts(k, phys);
}

export const keeperCanAct = (k: KeeperState): boolean => k.active && (k.mode === 'ready' || k.mode === 'windup') && !k.caught;

/** Walk toward a spot on the goal line. Ignored once a dive has started. */
export function commandMove(k: KeeperState, worldX: number, phys: KeeperPhysics = KEEPER): void {
  if (!k.active || k.mode !== 'ready') return;
  k.targetX = clamp(Number.isFinite(worldX) ? worldX : 0, -phys.maxX, phys.maxX);
}

/** Dive left (-1), right (+1) or jump straight up (0) at a low, middle or high level. Returns false if the keeper cannot dive now. */
export function commandDive(k: KeeperState, dir: -1 | 0 | 1, level: DiveLevel, phys: KeeperPhysics = KEEPER): boolean {
  if (!k.active || k.mode !== 'ready' || k.caught) return false;
  k.mode = 'windup'; k.dir = dir; k.level = dir === 0 ? 2 : level; k.timer = phys.windup; k.fromX = k.x; k.fromHip = k.hipY; k.p = 0; k.targetX = k.x;
  return true;
}

/** Furthest sideways distance of the hands from the hip during a dive of the given direction (m): used by the AI to judge reach. */
export const diveReach = (phys: KeeperPhysics = KEEPER): number => phys.diveDistance + phys.reach * 0.92;

export function updateKeeper(k: KeeperState, dt: number, phys: KeeperPhysics = KEEPER): void {
  if (!k.active) return;
  const x0 = k.x; const y0 = k.hipY;
  k.celebrate = Math.max(0, k.celebrate - dt);
  switch (k.mode) {
    case 'ready': {
      const d = k.targetX - k.x;
      const stepLen = phys.moveSpeed * dt;
      k.x += Math.abs(d) <= stepLen ? d : Math.sign(d) * stepLen;
      k.hipY += (STAND_HIP - k.hipY) * Math.min(1, dt * 12);
      k.tilt += (0 - k.tilt) * Math.min(1, dt * 12);
      if (Math.abs(d) > 0.01) k.step += dt * 9;
      break;
    }
    case 'windup':
      k.timer -= dt;
      k.hipY += (STAND_HIP - 0.08 - k.hipY) * Math.min(1, dt * 14); // crouch before launching
      if (k.timer <= 0) { k.mode = 'dive'; k.p = 0; k.fromHip = k.hipY; }
      break;
    case 'dive': {
      const T = phys.diveDistance / phys.diveSpeed;
      k.p = Math.min(1, k.p + dt / T);
      const e = ease(k.p);
      k.x = k.fromX + k.dir * phys.diveDistance * e;
      if (k.dir === 0) {
        k.hipY = STAND_HIP + phys.jumpHeight * 1.5 * Math.sin(Math.PI * k.p);
        k.tilt = 0;
      } else {
        const target = k.level === 2 ? HIP_AT_LEVEL[2] + phys.jumpHeight * 0.2 : HIP_AT_LEVEL[k.level];
        // Rise (jump) first for a high dive, then come down: a smooth arc rather than a straight line.
        const arc = k.level === 2 ? Math.sin(Math.PI * k.p) * phys.jumpHeight * 0.6 : 0;
        k.hipY = k.fromHip + (target - k.fromHip) * e + arc;
        k.tilt = k.dir * MAX_TILT * e;
      }
      if (k.p >= 1) { k.mode = 'lie'; k.timer = 0.12; }
      break;
    }
    case 'lie':
      k.timer -= dt;
      if (k.dir === 0) { k.hipY += (STAND_HIP - k.hipY) * Math.min(1, dt * 10); }
      if (k.timer <= 0) { k.mode = 'recover'; k.timer = phys.recovery; k.fromHip = k.hipY; }
      break;
    case 'recover': {
      k.timer -= dt;
      const f = clamp(1 - k.timer / phys.recovery, 0, 1);
      k.hipY = k.fromHip + (STAND_HIP - k.fromHip) * ease(f);
      k.tilt *= 1 - clamp(dt * 5, 0, 1);
      if (k.timer <= 0) { k.mode = 'ready'; k.dir = 0; k.targetX = k.x; k.tilt = 0; k.hipY = STAND_HIP; }
      break;
    }
  }
  k.vx = dt > 0 ? (k.x - x0) / dt : 0;
  k.vy = dt > 0 ? (k.hipY - y0) / dt : 0;
  updateParts(k, phys);
}

/** Place the capsules (and the drawn hands) from the pose. The ready stance has the arms out to the sides; a dive stretches them along the body. */
export function updateParts(k: KeeperState, phys: KeeperPhysics): void {
  const sinT = Math.sin(k.tilt); const cosT = Math.cos(k.tilt);
  const ax = sinT; const ay = cosT;          // body axis (hip -> head)
  const bx = cosT; const by = -sinT;         // body right
  const hx = k.x; const hy = k.hipY; const z = WORLD.keeperZ;
  const sx = hx + ax * 0.58; const sy = hy + ay * 0.58; // shoulder centre
  const P = k.parts;
  P.torso.set(hx, hy, z, sx, sy, z);
  P.head.set(sx + ax * 0.22, sy + ay * 0.22, z, sx + ax * 0.22, sy + ay * 0.22, z);
  P.legL.set(hx - bx * 0.1, hy - by * 0.1, z, hx - bx * 0.16 - ax * 0.92, hy - by * 0.16 - ay * 0.92, z);
  P.legR.set(hx + bx * 0.1, hy + by * 0.1, z, hx + bx * 0.16 - ax * 0.92, hy + by * 0.16 - ay * 0.92, z);
  // Arms: spread in the ready stance, stretched along the body axis in a dive (blend by dive progress).
  const f = k.mode === 'dive' ? ease(k.p) : k.mode === 'lie' ? 1 : k.mode === 'recover' ? clamp(k.timer / phys.recovery, 0, 1) : k.mode === 'windup' ? 0.15 : 0;
  const spread = k.mode === 'ready' && k.celebrate > 0 ? 0.0 : 1 - f;
  const celebrate = k.celebrate > 0 ? 1 : 0;
  const armDir = (side: -1 | 1): { x: number; y: number } => {
    // Ready: out and slightly up. Dive: along the axis (hands above the head). Celebrate: both straight up.
    let dx = side * bx * (0.85 * spread) + ax * (0.45 * spread + f);
    let dy = side * by * (0.85 * spread) + ay * (0.45 * spread + f);
    if (celebrate) { dx = side * 0.25; dy = 1; }
    const l = Math.hypot(dx, dy) || 1;
    return { x: dx / l, y: dy / l };
  };
  const dl = armDir(-1); const dr = armDir(1);
  const rx = sx - bx * 0.2; const ry = sy - by * 0.2;
  const qx = sx + bx * 0.2; const qy = sy + by * 0.2;
  const len = phys.reach;
  P.armL.set(rx, ry, z, rx + dl.x * len, ry + dl.y * len, z);
  P.armR.set(qx, qy, z, qx + dr.x * len, qy + dr.y * len, z);
  k.handLx = rx + dl.x * len; k.handLy = ry + dl.y * len; k.handRx = qx + dr.x * len; k.handRy = qy + dr.y * len;
  for (const c of [P.torso, P.head, P.legL, P.legR, P.armL, P.armR]) { c.vx = k.vx; c.vy = k.vy; c.vz = 0; c.armed = k.active && !k.caught; }
}

export const KEEPER_PART_IDS = ['kp-torso', 'kp-head', 'kp-legL', 'kp-legR', 'kp-armL', 'kp-armR'] as const;
export const isHandContact = (id: string): boolean => id === 'kp-armL' || id === 'kp-armR';
