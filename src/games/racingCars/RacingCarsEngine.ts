import { SeededRandom } from '../shared/ai/SeededRandom';
import { Meter } from '../shared/combat/Meter';
import type { EngineContext, GameConfiguration, GameInput, GameModule, PlayerId } from '../shared/core/GameTypes';
import { GhostRecorder } from '../shared/replay/GhostRecorder';
import { ParticleSystem } from '../shared/rendering/ParticleSystem';
import { useRacingRecordsStore } from '../../stores/useRacingRecordsStore';
import { RacingCarsAI } from './RacingCarsAI';
import { brakeFeedback, crashFeedback, finishFeedback, lapFeedback, nitroFeedback, updateRacingAudio } from './RacingCarsAudio';
import { createRacingCamera, snapCamera, updateCamera } from './RacingCarsCamera';
import { carsOverlap, resolveCars, resolveWalls, type Overlap } from './RacingCarsCollision';
import { PHYS, resolveRacingSettings, validateRacingOptions, type RacingSettings } from './RacingCarsConfig';
import { applyRacingInput, clearRacingInput } from './RacingCarsInput';
import { stepCar, type Surface } from './RacingCarsPhysics';
import { createRacingRules } from './RacingCarsRules';
import { createRacingRenderer } from './RacingCarsScene';
import { createRacingStats, racingStatsToRecord } from './RacingCarsStatistics';
import type { CarUnit, RacingState } from './RacingCarsTypes';
import { specFromModel, variantFor } from './RacingCarsVehicles';
import { LapManager, type LapEvent } from './track/LapManager';
import { SURFACES } from './track/TrackDefinition';
import { TrackGeometry } from './track/TrackGeometry';

export const RACING_W = 360;
export const RACING_H = 640;
const IDS: readonly PlayerId[] = ['p1', 'p2'];
const MAX_MARKS = 220;

const geometryCache = new Map<string, TrackGeometry>();
export function geometryFor(def: RacingSettings['track']): TrackGeometry {
  let g = geometryCache.get(def.id);
  if (!g) { g = new TrackGeometry(def); geometryCache.set(def.id, g); }
  return g;
}

const idx = (id: PlayerId): 0 | 1 => (id === 'p1' ? 0 : 1);
const evs: LapEvent[] = [];
const overlap: Overlap = { nx: 0, ny: 0, depth: 0, px: 0, py: 0 };
const pt = { x: 0, y: 0 };

export const gridIndex = (tr: TrackGeometry): number => (tr.n - Math.round(30 / tr.ds) + tr.n) % tr.n;
const gridLateral = (id: PlayerId, tr: TrackGeometry): number => (id === 'p1' ? -1 : 1) * tr.hw[0] * 0.34;

function makeCar(id: PlayerId, s: Pick<RacingState, 'track' | 'settings'>, active: boolean): CarUnit {
  const model = id === 'p1' ? s.settings.p1 : s.settings.p2;
  const other = id === 'p1' ? s.settings.p2 : s.settings.p1;
  const c: CarUnit = {
    id, model, spec: specFromModel(model), color: variantFor(model, id, other), active,
    x: 0, y: 0, heading: 0, vx: 0, vy: 0, omega: 0, steer: 0, throttle: 0, brakeAmt: 0, steerIn: 0,
    gasHeld: false, brakeHeld: false, nitroHeld: false, autoAccel: s.settings.auto, steerSens: s.settings.steerSensitivity, nitroWas: false,
    markX: 0, markY: 0, markX2: 0, markY2: 0, markOn: false, leftHeld: false, rightHeld: false, axisSteer: null, aiThrottle: null,
    nitro: new Meter(PHYS.nitro.capacity), nitroLevel: 0, nitroActive: false, sinceNitro: 0, driftGrip: 1, slip: 0, speed: 0, forward: 0, lateralSpeed: 0,
    near: { index: 0, lateral: 0, s: 0, distance: 0 }, laps: new LapManager(s.track, s.settings.laps), penalty: 0, stuckT: 0, contactT: 0, impactT: 0,
    collisions: 0, maxSpeed: 0, odometer: 0, nitroUsed: 0, wheelRot: 0, braking: false, finishedAt: 0, position: 1, lastGoodIndex: 0, recovered: 0,
    record: false, flash: 0, hitCooldown: 0, accelX: 0, wantsMove: false,
  };
  placeOnGrid(c, s.track);
  return c;
}

