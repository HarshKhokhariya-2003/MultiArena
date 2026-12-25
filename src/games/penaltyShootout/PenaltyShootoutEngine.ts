import type { EngineContext, GameConfiguration, GameInput, GameModule, PlayerId } from '../shared/core/GameTypes';
import { ParticleSystem } from '../shared/rendering/ParticleSystem';
import { ProjectileBody } from '../shared/projectile/ProjectileBody';
import { ShotGesture } from '../shared/gestures/ShotGesture';
import { ShotLifecycle } from '../shared/sports/ShotLifecycle';
import { AttemptManager } from '../shared/sports/AttemptManager';
import { splitZones } from '../shared/input/ControlZones';
import type { ControlZone } from '../shared/input/InputTypes';
import { KEEPER, PEN_H, PEN_W, SHOT, SWIPE_LIMITS, WORLD, resolvePenaltySettings, validatePenaltyOptions, type PenaltySettings } from './PenaltyShootoutConfig';
import type { KeeperGestureState, PenaltyState, PlayerPenaltyStats, ShotOutcome, Target } from './PenaltyShootoutTypes';
import { buildWorld, insideOpening, PROJECTION, rearm, stepBall } from './PenaltyShootoutPhysics';
import { createKeeper, isHandContact, resetKeeper, setKeeperActive, updateKeeper } from './goalkeeper/GoalkeeperController';
import { decideShootout, shooterForKick } from './PenaltyShootoutRules';
import { cancelAllGestures, handlePenaltyInput } from './PenaltyShootoutInput';
import { impactSound, resultSound, whistle } from './PenaltyShootoutAudio';
import { createPlayerStats, penaltyStatsRecord, recordShot } from './PenaltyShootoutStatistics';
import { createPenaltyAI } from './ai/PenaltyAI';
import { createPenaltyRenderer } from './PenaltyShootoutScene';

export type PenaltyEvent =
  | { type: 'launched'; shooter: PlayerId }
  | { type: 'dive' }
  | { type: 'resolved'; outcome: ShotOutcome; shooter: PlayerId };

export const TRAIL_LEN = 24;
type Ctx = EngineContext<PenaltyEvent>;

const tmp = { x: 0, y: 0, scale: 0, depth: 0 };
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

function newKeeperGesture(): KeeperGestureState { return { active: false, sx: 0, sy: 0, st: 0, lx: 0, ly: 0 }; }

export function createPenaltyState(config: GameConfiguration, ctx: Pick<Ctx, 'rng'>): PenaltyState {
  const settings: PenaltySettings = resolvePenaltySettings(config);
  const keeper = createKeeper();
  const s: PenaltyState = {
    settings, time: 0, life: new ShotLifecycle(), kick: 0, shooter: 'p1', keeperPlayer: 'p2', flip: false,
    ball: new ProjectileBody({ radius: WORLD.ballR, mass: WORLD.ballMass, restitution: 0.6 }),
    keeper, world: buildWorld(keeper),
    gestures: { p1: new ShotGesture('p1', SWIPE_LIMITS), p2: new ShotGesture('p2', SWIPE_LIMITS) },
    keeperGesture: { p1: newKeeperGesture(), p2: newKeeperGesture() },
    attempts: new AttemptManager(settings.attempts), sudden: false, targets: [], shot: null, lastOutcome: null, banner: null,
    events: [], particles: new ParticleSystem(160, 260), trail: new Float32Array(TRAIL_LEN * 3), trailN: 0, trailHead: 0, bumps: [],
    stats: { p1: createPlayerStats(), p2: createPlayerStats() } as Record<PlayerId, PlayerPenaltyStats>,
    history: [], finished: false, winner: null, hold: 0, shake: 0,
  };
  beginKick(s, ctx, true);
  return s;
}

