import type { PlayerId } from '../shared/core/GameTypes';
import { clamp } from '../shared/physics/Vector2';
import type { AirHockeyPhysicsParams } from './AirHockeyConfig';
import { ARENA, BOTTOM_Y, CENTER_X, CORNER, MID_Y, TOP_Y } from './AirHockeyGeometry';

export type V2 = { x: number; y: number };

/**
 * Puck velocity after a striker hit. The striker is kinematic, so it is not moved by the puck; `strikerMass` sets how
 * much of its closing speed it hands over: a heavy striker passes almost all of it, a light one less. The change in
 * puck speed is capped at `maxHitImpulse` and the result at `maxPuckSpeed`. Returns null when the puck is already
 * moving away from the striker (no hit to resolve). `nx,ny` is the unit normal from the striker toward the puck.
 */
export function strikerPuckResponse(p: AirHockeyPhysicsParams, puckV: V2, strikerV: V2, nx: number, ny: number): { vx: number; vy: number; closing: number } | null {
  const rel = (puckV.x - strikerV.x) * nx + (puckV.y - strikerV.y) * ny;
  if (!(rel < -1e-6)) return null;
  const share = p.strikerMass / (p.strikerMass + p.puckMass);
  const dv = Math.min(-rel * (1 + p.strikerRestitution) * share, p.maxHitImpulse);
  let vx = puckV.x + nx * dv;
  let vy = puckV.y + ny * dv;
  const sp = Math.hypot(vx, vy);
  if (sp > p.maxPuckSpeed) { vx = (vx / sp) * p.maxPuckSpeed; vy = (vy / sp) * p.maxPuckSpeed; }
  return { vx, vy, closing: -rel };
}

const SQRT2 = Math.SQRT2;

/** The two goal posts at the end of a player's goal mouth: the end the player defends. */
export const postsFor = (player: PlayerId, p: AirHockeyPhysicsParams): V2[] => {
  const y = player === 'p1' ? BOTTOM_Y : TOP_Y;
  return [{ x: CENTER_X - p.goalWidth / 2, y }, { x: CENTER_X + p.goalWidth / 2, y }];
};

/**
 * Where a striker may be: on its own half (never past the centre line), inside the table by its radius, outside the
 * diagonal corner guards and clear of the goal posts, so it can never enter the goal mouth. Pure and idempotent.
 */
export function clampStriker(p: AirHockeyPhysicsParams, player: PlayerId, x: number, y: number): V2 {
  const r = p.strikerRadius;
  const gap = 2;
  const minX = ARENA.x + r;
  const maxX = ARENA.x + ARENA.width - r;
  const minY = player === 'p1' ? MID_Y + r + gap : TOP_Y + r;
  const maxY = player === 'p1' ? BOTTOM_Y - r : MID_Y - r - gap;
  let px = Number.isFinite(x) ? x : CENTER_X;
  let py = Number.isFinite(y) ? y : (player === 'p1' ? BOTTOM_Y - 90 : TOP_Y + 90);
  const farY = player === 'p1' ? BOTTOM_Y : TOP_Y;
  for (let pass = 0; pass < 3; pass++) {
    px = clamp(px, minX, maxX);
    py = clamp(py, minY, maxY);
    // Diagonal corner guards at the far end.
    for (const cornerX of [ARENA.x, ARENA.x + ARENA.width]) {
      const sx = cornerX === ARENA.x ? 1 : -1; // direction into the table along x
      const sy = player === 'p1' ? -1 : 1; // direction into the table along y
      const dx = (px - cornerX) * sx;
      const dy = (py - farY) * sy;
      const d = (dx + dy - CORNER) / SQRT2;
      if (d < r) {
        const t = (r - d) / SQRT2;
        px += sx * t;
        py += sy * t;
      }
    }
    // Goal posts.
    for (const post of postsFor(player, p)) {
      const ddx = px - post.x;
      const ddy = py - post.y;
      const dist = Math.hypot(ddx, ddy);
      const min = r + p.postRadius + 1;
      if (dist < min) {
        if (dist < 1e-6) { py += min; continue; }
        px = post.x + (ddx / dist) * min;
        py = post.y + (ddy / dist) * min;
      }
    }
  }
  return { x: clamp(px, minX, maxX), y: clamp(py, minY, maxY) };
}

/**
 * Next striker velocity (2D): ease toward the target at no more than `maxSpeed`, change velocity by at most
 * `accel * dt`. Position limits are applied by the caller through `clampStriker`.
 */
export function strikerVelocity(pos: V2, vel: V2, target: V2, dt: number, maxSpeed: number, accel: number, out: V2): V2 {
  if (!(dt > 0)) { out.x = 0; out.y = 0; return out; }
  let dx = (target.x - pos.x) * 22;
  let dy = (target.y - pos.y) * 22;
  const dm = Math.hypot(dx, dy);
  if (dm > maxSpeed) { dx = (dx / dm) * maxSpeed; dy = (dy / dm) * maxSpeed; }
  let ax = dx - vel.x;
  let ay = dy - vel.y;
  const am = Math.hypot(ax, ay);
  const limit = accel * dt;
  if (am > limit) { ax = (ax / am) * limit; ay = (ay / am) * limit; }
  let vx = vel.x + ax;
  let vy = vel.y + ay;
  const vm = Math.hypot(vx, vy);
  if (vm > maxSpeed) { vx = (vx / vm) * maxSpeed; vy = (vy / vm) * maxSpeed; }
  out.x = Number.isFinite(vx) ? vx : 0;
  out.y = Number.isFinite(vy) ? vy : 0;
  return out;
}