function placeOnGrid(c: CarUnit, tr: TrackGeometry): void {
  const i = gridIndex(tr);
  tr.pointAt(i, gridLateral(c.id, tr), pt);
  setPose(c, tr, pt.x, pt.y, tr.headingAt(i), i);
  c.laps.reset(i * tr.ds);
  c.lastGoodIndex = i;
}

function setPose(c: CarUnit, tr: TrackGeometry, x: number, y: number, heading: number, index: number): void {
  c.x = x; c.y = y; c.heading = heading; c.vx = 0; c.vy = 0; c.omega = 0; c.steer = 0; c.throttle = 0; c.brakeAmt = 0;
  c.driftGrip = 1; c.slip = 0; c.speed = 0; c.forward = 0; c.lateralSpeed = 0; c.stuckT = 0; c.accelX = 0; c.markOn = false;
  tr.nearest(x, y, index, c.near);
}

export function createRacingState(config: GameConfiguration): RacingState {
  const settings = resolveRacingSettings(config);
  const track = geometryFor(settings.track);
  const partial = { track, settings };
  const trial = settings.effectiveMode === 'trial';
  const cars = { p1: makeCar('p1', partial, true), p2: makeCar('p2', partial, !trial) };
  const particles = new ParticleSystem(200);
  particles.colorIndex('#FFFFFF');
  const best = useRacingRecordsStore.getState().best[settings.track.id];
  const s: RacingState = {
    settings, track, cars, clock: 0, time: 0, resolution: null, ended: false, firstFinish: null, graceT: 0, camera: createRacingCamera(), particles,
    marks: [], markHead: 0, stats: createRacingStats(), recorder: new GhostRecorder(0.1, 1800), ghost: null, ghostBest: Infinity, lapStartClock: 0,
    recordBest: best ? best.ms : null, recordSink: (id, ms, car) => useRacingRecordsStore.getState().submit(id, ms, car), finishCount: 0,
    banner: null, winner: null, roundIndex: 0, audio: { rpm: 0.14, gear: 0, throttle: 0, slip: 0, brake: 0, gain: 0 },
  };
  snapCamera(s);
  return s;
}

function surfaceFor(s: RacingState, c: CarUnit): Surface {
  const i = c.near.index;
  if (Math.abs(c.near.lateral) > s.track.hw[i]) return SURFACES[s.settings.track.theme.offroadKind];
  return SURFACES[s.track.surfaceKindAt(i)];
}

function spark(s: RacingState, x: number, y: number, n: number, color: string): void {
  s.particles.burst(x, y, n, 90, 0.4, 1.6, s.particles.colorIndex(color), Math.random);
}

function addMark(s: RacingState, x1: number, y1: number, x2: number, y2: number): void {
  const m = { x1, y1, x2, y2, age: 0 };
  if (s.marks.length < MAX_MARKS) s.marks.push(m); else { s.marks[s.markHead] = m; s.markHead = (s.markHead + 1) % MAX_MARKS; }
}

/** Put a stuck car back on the road at its last checkpoint, facing the right way, with a documented time penalty. */
export function recoverCar(s: RacingState, c: CarUnit): void {
  const tr = s.track;
  const i = c.lastGoodIndex;
  tr.pointAt(i, 0, pt);
  setPose(c, tr, pt.x, pt.y, tr.headingAt(i), i);
  c.penalty += PHYS.recover.penalty;
  c.recovered++;
  c.flash = 1;
  c.laps.s = tr.nearest(pt.x, pt.y, i, c.near).s;
  s.banner = { text: `Recovered +${PHYS.recover.penalty}s`, t: 1.6, color: '#FFC93C' };
}

