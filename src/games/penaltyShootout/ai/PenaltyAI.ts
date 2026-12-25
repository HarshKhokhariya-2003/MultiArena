import type { AIController } from '../../shared/ai/AIController';
import type { SeededRandom } from '../../shared/ai/SeededRandom';
import type { GameConfiguration, GameInput } from '../../shared/core/GameTypes';
import { SwipeRecorder, analyzeSwipe, newSwipeResult } from '../../shared/gestures/SwipeAnalyzer';
import { shotPower } from '../../shared/gestures/ShotPowerCalculator';
import { InputScript, swipePoints } from '../../shared/sports/ScriptedInput';
import { predictToPlaneZ, type PlaneCrossing } from '../../shared/projectile/TrajectoryPredictor';
import { ENV, KEEPER, KEEPER_AI, POWER_CURVE, SHOOTER_AI, SHOT, WORLD, type GoalkeeperAIProfile, type ShooterAIProfile } from '../PenaltyShootoutConfig';
import { PROJECTION } from '../PenaltyShootoutPhysics';
import { ballScreen } from '../PenaltyShootoutInput';
import { diveReach } from '../goalkeeper/GoalkeeperController';
import type { PenaltyState } from '../PenaltyShootoutTypes';

const NONE: readonly GameInput[] = [];
const tmp = { x: 0, y: 0, scale: 0, depth: 0 };
const cross: PlaneCrossing = { x: 0, y: 0, t: 0, vx: 0, vy: 0, vz: 0, reached: false };
const rec = new SwipeRecorder(160);
const res = newSwipeResult();

/** Approximately normal random number (sum of three uniforms), scaled to the given deviation. */
const gauss = (rng: SeededRandom, sd: number): number => (rng.next() + rng.next() + rng.next() - 1.5) * 2 * sd;

/** Power a scripted swipe would produce, measured with the same analyser the game uses on real touches. */
export function scriptedPower(sx: number, sy: number, ex: number, ey: number, dur: number, bulge: number, sens: number): { power: number; curvature: number } {
  const pts = swipePoints(sx, sy, ex, ey, dur, bulge);
  rec.begin(pts[0].x, pts[0].y, 0);
  for (let i = 1; i < pts.length; i++) rec.add(pts[i].x, pts[i].y, pts[i].t);
  analyzeSwipe(rec, res);
  rec.clear();
  return { power: shotPower(res.length, res.releaseSpeed, POWER_CURVE, sens), curvature: res.curvature };
}

/** The duration whose power is closest to the wanted one. */
export function durationForPower(sx: number, sy: number, ex: number, ey: number, bulge: number, want: number, sens: number): number {
  let best = 0.2; let err = Infinity;
  for (let d = 0.07; d <= 0.62; d += 0.03) {
    const p = scriptedPower(sx, sy, ex, ey, d, bulge, sens).power;
    if (Math.abs(p - want) < err) { err = Math.abs(p - want); best = d; }
  }
  return best;
}

/**
 * The computer player for Penalty Shootout. It never touches game state: it schedules finger events (drags) that go through
 * the same gesture analysis, power curve, shot solver and keeper limits as a person's touches. As keeper it learns nothing before
 * the ball is kicked and then only reacts after its reaction delay, from the ball's position and velocity at that moment.
 */
export class PenaltyAI implements AIController<PenaltyState> {
  private readonly script = new InputScript();
  private suspended = false;
  private plannedShot = -1;
  private plannedKeeper = -1;
  private plannedDive = -1;
  private planKickSeen = -1;
  private readonly shooter: ShooterAIProfile;
  private readonly keeper: GoalkeeperAIProfile;

  constructor(private readonly player: 'p1' | 'p2', difficulty: GameConfiguration['difficulty'], private readonly rng: SeededRandom) {
    this.shooter = SHOOTER_AI[difficulty];
    this.keeper = KEEPER_AI[difficulty];
  }

  update(s: Readonly<PenaltyState>, dt: number): readonly GameInput[] {
    if (this.suspended || s.finished) return NONE;
    if (this.planKickSeen !== s.kick) { this.planKickSeen = s.kick; this.script.clear(); }
    const phase = s.life.phase;
    if (phase === 'prepare' && s.shooter === this.player && this.plannedShot !== s.kick) { this.plannedShot = s.kick; this.planShot(s); }
    if (phase === 'prepare' && s.keeperPlayer === this.player && s.keeper.active && this.plannedKeeper !== s.kick) { this.plannedKeeper = s.kick; this.planPosition(s); }
    if (phase === 'flight' && s.keeperPlayer === this.player && s.keeper.active && s.shot && this.plannedDive !== s.kick && s.shot.age >= this.keeper.reaction) {
      this.plannedDive = s.kick; this.planDive(s);
    }
    return this.script.update(dt);
  }