/**
 * A goal counts only when the puck centre crosses a goal line (top or bottom end) between two steps, inside the
 * goal mouth. Returns the player who scored: the puck at the top goal scores for p1, at the bottom for p2.
 */
export function detectGoal(prev: V2, cur: V2, p: AirHockeyPhysicsParams): PlayerId | null {
  const half = p.goalWidth / 2;
  const crossX = (y: number): number => {
    const dy = cur.y - prev.y;
    return dy === 0 ? cur.x : prev.x + ((cur.x - prev.x) * (y - prev.y)) / dy;
  };
  if (prev.y >= TOP_Y && cur.y < TOP_Y && Math.abs(crossX(TOP_Y) - CENTER_X) <= half) return 'p1';
  if (prev.y <= BOTTOM_Y && cur.y > BOTTOM_Y && Math.abs(crossX(BOTTOM_Y) - CENTER_X) <= half) return 'p2';
  return null;
}

/** True when the puck is out of the table through anywhere other than a goal mouth. */
export function leftTableIllegally(pos: V2, p: AirHockeyPhysicsParams): boolean {
  const out = pos.y < TOP_Y || pos.y > BOTTOM_Y || pos.x < ARENA.x || pos.x > ARENA.x + ARENA.width;
  if (!out) return false;
  const inMouth = Math.abs(pos.x - CENTER_X) <= p.goalWidth / 2 && (pos.y < TOP_Y || pos.y > BOTTOM_Y);
  return !inMouth;
}

/**
 * Frees a puck that a striker has squeezed against a wall: pushes it out along the line from the striker, keeps it on
 * the table, and if a wall leaves no room slides it along that wall to the free side. Returns true when it moved the
 * puck. The puck leaves with at least a minimum escape speed, away from the striker.
 */
export function unstickPuck(p: AirHockeyPhysicsParams, puckPos: V2, puckVel: V2, strikerPos: V2): boolean {
  const R = p.strikerRadius + p.puckRadius;
  let dx = puckPos.x - strikerPos.x;
  let dy = puckPos.y - strikerPos.y;
  let dist = Math.hypot(dx, dy);
  if (dist >= R - 0.5) return false;
  if (dist < 1e-6) { dx = 0; dy = puckPos.y < MID_Y ? 1 : -1; dist = 1; }
  const rp = p.puckRadius;
  const minX = ARENA.x + rp;
  const maxX = ARENA.x + ARENA.width - rp;
  const minY = TOP_Y + rp;
  const maxY = BOTTOM_Y - rp;
  const wantX = strikerPos.x + (dx / dist) * (R + 0.5);
  const wantY = strikerPos.y + (dy / dist) * (R + 0.5);
  let px = clamp(wantX, minX, maxX);
  let py = clamp(wantY, minY, maxY);
  const hitX = px !== wantX;
  const hitY = py !== wantY;
  if (Math.hypot(px - strikerPos.x, py - strikerPos.y) < R) {
    if (hitX && !hitY) {
      // Against a side wall: slide along it, away from the striker, to the point exactly R from the striker.
      const dirY = Math.sign(wantY - strikerPos.y) || (strikerPos.y < MID_Y ? 1 : -1);
      py = clamp(strikerPos.y + dirY * (Math.sqrt(Math.max(0, R * R - (px - strikerPos.x) ** 2)) + 0.5), minY, maxY);
    } else if (hitY && !hitX) {
      // Against an end wall.
      const dirX = Math.sign(wantX - strikerPos.x) || (strikerPos.x < CENTER_X ? 1 : -1);
      px = clamp(strikerPos.x + dirX * (Math.sqrt(Math.max(0, R * R - (py - strikerPos.y) ** 2)) + 0.5), minX, maxX);
    }
  }
  puckPos.x = px;
  puckPos.y = py;
  const ex = px - strikerPos.x;
  const ey = py - strikerPos.y;
  const em = Math.hypot(ex, ey) || 1;
  const sp = Math.min(p.maxPuckSpeed, Math.max(260, Math.hypot(puckVel.x, puckVel.y)));
  puckVel.x = (ex / em) * sp;
  puckVel.y = (ey / em) * sp;
  return true;
}

/**
 * Keeps the puck inside the table walls after a kinematic striker has pushed it. Side walls always hold; the end
 * walls hold except across a goal mouth, where the puck is free to travel into the goal. Velocity into a wall is removed.
 */
export function confinePuck(p: AirHockeyPhysicsParams, pos: V2, vel: V2): boolean {
  const rp = p.puckRadius;
  let moved = false;
  const minX = ARENA.x + rp;
  const maxX = ARENA.x + ARENA.width - rp;
  if (pos.x < minX) { pos.x = minX; if (vel.x < 0) vel.x = 0; moved = true; }
  else if (pos.x > maxX) { pos.x = maxX; if (vel.x > 0) vel.x = 0; moved = true; }
  const inMouth = Math.abs(pos.x - CENTER_X) < p.goalWidth / 2 - rp * 0.5;
  if (!inMouth) {
    const minY = TOP_Y + rp;
    const maxY = BOTTOM_Y - rp;
    if (pos.y < minY) { pos.y = minY; if (vel.y < 0) vel.y = 0; moved = true; }
    else if (pos.y > maxY) { pos.y = maxY; if (vel.y > 0) vel.y = 0; moved = true; }
  }
  return moved;
}
