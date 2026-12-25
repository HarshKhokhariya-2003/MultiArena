import type { EngineContext, GameInput, PlayerId } from '../shared/core/GameTypes';
import { shotPower } from '../shared/gestures/ShotPowerCalculator';
import type { FinishedSwipe } from '../shared/gestures/ShotGesture';
import type { SwipeResult } from '../shared/gestures/SwipeAnalyzer';
import { ASSIST, BB_H, BB_W, COURT, POWER_CURVE, SHOT, START_ZONE_ABOVE } from './BasketballConfig';
import { launchVector, previewPath, solveSpeed, type LaunchVec } from './BasketballPhysics';
import type { BasketballState, BasketShot, Lane } from './BasketballTypes';
import type { BasketballEvent } from './BasketballEngine';

const tmp = { x: 0, y: 0, scale: 0, depth: 0 };
const lv: LaunchVec = { vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0 };
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/** Where the ball rests on this lane's screen (lane-local pixels). */
export function ballScreen(lane: Lane, out: { x: number; y: number }): void {
  lane.view.project(lane.pos.x, COURT.releaseY, lane.pos.z, tmp);
  out.x = tmp.x; out.y = tmp.y;
}

export type AimParams = { power: number; speed: number; pitch: number; viewYaw: number };

/** Turn a measured swipe into a shot: angle -> horizontal aim, length and flick speed -> power, duration -> release angle. No auto-aim. */
export function aimFromSwipe(r: SwipeResult, sensitivity: number, out: AimParams): AimParams {
  out.power = shotPower(r.length, r.releaseSpeed, POWER_CURVE, sensitivity);
  out.speed = SHOT.vMin + out.power * (SHOT.vMax - SHOT.vMin);
  out.pitch = pitchFromDuration(r.duration);
  out.viewYaw = clamp(r.angle * SHOT.yawGain, -SHOT.maxYaw, SHOT.maxYaw);
  return out;
}

export const pitchFromDuration = (d: number): number => SHOT.pitchFlat + (SHOT.pitchHigh - SHOT.pitchFlat) * clamp((d - SHOT.durFlat) / (SHOT.durHigh - SHOT.durFlat), 0, 1);

const aim: AimParams = { power: 0, speed: 0, pitch: 0, viewYaw: 0 };

export function laneFor(s: BasketballState, player: PlayerId): Lane | null {
  if (s.settings.lanes === 2) return s.lanes[player === 'p1' ? 0 : 1];
  return player === s.shooter ? s.lanes[0] : null;
}

const pt = { x: 0, y: 0 };
const bs = { x: 0, y: 0 };

export function handleBasketballInput(s: BasketballState, input: GameInput, ctx: EngineContext<BasketballEvent>): void {
  if (s.finished || input.type !== 'drag') return;
  const lane = laneFor(s, input.player);
  if (!lane) return;
  const flip = s.flip;
  pt.x = (flip ? BB_W - input.x : input.x) - lane.x0;
  pt.y = flip ? BB_H - input.y : input.y;
  const ev = { ...input, x: pt.x, y: pt.y };
  const open = lane.life.phase === 'prepare' && (s.settings.lanes === 1 || s.clock > 0 || s.sudden);
  if (!open) { lane.gesture.cancel(); return; }
  ballScreen(lane, bs);
  // A swipe may begin anywhere in the lower part of the lane (not only on the ball): the aim comes from the swipe itself.
  const top = bs.y - START_ZONE_ABOVE;
  const fin = lane.gesture.handle(ev, ctx.time, (x, y) => y >= top && x >= 0 && x <= lane.width);
  if (fin) launchFromSwipe(s, lane, fin, ctx);
}

const assist = { speed: 0, yaw: 0 };
/** The launch speed and world direction for the swipe currently in `aim`, after the human aim assist. */
function assisted(s: BasketballState, lane: Lane): void {
  assist.speed = aim.speed; assist.yaw = lane.view.phi + aim.viewYaw;
  if ((s.settings.hasAI && lane.owner === 'p2') || s.settings.mode === 'moving') return;
  const ideal = solveSpeed(lane.pos, lane.hoopX, aim.pitch, ASSIST.aimShift);
  if (Number.isFinite(ideal) && Math.abs(assist.speed - ideal) / ideal < ASSIST.speedRange) assist.speed += (ideal - assist.speed) * ASSIST.speedStrength;
  const toHoop = Math.atan2(lane.hoopX - lane.pos.x, COURT.hoopZ - lane.pos.z);
  if (Math.abs(assist.yaw - toHoop) < ASSIST.yawRange) assist.yaw += (toHoop - assist.yaw) * ASSIST.yawStrength;
}

export function launchFromSwipe(s: BasketballState, lane: Lane, fin: FinishedSwipe, ctx: EngineContext<BasketballEvent>): boolean {
  if (!fin.verdict.ok || lane.life.phase !== 'prepare' || lane.shot) return false;
  aimFromSwipe(fin.result, s.settings.sensitivity, aim);
  assisted(s, lane);
  return launchShot(s, lane, assist.speed, aim.pitch, assist.yaw, aim.power, ctx);
}

export function launchShot(s: BasketballState, lane: Lane, speed: number, pitch: number, worldYaw: number, power: number, ctx: EngineContext<BasketballEvent>): boolean {
  if (!lane.life.advance('flight')) return false;
  const b = lane.ball;
  b.place(lane.pos.x, COURT.releaseY, lane.pos.z);
  launchVector(speed, pitch, worldYaw, lv);
  b.launch(lv.vx, lv.vy, lv.vz, lv.wx, lv.wy, lv.wz);
  s.shotCounter++;
  const shot: BasketShot = { id: s.shotCounter, age: 0, power, rimHits: 0, boardHits: 0, floorHits: 0, wasAbove: false, fromBelow: false, scored: false, resolved: false, points: 0, clean: false, bank: false, three: false, bonus: 0 };
  lane.shot = shot; lane.trailN = 0; lane.trailHead = 0; lane.shotsTaken++;
  ctx.sound('bbRelease', 0.4 + power * 0.5); ctx.haptic('light');
  ctx.emit({ type: 'launched', player: lane.owner });
  return true;
}

/** Recompute the aiming preview, but only when the swipe changed since last time. Bounded: at most 40 points. */
export function updatePreview(s: BasketballState, lane: Lane): void {
  const g = lane.gesture;
  if (lane.previewKey === g.version) return;
  lane.previewKey = g.version;
  if (!g.active || !s.settings.guide || (s.settings.hasAI && lane.owner === 'p2')) { lane.previewN = 0; return; }
  const r = g.peek();
  if (r.length < 14) { lane.previewN = 0; return; }
  aimFromSwipe(r, s.settings.sensitivity, aim);
  assisted(s, lane);
  lane.previewN = previewPath(lane.pos.x, lane.pos.z, assist.speed, aim.pitch, assist.yaw, lane.preview, 40);
}