  private planShot(s: Readonly<PenaltyState>): void {
    const p = this.shooter; const rng = this.rng;
    const kx = s.keeper.active ? s.keeper.x : 0;
    let side: 1 | -1 = rng.chance(0.5) ? 1 : -1;
    if (s.keeper.active && rng.chance(p.readsKeeper)) side = Math.abs(kx) > 0.25 ? (kx > 0 ? -1 : 1) : side;
    const corner = rng.chance(p.cornerChance);
    let tx = side * (corner ? rng.range(2.7, 3.35) : rng.range(0.7, 2.2));
    let ty = corner ? (rng.chance(0.55) ? rng.range(0.3, 0.7) : rng.range(1.85, 2.25)) : rng.range(0.4, 1.7);
    if (s.settings.mode === 'target') {
      const t = s.targets.length ? s.targets[rng.int(0, s.targets.length - 1)] : null;
      if (t && rng.chance(0.4 + 0.5 * p.cornerChance)) { tx = t.x; ty = t.y; }
    }
    tx += gauss(rng, p.aimError); ty += gauss(rng, p.aimError * 0.6);
    if (rng.chance(p.slipChance)) { if (rng.chance(0.5)) ty += 1.6; else tx += side * 1.4; }
    const power = p.powerMin + rng.next() * (p.powerMax - p.powerMin);
    const curve = rng.chance(p.curveChance) ? (rng.chance(0.5) ? 1 : -1) : 0;
    ballScreen(tmp);
    const sx = tmp.x; const sy = tmp.y;
    PROJECTION.project(Math.max(-SHOT.maxAimX, Math.min(SHOT.maxAimX, tx)), Math.max(SHOT.minAimY, Math.min(SHOT.maxAimY, ty)), WORLD.goalZ, tmp);
    const ex = sx + (tmp.x - sx) / SHOT.reach; const ey = sy + (tmp.y - sy) / SHOT.reach;
    const len = Math.hypot(ex - sx, ey - sy);
    const bulge = curve * 0.16 * len;
    const dur = durationForPower(sx, sy, ex, ey, bulge, power, s.settings.sensitivity);
    this.script.swipe(this.player, p.prepare + rng.next() * 0.5, sx, sy, ex, ey, dur, bulge);
  }

  /** Before the kick the keeper just shuffles a little around the centre; it knows nothing about the shot. */
  private planPosition(s: Readonly<PenaltyState>): void {
    const x = this.rng.range(-0.7, 0.7) * this.keeper.moveFactor;
    PROJECTION.project(x, 0.9, WORLD.keeperZ, tmp);
    this.script.point(this.player, 0.25 + this.rng.next() * 0.4, tmp.x, tmp.y, 0.4);
    void s;
  }

  private planDive(s: Readonly<PenaltyState>): void {
    const p = this.keeper; const rng = this.rng; const b = s.ball; const k = s.keeper;
    predictToPlaneZ(ENV, b.x, b.y, b.z, b.vx, b.vy, b.vz, 0, p.readsSpin ? b.wy : 0, 0, WORLD.keeperZ, cross, 1 / 90, 2.2);
    if (!cross.reached) return;
    const t = cross.t;
    const px = cross.x + gauss(rng, p.predictionError);
    const py = Math.max(0, cross.y + gauss(rng, p.predictionError * 0.6));
    if (py > 3.2 || Math.abs(px) > 6) return; // the ball is not heading for the goal
    const dx = px - k.x;
    PROJECTION.project(k.x, 0.9, WORLD.keeperZ, tmp);
    const kx = tmp.x; const ky = tmp.y;
    const fall = KEEPER.diveDistance / KEEPER.diveSpeed;
    if (Math.abs(dx) <= 0.5) {
      if (py > 1.55) {
        // Jump for a high ball, timed to be at full height when it arrives.
        this.script.point(this.player, Math.max(0, t - KEEPER.windup - fall * 0.5), kx, ky, 0.1);
      } else {
        PROJECTION.project(px, 0.9, WORLD.keeperZ, tmp);
        this.script.point(this.player, 0, tmp.x, tmp.y, 0.4);
      }
      return;
    }
    let dir: 1 | -1 = dx > 0 ? 1 : -1;
    if (rng.chance(p.wrongDive)) dir = dir === 1 ? -1 : 1;
    const level = py < 0.75 ? 0 : py < 1.6 ? 1 : 2;
    const reachable = Math.abs(dx) <= diveReach() + p.reachMargin + 0.6;
    if (!reachable && !rng.chance(0.5)) return;
    const lead = KEEPER.windup + fall * (0.6 + 0.35 * (1 - p.positioning));
    const wait = Math.max(0, t - lead);
    const dur = 0.12;
    const ex = kx + dir * 110; const ey = ky + (level === 2 ? -70 : level === 0 ? 70 : 0);
    this.script.swipe(this.player, Math.max(0, wait - dur), kx, ky, ex, ey, dur, 0, 1);
  }

  suspend(): void { this.suspended = true; this.script.clear(); }
  resume(): void { this.suspended = false; }
  dispose(): void { this.suspended = true; this.script.clear(); }
}

export function createPenaltyAI(config: GameConfiguration, rng: SeededRandom): PenaltyAI {
  return new PenaltyAI('p2', config.difficulty, rng);
}
