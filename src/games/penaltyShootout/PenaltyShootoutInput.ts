import type { EngineContext, GameInput, PlayerId } from '../shared/core/GameTypes';
import { shotPower } from '../shared/gestures/ShotPowerCalculator';
import type { FinishedSwipe } from '../shared/gestures/ShotGesture';
import { BALL_PICKUP_RADIUS, PEN_H, PEN_W, POWER_CURVE, SHOT, WORLD } from './PenaltyShootoutConfig';
import { commandDive, commandMove, keeperCanAct, type DiveLevel } from './goalkeeper/GoalkeeperController';
import { PROJECTION, solveLaunch, type LaunchSolution } from './PenaltyShootoutPhysics';
import type { PenaltyState, ShotInfo } from './PenaltyShootoutTypes';
import { shotLaunchSound } from './PenaltyShootoutAudio';

const sol: LaunchSolution = { yaw: 0, pitch: 0, speed: 0, spin: 0, x: 0, y: 0 };
const tmpP = { x: 0, y: 0, scale: 0, depth: 0 };
const tmpW = { x: 0, y: 0, z: 0 };
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/** Screen position of the ball resting on the spot. */
export function ballScreen(out: { x: number; y: number }): void {
  PROJECTION.project(0, WORLD.ballR, WORLD.spotZ, tmpP);
  out.x = tmpP.x; out.y = tmpP.y;
}

/** The picture is turned 180 degrees when player 2 shoots in local play, so touches are turned back before use. */
export function toWorldScreen(s: Pick<PenaltyState, 'flip'>, x: number, y: number, out: { x: number; y: number }): void {
  out.x = s.flip ? PEN_W - x : x;
  out.y = s.flip ? PEN_H - y : y;
}

const pt = { x: 0, y: 0 };
const bs = { x: 0, y: 0 };
const nearBall = (x: number, y: number): boolean => { ballScreen(bs); return Math.hypot(x - bs.x, y - bs.y) <= BALL_PICKUP_RADIUS; };

export function handlePenaltyInput(s: PenaltyState, input: GameInput, ctx: EngineContext<any>): void {
  if (s.finished || input.type !== 'drag') return;
  const phase = s.life.phase;
  const player: PlayerId = input.player;
  toWorldScreen(s, input.x, input.y, pt);
  const ev = { ...input, x: pt.x, y: pt.y };
  if (player === s.shooter) {
    // Only the shooter's gesture can launch the ball, and only while the ball is on the spot.
    if (phase !== 'prepare') { s.gestures[player].cancel(); return; }
    const fin = s.gestures[player].handle(ev, ctx.time, nearBall);
    if (fin) launchFromSwipe(s, fin, ctx);
  } else if (player === s.keeperPlayer) {
    if (phase === 'prepare' || phase === 'flight') handleKeeperGesture(s, ev, ctx.time);
  }
}

export function launchFromSwipe(s: PenaltyState, fin: FinishedSwipe, ctx: EngineContext<any>): boolean {
  if (!fin.verdict.ok || s.life.phase !== 'prepare' || s.shot) return false;
  const r = fin.result;
  const power = shotPower(r.length, r.releaseSpeed, POWER_CURVE, s.settings.sensitivity);
  const speed = SHOT.vMin + power * (SHOT.vMax - SHOT.vMin);
  ballScreen(bs);
  PROJECTION.unproject(bs.x + r.dx * SHOT.reach, bs.y + r.dy * SHOT.reach, WORLD.goalZ, tmpW);
  const tx = clamp(tmpW.x, -SHOT.maxAimX, SHOT.maxAimX);
  const ty = clamp(tmpW.y, SHOT.minAimY, SHOT.maxAimY);
  let spin = 0;
  const c = r.curvature;
  if (Math.abs(c) > SHOT.curveDeadzone) spin = -Math.sign(c) * Math.min(1, (Math.abs(c) - SHOT.curveDeadzone) / (SHOT.curveFull - SHOT.curveDeadzone)) * SHOT.maxSpin;
  return launchShot(s, ctx, { power, speed, tx, ty, spin });
}