function onLapEvents(s: RacingState, c: CarUnit, ctx: EngineContext<never>): void {
  const i = idx(c.id);
  for (const ev of evs) {
    if (ev.kind === 'checkpoint') {
      c.lastGoodIndex = s.track.checkpoints[Math.min(ev.index, s.track.checkpoints.length - 1)] ?? c.lastGoodIndex;
      if (c.id === 'p1' || s.settings.local) c.flash = 0.6;
    } else if (ev.kind === 'lap') {
      s.stats.lapTimes[i].push(ev.lapTime);
      c.nitro.restore(PHYS.nitro.lapBonus);
      ctx.score(c.id, 1, `lap-${s.roundIndex}-${c.id}-${ev.lap}`);
      lapFeedback(ctx);
      const human = !ctx.config.players[i].isAI;
      const ms = ev.lapTime * 1000;
      if (human && s.recordSink) {
        const improved = (s.recordBest === null || ms < s.recordBest) && s.recordSink(s.settings.track.id, ms, c.model.id);
        if (improved) { c.record = true; s.stats.record[i] = true; s.recordBest = ms; }
      }
      if (c.id === 'p1' && s.settings.effectiveMode === 'trial') {
        if (ev.lapTime < s.ghostBest) { s.ghostBest = ev.lapTime; s.ghost = s.recorder.export(); }
        s.recorder.clear();
        s.lapStartClock = s.clock + c.penalty;
      }
      if (!c.laps.finished) s.banner = { text: `Lap ${ev.lap} · ${ev.lapTime.toFixed(2)}s`, t: 1.6, color: '#7CFF6B' };
    } else if (ev.kind === 'finish') {
      c.finishedAt = ++s.finishCount;
      s.firstFinish ??= c.id;
      finishFeedback(ctx);
      s.banner = { text: 'Finish!', t: 2.2, color: '#FFD84A' };
    } else if (ev.kind === 'wrongWay') {
      if (c.id === 'p1') s.banner = { text: 'Wrong way', t: 1.2, color: '#FF5A5A' };
    }
  }
}

function emitEffects(s: RacingState, c: CarUnit, rng: Pick<SeededRandom, 'next'>): void {
  const cos = Math.cos(c.heading);
  const sin = Math.sin(c.heading);
  const back = c.spec.length * 0.36;
  const side = c.spec.width * 0.42;
  const rx1 = c.x - cos * back - -sin * side;
  const ry1 = c.y - sin * back - cos * side;
  const rx2 = c.x - cos * back + -sin * side;
  const ry2 = c.y - sin * back + cos * side;
  if (c.slip > 0.22 && c.speed > 40) {
    if (c.markOn) { addMark(s, c.markX, c.markY, rx1, ry1); addMark(s, c.markX2, c.markY2, rx2, ry2); }
    c.markOn = true; c.markX = rx1; c.markY = ry1; c.markX2 = rx2; c.markY2 = ry2;
    if (rng.next() < c.slip * 0.5) s.particles.emit(rx1, ry1, -c.vx * 0.05, -c.vy * 0.05, 0.5, 3 + c.slip * 3, s.particles.colorIndex('#D9D9D9'));
  } else c.markOn = false;
  if (c.nitroLevel > 0.3 && rng.next() < 0.7) {
    const ex = c.x - cos * (c.spec.length * 0.5);
    const ey = c.y - sin * (c.spec.length * 0.5);
    s.particles.emit(ex, ey, -cos * 80 + (rng.next() - 0.5) * 30, -sin * 80 + (rng.next() - 0.5) * 30, 0.25, 2.6, s.particles.colorIndex(rng.next() < 0.5 ? '#3DD6FF' : '#FFFFFF'));
  }
}