/** A fresh set of targets for a Target Challenge kick: big targets are worth little, small corner ones a lot. */
export function makeTargets(rng: Pick<Ctx['rng'], 'next'>): Target[] {
  const jx = (): number => (rng.next() - 0.5) * 0.3;
  const jy = (): number => (rng.next() - 0.5) * 0.2;
  return [
    { x: -2.9 + jx(), y: 2.0 + jy(), r: 0.34, points: 3 },
    { x: 2.9 + jx(), y: 2.0 + jy(), r: 0.34, points: 3 },
    { x: -2.9 + jx(), y: 0.55 + jy(), r: 0.36, points: 3 },
    { x: 2.9 + jx(), y: 0.55 + jy(), r: 0.36, points: 3 },
    { x: -1.1 + jx(), y: 1.25 + jy(), r: 0.5, points: 2 },
    { x: 1.1 + jx(), y: 1.25 + jy(), r: 0.5, points: 2 },
    { x: 0 + jx(), y: 1.2 + jy(), r: 0.7, points: 1 },
  ];
}

/** Put everything back on the spot and hand the roles to the next kicker. */
export function beginKick(s: PenaltyState, ctx: Pick<Ctx, 'rng'>, first = false): void {
  if (first) { s.life.phase = 'prepare'; s.life.elapsed = 0; } else s.life.advance('prepare');
  s.shooter = shooterForKick(s.kick);
  s.keeperPlayer = s.shooter === 'p1' ? 'p2' : 'p1';
  s.flip = s.settings.local && s.shooter === 'p2';
  s.shot = null; s.hold = 0; s.events.length = 0; s.bumps.length = 0; s.trailN = 0; s.trailHead = 0; s.banner = null;
  s.ball.place(0, WORLD.ballR, WORLD.spotZ);
  resetKeeper(s.keeper);
  setKeeperActive(s.keeper, s.settings.mode !== 'target');
  rearm(s.world);
  cancelAllGestures(s);
  s.targets = s.settings.mode === 'target' ? makeTargets(ctx.rng) : [];
}

function burst(s: PenaltyState, ctx: Ctx, x: number, y: number, z: number, n: number, speed: number, color: string, size = 3): void {
  PROJECTION.project(x, y, z, tmp);
  s.particles.burst(tmp.x, tmp.y, n, speed, 0.7, size, s.particles.colorIndex(color), () => ctx.rng.next());
}

export function resolveShot(s: PenaltyState, ctx: Ctx, outcome: ShotOutcome, points: number): void {
  const shot = s.shot;
  if (!shot || shot.resolved || s.finished) return;
  shot.resolved = true;
  if (!s.life.advance('resolve')) return;
  s.lastOutcome = outcome;
  const success = outcome === 'goal' || outcome === 'target';
  const pts = success ? points : 0;
  recordShot(s.stats, shot.shooter, s.keeperPlayer, outcome, shot.curved, shot.postHit, pts, s.keeper.active);
  s.attempts.record(shot.shooter, success, pts);
  s.history.push({ player: shot.shooter, outcome });
  if (pts > 0) ctx.score(shot.shooter, pts, `pen-${s.kick}`);
  s.hold = SHOT.resultHold;
  const text = outcome === 'goal' ? 'GOAL!' : outcome === 'target' ? `+${pts}` : outcome === 'save' ? 'SAVED!' : outcome === 'post' ? 'OFF THE POST!' : 'MISSED';
  s.banner = { text, color: success ? '#FFD84A' : outcome === 'save' ? '#6EC6FF' : '#FF6B6B', t: 0 };
  resultSound(ctx, outcome);
  if (success) burst(s, ctx, s.ball.x, s.ball.y, Math.min(s.ball.z, WORLD.goalZ), 26, 140, '#FFD84A', 3);
  else if (outcome === 'save') s.keeper.celebrate = 1.2;
  s.shake = Math.max(s.shake, success ? 0.5 : 0.2);
  ctx.emit({ type: 'resolved', outcome, shooter: shot.shooter });
}