export type ShotParams = { power: number; speed: number; tx: number; ty: number; spin: number };

/** Launch the ball at an aim point. Human and AI swipes both arrive here through the same gesture path. */
export function launchShot(s: PenaltyState, ctx: EngineContext<any>, p: ShotParams): boolean {
  if (!s.life.advance('flight')) return false;
  solveLaunch(p.speed, p.spin, p.tx, p.ty, 0, WORLD.spotZ, sol);
  const e = ((SHOT.errBase + SHOT.errPower * p.power) * Math.PI) / 180;
  const yaw = sol.yaw + (ctx.rng.next() + ctx.rng.next() - 1) * e;
  const pitch = clamp(sol.pitch + (ctx.rng.next() + ctx.rng.next() - 1) * e * 0.7, 0.02, 1.4);
  const cp = Math.cos(pitch);
  const b = s.ball;
  b.place(0, WORLD.ballR, WORLD.spotZ);
  b.launch(Math.sin(yaw) * cp * p.speed, Math.sin(pitch) * p.speed, Math.cos(yaw) * cp * p.speed, 0, p.spin, 0);
  const shot: ShotInfo = {
    id: s.life.shotId, shooter: s.shooter, power: p.power, curve: p.spin / SHOT.maxSpin, curved: Math.abs(p.spin) > SHOT.maxSpin * 0.18,
    chip: p.power < SHOT.chipPower && p.ty > SHOT.chipHeight, keeperTouched: false, caught: false, postHit: false, goal: false,
    crossedOutside: false, targetPoints: 0, age: 0, settle: 0, resolved: false,
  };
  s.shot = shot;
  s.trailN = 0; s.trailHead = 0;
  shotLaunchSound(ctx, p.power);
  ctx.emit({ type: 'launched', shooter: s.shooter });
  return true;
}

export const KEEPER_SWIPE = { minLength: 38, minSpeed: 280, tapMax: 14, tapTime: 0.28 };

function handleKeeperGesture(s: PenaltyState, input: Extract<GameInput, { type: 'drag' }>, t: number): void {
  const g = s.keeperGesture[input.player];
  const k = s.keeper;
  if (!k.active) return;
  if (input.phase === 'start') { g.active = true; g.sx = g.lx = input.x; g.sy = g.ly = input.y; g.st = t; }
  else if (!g.active) return;
  if (input.phase === 'start' || input.phase === 'move') {
    g.lx = input.x; g.ly = input.y;
    PROJECTION.unproject(input.x, input.y, WORLD.keeperZ, tmpW);
    commandMove(k, tmpW.x);
    return;
  }
  g.active = false;
  const dx = input.x - g.sx; const dy = input.y - g.sy;
  const len = Math.hypot(dx, dy);
  const dur = Math.max(1e-3, t - g.st);
  if (!keeperCanAct(k)) return;
  if (len <= KEEPER_SWIPE.tapMax && dur <= KEEPER_SWIPE.tapTime) { commandDive(k, 0, 2); return; }
  if (len >= KEEPER_SWIPE.minLength && len / dur >= KEEPER_SWIPE.minSpeed) {
    if (Math.abs(dx) < 0.35 * len && dy < 0) { commandDive(k, 0, 2); return; }
    const dir: -1 | 1 = dx >= 0 ? 1 : -1;
    const level: DiveLevel = dy < -0.35 * len ? 2 : dy > 0.35 * len ? 0 : 1;
    commandDive(k, dir, level);
  }
}

export function cancelAllGestures(s: PenaltyState): void {
  for (const id of ['p1', 'p2'] as const) { s.gestures[id].cancel(); s.keeperGesture[id].active = false; }
}