function stepOne(s: RacingState, c: CarUnit, dt: number, ctx: EngineContext<never>): void {
  const tr = s.track;
  const finished = c.laps.finished;
  const canDrive = !finished && !s.resolution;
  tr.nearest(c.x, c.y, c.near.index, c.near);
  stepCar(c, dt, surfaceFor(s, c), canDrive);
  if (!canDrive) { const k = Math.exp(-1.6 * dt); c.vx *= k; c.vy *= k; c.omega *= k; }
  const hit = resolveWalls(c, tr, dt);
  c.contactT = Math.max(0, c.contactT - dt * 2);
  if (hit > PHYS.hit.minSpeed && c.hitCooldown <= 0) {
    c.collisions++;
    c.hitCooldown = PHYS.hit.cooldown;
    c.impactT = 0.5;
    crashFeedback(ctx, hit);
    spark(s, c.x, c.y, Math.min(12, 3 + Math.floor(hit / 25)), '#FFD84A');
  }
  c.hitCooldown = Math.max(0, c.hitCooldown - dt);
  tr.nearest(c.x, c.y, c.near.index, c.near);
  c.laps.update(c.near.s, s.clock + c.penalty, evs);
  if (evs.length) onLapEvents(s, c, ctx);
  c.flash = Math.max(0, c.flash - dt * 1.5);

  // Nitro start sound on the rising edge.
  if (c.nitroActive && !c.nitroWas) nitroFeedback(ctx);
  c.nitroWas = c.nitroActive;

  // Stuck recovery.
  if (canDrive && c.speed < PHYS.recover.speed && c.wantsMove) c.stuckT += dt; else c.stuckT = Math.max(0, c.stuckT - dt * 2);
  if (c.stuckT > PHYS.recover.stuckTime) recoverCar(s, c);
  emitEffects(s, c, ctx.rng);
}

function carCar(s: RacingState, ctx: EngineContext<never>): void {
  const a = s.cars.p1;
  const b = s.cars.p2;
  if (!a.active || !b.active || !carsOverlap(a, b, overlap)) return;
  const impact = resolveCars(a, b, overlap);
  if (impact > PHYS.hit.minSpeed) {
    for (const c of [a, b]) { if (c.hitCooldown <= 0) { c.collisions++; c.hitCooldown = PHYS.hit.cooldown; } c.impactT = 0.5; }
    crashFeedback(ctx, impact);
    spark(s, overlap.px, overlap.py, Math.min(12, 3 + Math.floor(impact / 25)), '#FFFFFF');
  }
}

function rank(s: RacingState): void {
  const live = IDS.map(id => s.cars[id]).filter(c => c.active);
  live.sort((x, y) => {
    if (x.finishedAt && y.finishedAt) return x.laps.finishTime - y.laps.finishTime;
    if (x.finishedAt) return -1;
    if (y.finishedAt) return 1;
    return y.laps.orderKey() - x.laps.orderKey();
  });
  live.forEach((c, i) => { c.position = i + 1; });
}

function snapshotStats(s: RacingState): void {
  const st = s.stats;
  for (const id of IDS) {
    const c = s.cars[id];
    const i = idx(id);
    st.collisions[i] = c.collisions; st.maxSpeed[i] = c.maxSpeed; st.distance[i] = c.odometer; st.nitro[i] = c.nitroUsed;
    st.time[i] = c.laps.finished ? c.laps.finishTime : s.clock + c.penalty;
    st.positions[i] = c.active ? c.position : 0;
  }
}

function resolveRace(s: RacingState): void {
  rank(s);
  const winner = IDS.map(id => s.cars[id]).filter(c => c.active).sort((x, y) => x.position - y.position)[0];
  snapshotStats(s);
  s.resolution = { winner: winner ? winner.id : null, reason: s.settings.effectiveMode === 'trial' ? 'trial' : 'finish', t: 0 };
}