function handleEvents(s: PenaltyState, ctx: Ctx): void {
  const shot = s.shot;
  if (!shot) return;
  const mode = s.settings.mode;
  for (const e of s.events) {
    if (e.kind === 'solid') {
      impactSound(ctx, e.id, e.impact);
      if (e.id.startsWith('net')) {
        if (s.bumps.length < 6) s.bumps.push({ x: e.x, y: e.y, z: e.z, age: 0, strength: clamp(e.impact / 20, 0.2, 1) });
      } else if (e.id === 'postL' || e.id === 'postR' || e.id === 'bar') {
        shot.postHit = true; s.shake = Math.max(s.shake, clamp(e.impact / 30, 0.1, 0.6));
        burst(s, ctx, e.x, e.y, e.z, 8, 90, '#FFFFFF', 2);
      } else if (e.id.startsWith('kp-')) {
        shot.keeperTouched = true;
        if (isHandContact(e.id) && e.impact <= KEEPER.catchSpeed && !shot.goal && !shot.caught) {
          shot.caught = true; s.keeper.caught = true;
          s.ball.vx = s.ball.vy = s.ball.vz = 0; s.ball.wx = s.ball.wy = s.ball.wz = 0;
        }
      }
    } else if (e.id === 'goalLine' && mode !== 'target') {
      if (shot.goal || shot.crossedOutside) continue;
      if (insideOpening(e.x, e.y)) { shot.goal = true; resolveShot(s, ctx, 'goal', 1); } else shot.crossedOutside = true;
    } else if (e.id === 'targetPlane' && mode === 'target') {
      if (shot.goal || shot.crossedOutside) continue;
      let best = 0;
      if (Math.abs(e.x) <= WORLD.halfGoal && e.y >= 0 && e.y <= WORLD.goalHeight) {
        for (const t of s.targets) if (Math.hypot(e.x - t.x, e.y - t.y) <= t.r + WORLD.ballR * 0.4 && t.points > best) best = t.points;
      }
      if (best > 0) { shot.goal = true; shot.targetPoints = best; resolveShot(s, ctx, 'target', best); } else shot.crossedOutside = true;
    }
  }
}

function pushTrail(s: PenaltyState): void {
  const b = s.ball;
  s.trail[s.trailHead * 3] = b.x; s.trail[s.trailHead * 3 + 1] = b.y; s.trail[s.trailHead * 3 + 2] = b.z;
  s.trailHead = (s.trailHead + 1) % TRAIL_LEN; s.trailN = Math.min(TRAIL_LEN, s.trailN + 1);
}

function stepFlight(s: PenaltyState, dt: number, ctx: Ctx): void {
  const shot = s.shot;
  if (!shot) return;
  const b = s.ball;
  if (s.keeper.caught) {
    b.x = (s.keeper.handLx + s.keeper.handRx) / 2; b.y = (s.keeper.handLy + s.keeper.handRy) / 2 + 0.05; b.z = WORLD.keeperZ - 0.15;
    b.vx = b.vy = b.vz = 0;
  } else {
    s.events.length = 0;
    stepBall(s.world, b, dt, s.events);
    handleEvents(s, ctx);
  }
  pushTrail(s);
  if (shot.resolved) return;
  shot.age += dt;
  if (shot.keeperTouched || shot.postHit) shot.settle += dt;
  const speed = Math.hypot(b.vx, b.vy, b.vz);
  const still = b.onGround && speed < 0.6;
  const bad = !Number.isFinite(b.x + b.y + b.z);
  const dead = still || bad || Math.abs(b.x) > WORLD.outX || b.z > WORLD.outZ || b.z < -6 || shot.age > SHOT.timeout;
  const flagged: ShotOutcome = shot.keeperTouched ? 'save' : shot.postHit ? 'post' : 'miss';
  if (shot.caught) resolveShot(s, ctx, 'save', 0);
  else if (shot.crossedOutside) resolveShot(s, ctx, flagged, 0);
  else if ((shot.keeperTouched || shot.postHit) && shot.settle >= SHOT.saveSettle) resolveShot(s, ctx, flagged, 0);
  else if (dead) {
    if (bad) b.place(0, WORLD.ballR, WORLD.spotZ);
    resolveShot(s, ctx, flagged, 0);
  }
}