export function stepRacing(s: RacingState, dt: number, ctx: EngineContext<never>): void {
  s.time += dt;
  if (!s.resolution) s.clock += dt;
  for (const id of IDS) { const c = s.cars[id]; if (c.active) stepOne(s, c, dt, ctx); }
  carCar(s, ctx);
  rank(s);
  if (s.settings.effectiveMode === 'trial' && !s.resolution) {
    const c = s.cars.p1;
    s.recorder.record(s.clock + c.penalty - s.lapStartClock, c.x, c.y, c.heading);
  }

  if (!s.resolution) {
    const trial = s.settings.effectiveMode === 'trial';
    const a = s.cars.p1; const b = s.cars.p2;
    if (trial) { if (a.laps.finished) resolveRace(s); }
    else if (s.firstFinish) {
      s.graceT += dt;
      if ((a.laps.finished && b.laps.finished) || s.graceT >= PHYS.finishGrace) resolveRace(s);
    } else if (s.clock > 1800) { snapshotStats(s); s.resolution = { winner: null, reason: 'timeout', t: 0 }; }
  }

  for (const m of s.marks) m.age += dt;
  s.particles.update(dt);
  if (s.banner) { s.banner.t -= dt; if (s.banner.t <= 0) s.banner = null; }
  updateCamera(s, dt);
  updateRacingAudio(ctx, s, dt, !s.resolution);
  // Brake squeal: a short one-shot when braking hard from speed.
  for (const id of IDS) {
    const c = s.cars[id];
    if (c.active && c.brakeAmt > 0.85 && c.forward > 110 && c.contactT <= 0 && s.audio.brake <= 0) { brakeFeedback(ctx, c.forward); s.audio.brake = 0.9; }
  }
  s.audio.brake = Math.max(0, s.audio.brake - dt);

  const res = s.resolution;
  if (res) {
    res.t += dt;
    if (res.winner) s.winner = res.winner;
    if (res.t >= PHYS.resolveDelay && !s.ended) {
      s.ended = true;
      if (res.winner) { ctx.sound('roundWin', 1); ctx.endRound({ winner: res.winner, reason: res.reason }); }
      else ctx.endRound({ winner: 'draw', reason: res.reason });
    }
  }
}

export function resetRacingRound(s: RacingState): void {
  const tr = s.track;
  const trial = s.settings.effectiveMode === 'trial';
  s.cars.p2.active = !trial;
  for (const id of IDS) {
    const c = s.cars[id];
    placeOnGrid(c, tr);
    c.nitro.fill(); c.nitroLevel = 0; c.nitroActive = false; c.nitroWas = false; c.sinceNitro = 0;
    c.penalty = 0; c.contactT = 0; c.impactT = 0; c.collisions = 0; c.maxSpeed = 0; c.odometer = 0; c.nitroUsed = 0; c.finishedAt = 0;
    c.recovered = 0; c.record = false; c.flash = 0; c.hitCooldown = 0; c.wheelRot = 0;
    c.leftHeld = c.rightHeld = c.gasHeld = c.brakeHeld = c.nitroHeld = false; c.axisSteer = null; c.aiThrottle = null;
  }
  s.clock = 0; s.resolution = null; s.ended = false; s.firstFinish = null; s.graceT = 0; s.finishCount = 0; s.winner = null;
  s.marks.length = 0; s.markHead = 0; s.particles.clear(); s.banner = null; s.recorder.clear(); s.lapStartClock = 0;
  s.stats = createRacingStats();
  s.audio = { rpm: 0.14, gear: 0, throttle: 0, slip: 0, brake: 0, gain: 0 };
  s.roundIndex++;
  snapCamera(s);
}

/** Aggregate statistics for the result screen. */
export function racingStats(s: RacingState): Record<string, number> {
  snapshotStats(s);
  return racingStatsToRecord(s.stats, PHYS.kmh);
}

const RENDERER = createRacingRenderer();

export const racingCarsModule: GameModule<RacingState, never, never, GameConfiguration> = {
  id: 'racingCars',
  timing: 'real-time',
  continuous: true,
  logicalSize: { width: RACING_W, height: RACING_H },
  rules: createRacingRules(),
  renderer: RENDERER,
  Controls: undefined,
  validateConfig: config => validateRacingOptions(config.options),
  createInitialState: config => createRacingState(config),
  handleInput(s: RacingState, input: GameInput, ctx) { applyRacingInput(s, input, ctx.config.players[idx(input.player)].isAI); },
  update: (s, dt, ctx) => stepRacing(s, dt, ctx),
  resetRound: s => resetRacingRound(s),
  createAI: (config, rng) => (resolveRacingSettings(config).effectiveMode === 'trial' ? null : new RacingCarsAI('p2', config.difficulty, rng)),
  getStats: s => racingStats(s),
  dispose: s => { s.particles.clear(); clearRacingInput(s); },
};