export function stepPenalty(s: PenaltyState, dt: number, ctx: Ctx): void {
  if (s.finished) return;
  s.time += dt;
  s.life.tick(dt);
  s.shake = Math.max(0, s.shake - dt * 2.2);
  if (s.banner) s.banner.t += dt;
  s.particles.update(dt);
  for (let i = s.bumps.length - 1; i >= 0; i--) { s.bumps[i].age += dt; if (s.bumps[i].age > 0.9) s.bumps.splice(i, 1); }
  const before = s.keeper.mode;
  updateKeeper(s.keeper, dt);
  if (before === 'windup' && s.keeper.mode === 'dive') ctx.emit({ type: 'dive' });
  if (s.life.phase === 'flight') stepFlight(s, dt, ctx);
  else if (s.life.phase === 'resolve') {
    // The ball keeps rolling and the net keeps moving while the result is shown.
    if (!s.keeper.caught) {
      s.events.length = 0;
      stepBall(s.world, s.ball, dt, s.events);
      for (const e of s.events) if (e.kind === 'solid') impactSound(ctx, e.id, e.impact * 0.5);
    }
    pushTrail(s);
    s.hold -= dt;
    if (s.hold <= 0) { s.life.advance('between'); nextKick(s, ctx); }
  }
}

function nextKick(s: PenaltyState, ctx: Ctx): void {
  const taken = s.attempts.taken;
  const d = decideShootout({ mode: s.settings.mode, attempts: s.settings.attempts, taken, score: s.attempts.points });
  s.sudden = d.sudden;
  if (d.done) {
    s.finished = true; s.winner = d.winner;
    whistle(ctx);
    ctx.endRound({ winner: d.winner, reason: d.reason });
    return;
  }
  s.kick++;
  beginKick(s, ctx);
  if (s.sudden && taken.p1 === taken.p2) whistle(ctx);
}

export function penaltyZones(orientation: 'portrait' | 'landscape', config?: GameConfiguration): ControlZone[] {
  void orientation;
  if (config?.mode === 'local') return splitZones('portrait', 'drag', 0.5);
  return [{ id: 'p1-area', player: 'p1', kind: 'drag', rect: { x: 0, y: 0, width: 1, height: 1 } }];
}

export const penaltyStats = (s: PenaltyState): Record<string, number> => penaltyStatsRecord(s.stats, s.time);

export function resetPenaltyRound(s: PenaltyState, ctx: Ctx): void {
  Object.assign(s, createPenaltyState(ctx.config, ctx));
}

const RENDERER = createPenaltyRenderer();

export const penaltyShootoutModule: GameModule<PenaltyState, never, PenaltyEvent, GameConfiguration> = {
  id: 'penaltyShootout',
  timing: 'real-time',
  continuous: true,
  logicalSize: { width: PEN_W, height: PEN_H },
  rules: { evaluate: () => null },
  renderer: RENDERER,
  validateConfig: config => validatePenaltyOptions(config.options),
  createInitialState: (config, ctx) => createPenaltyState(config, ctx),
  handleInput: (s: PenaltyState, input: GameInput, ctx) => handlePenaltyInput(s, input, ctx),
  update: (s, dt, ctx) => stepPenalty(s, dt, ctx),
  resetRound: (s, ctx) => resetPenaltyRound(s, ctx),
  createZones: penaltyZones,
  createAI: (config, rng) => (config.mode === 'ai' ? createPenaltyAI(config, rng) : null),
  getStats: penaltyStats,
  dispose: s => { s.particles.clear(); cancelAllGestures(s); },
};
