import { profileFor } from '../shared/ai/AIDifficulty';
import type { SeededRandom } from '../shared/ai/SeededRandom';
import { AbilityCooldown } from '../shared/combat/AbilityCooldown';
import { isRingOut, type CircleArena } from '../shared/combat/ArenaBoundary';
import { resolveCircleContact, separateCircles } from '../shared/combat/ContactResolver';
import { Meter } from '../shared/combat/Meter';
import { RoundClock } from '../shared/combat/RoundClock';
import type { EngineContext, GameConfiguration, GameInput, GameModule, PlayerId } from '../shared/core/GameTypes';
import { createArenaControls } from '../shared/controls/ArenaControls';
import { createBody } from '../shared/physics/PhysicsBody';
import { Category } from '../shared/physics/PhysicsConstants';
import { PhysicsWorld, type CollisionEvent } from '../shared/physics/PhysicsWorld';
import { ParticleSystem } from '../shared/rendering/ParticleSystem';
import { SpinnerBattleAI } from './SpinnerBattleAI';
import { boostFeedback, hitFeedback, hum, ringOutFeedback } from './SpinnerBattleAudio';
import { resolveSpinnerSettings, specFor, SPINNER_BALANCE, validateSpinnerOptions } from './SpinnerBattleConfig';
import { CENTRE, SB_H, SB_W, START_OFFSET } from './SpinnerBattleGeometry';
import { applySpinnerInput } from './SpinnerBattleInput';
import { boostVelocity, controlVelocity, hitEnergyLoss, spinRate, suddenDeathRadius } from './SpinnerBattlePhysics';
import { createSpinnerRules, otherPlayer } from './SpinnerBattleRules';
import { createSpinnerRenderer } from './SpinnerBattleScene';
import { createStatistics, recordBoost, recordRingOut, statisticsToRecord } from './SpinnerBattleStatistics';
import type { SpinnerState, SpinnerUnit } from './SpinnerBattleTypes';

export { SB_H, SB_W };
const PLAYERS: readonly PlayerId[] = ['p1', 'p2'];
type Rng = Pick<SeededRandom, 'next' | 'range' | 'noise'>;
const startY = (id: PlayerId): number => (id === 'p1' ? CENTRE.y + START_OFFSET : CENTRE.y - START_OFFSET);
const prevA = { x: 0, y: 0 };
const prevB = { x: 0, y: 0 };

function makeUnit(id: PlayerId, characterId: string, friction: number, speedScale: number): SpinnerUnit {
  const spec = specFor(characterId);
  const body = createBody({
    tag: id, shape: { kind: 'circle', radius: spec.radius }, x: CENTRE.x, y: startY(id), mass: spec.mass, restitution: 0.7, friction: 0,
    linearDamping: 0.35 * friction, groundFriction: 14 * friction, maxSpeed: spec.maxSpeed * SPINNER_BALANCE.boostMaxSpeedFactor * 1.05,
    category: id === 'p1' ? Category.player1 : Category.player2,
  });
  return {
    id, spec, body, contact: { position: body.position, velocity: body.velocity, invMass: body.invMass, radius: spec.radius },
    energy: new Meter(spec.maxEnergy), boostCd: new AbilityCooldown(spec.boostCooldown),
    inX: 0, inY: 0, boostHeld: false, boostLatch: false, boostActive: 0, boostCredited: false, spin: id === 'p1' ? 0 : 1.5,
    falling: false, fallT: 0, stopped: false, lowWarned: false, preVx: 0, preVy: 0, speedScale,
  };
}

export function createSpinnerState(config: GameConfiguration, _rng: Rng): SpinnerState {
  const settings = resolveSpinnerSettings(config);
  const world = new PhysicsWorld({ gravity: { x: 0, y: 0 }, maxSpeed: 1400, restitutionThreshold: 5 }, null);
  const ai = config.mode === 'ai';
  const units = {
    p1: makeUnit('p1', settings.p1, settings.arena.friction, 1),
    p2: makeUnit('p2', settings.p2, settings.arena.friction, ai ? profileFor(config.difficulty).speed : 1),
  };
  world.add(units.p1.body);
  world.add(units.p2.body);
  const particles = new ParticleSystem(160);
  particles.colorIndex('#FFFFFF');
  return {
    settings, world, units, clock: new RoundClock(settings.seconds), stats: createStatistics(), particles, rings: [],
    radius: SPINNER_BALANCE.arenaRadius, suddenDeath: false, levelAtTime: false, resolution: null, ended: false, pairCooldown: 0, launched: false,
    time: 0, roundIndex: 0, victoryT: 0, winner: null,
  };
}

const arenaOf = (s: SpinnerState): CircleArena => ({ x: CENTRE.x, y: CENTRE.y, radius: s.radius });

function placeUnits(s: SpinnerState): void {
  for (const id of PLAYERS) {
    const u = s.units[id];
    u.body.position.x = u.body.prevPosition.x = CENTRE.x;
    u.body.position.y = u.body.prevPosition.y = startY(id);
    u.body.velocity.x = 0; u.body.velocity.y = 0;
    u.falling = false; u.fallT = 0;
    u.inX = 0; u.inY = 0; u.boostHeld = false; u.boostLatch = false; u.boostActive = 0;
  }
  s.radius = SPINNER_BALANCE.arenaRadius;
}

function burst(s: SpinnerState, x: number, y: number, count: number, speed: number, color: string): void {
  s.particles.burst(x, y, count, speed, 0.45, 3, s.particles.colorIndex(color), Math.random);
}

function tryBoost(s: SpinnerState, u: SpinnerUnit, ctx: EngineContext<never>): void {
  if (u.falling || u.stopped || s.resolution) return;
  if (!u.boostCd.ready || !u.energy.can(u.spec.boostCost + 1)) return;
  let dx = u.inX;
  let dy = u.inY;
  if (Math.hypot(dx, dy) < 0.2) {
    const v = u.body.velocity;
    if (Math.hypot(v.x, v.y) > 30) { dx = v.x; dy = v.y; }
    else { const o = s.units[otherPlayer(u.id)].body.position; dx = o.x - u.body.position.x; dy = o.y - u.body.position.y; }
  }
  const v = boostVelocity(u.spec, u.body.velocity.x, u.body.velocity.y, dx, dy);
  u.body.velocity.x = v.x;
  u.body.velocity.y = v.y;
  u.energy.drain(u.spec.boostCost);
  u.boostCd.trigger();
  u.boostActive = SPINNER_BALANCE.boostWindow;
  u.boostCredited = false;
  s.rings.push({ x: u.body.position.x, y: u.body.position.y, age: 0, strength: 0.7 });
  boostFeedback(ctx);
}

function stepUnit(s: SpinnerState, u: SpinnerUnit, dt: number, ctx: EngineContext<never>): void {
  u.boostCd.update(dt);
  u.boostActive = Math.max(0, u.boostActive - dt);
  const sd = s.suddenDeath ? SPINNER_BALANCE.suddenDeathDrain : 1;
  if (!u.falling && !u.stopped) u.energy.drain(u.spec.baseDrain * sd * dt);
  if (u.energy.empty) u.stopped = true;
  if (!u.lowWarned && u.energy.value < SPINNER_BALANCE.lowEnergy && !u.stopped) { u.lowWarned = true; ctx.sound('spinLow', 0.8); }
  const v = u.body.velocity;
  if (u.falling) return;
  if (u.stopped) { const k = Math.exp(-6 * dt); v.x *= k; v.y *= k; return; }
  if (u.boostLatch) { u.boostLatch = false; tryBoost(s, u, ctx); }
  if (s.resolution) { u.inX = 0; u.inY = 0; }
  const nv = controlVelocity(u.spec, s.settings.arena, v.x, v.y, u.inX, u.inY, u.energy.value, u.speedScale, dt);
  v.x = nv.x; v.y = nv.y;
}

function handleContact(s: SpinnerState, ctx: EngineContext<never>): void {
  const a = s.units.p1;
  const b = s.units.p2;
  separateCircles(a.contact, b.contact);
  if (s.pairCooldown > 0) return;
  let touched = false;
  for (const e of s.world.getEvents() as readonly CollisionEvent[]) {
    if (e.sensor || !e.b) continue;
    if ((e.a === a.body && e.b === b.body) || (e.a === b.body && e.b === a.body)) { touched = true; break; }
  }
  if (!touched || a.falling || b.falling) return;
  prevA.x = a.preVx; prevA.y = a.preVy; prevB.x = b.preVx; prevB.y = b.preVy;
  const res = resolveCircleContact(a.contact, b.contact, prevA, prevB, {
    restitution: SPINNER_BALANCE.restitution, maxDelta: SPINNER_BALANCE.maxContactDelta,
    aPower: a.spec.attackPower * (a.boostActive > 0 ? SPINNER_BALANCE.boostAttackBonus : 1),
    bPower: b.spec.attackPower * (b.boostActive > 0 ? SPINNER_BALANCE.boostAttackBonus : 1),
    aResist: a.spec.resist, bResist: b.spec.resist,
  });
  if (!res || res.closing < SPINNER_BALANCE.minHitSpeed) return;
  s.pairCooldown = SPINNER_BALANCE.hitCooldown;
  s.stats.collisions++;
  // Who struck: the one whose own motion carries it toward the other the faster.
  const aDrive = prevA.x * res.nx + prevA.y * res.ny;
  const bDrive = -(prevB.x * res.nx + prevB.y * res.ny);
  const aStruck = bDrive > aDrive;
  a.energy.drain(hitEnergyLoss(a.spec, res.closing, aStruck));
  b.energy.drain(hitEnergyLoss(b.spec, res.closing, !aStruck));
  for (const u of [a, b]) if (u.boostActive > 0 && !u.boostCredited) { u.boostCredited = true; recordBoost(s.stats, u.id); }
  const mx = (a.body.position.x + b.body.position.x) / 2;
  const my = (a.body.position.y + b.body.position.y) / 2;
  burst(s, mx, my, Math.min(18, 5 + Math.floor(res.closing / 50)), 170 + res.closing * 0.32, '#FFD27A');
  if (res.closing > 160) burst(s, mx, my, 4, 90, '#FFFFFF');
  s.rings.push({ x: mx, y: my, age: 0, strength: Math.min(1, res.closing / 450) });
  if (s.rings.length > 6) s.rings.shift();
  hitFeedback(ctx, res.closing);
}

function sanitize(u: SpinnerUnit): void {
  const p = u.body.position;
  const v = u.body.velocity;
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) { p.x = u.body.prevPosition.x = CENTRE.x; p.y = u.body.prevPosition.y = startY(u.id); v.x = 0; v.y = 0; }
  if (!Number.isFinite(v.x) || !Number.isFinite(v.y)) { v.x = 0; v.y = 0; }
}

/** Decide the round. Called once per step until a resolution exists; the result is applied after a short animation. */
function decide(s: SpinnerState): void {
  if (s.resolution || s.ended) return;
  const a = s.units.p1;
  const b = s.units.p2;
  const aOut = a.falling || a.stopped;
  const bOut = b.falling || b.stopped;
  s.stats.p1Energy = a.energy.value;
  s.stats.p2Energy = b.energy.value;
  if (aOut && bOut) {
    // Both eliminated in the same step. Two ring-outs are replayed in place; any other combination is a drawn round.
    s.resolution = a.falling && b.falling ? { winner: null, reason: 'rematch', t: 0 } : { winner: null, reason: 'simultaneous', t: 0 };
    return;
  }
  if (aOut || bOut) {
    const winner: PlayerId = aOut ? 'p2' : 'p1';
    const loser = s.units[otherPlayer(winner)];
    s.resolution = { winner, reason: loser.falling ? 'ringOut' : 'spinOut', t: 0 };
    if (loser.falling) recordRingOut(s.stats, winner);
    return;
  }
  if (s.clock.expired && !s.levelAtTime) {
    const d = a.energy.value - b.energy.value;
    if (Math.abs(d) > SPINNER_BALANCE.levelEnergy) s.resolution = { winner: d > 0 ? 'p1' : 'p2', reason: 'time', t: 0 };
    else s.levelAtTime = true; // level: the session starts sudden death
  }
}

export function stepSpinnerBattle(s: SpinnerState, dt: number, ctx: EngineContext<never>): void {
  s.time += dt;
  s.clock.tick(dt);
  s.pairCooldown = Math.max(0, s.pairCooldown - dt);
  if (!s.launched) { s.launched = true; ctx.sound('spinLaunch', 1); }
  if (s.suddenDeath) s.radius = suddenDeathRadius(Math.max(0, s.clock.elapsed - (s.settings.seconds ?? s.clock.elapsed)));

  for (const id of PLAYERS) {
    const u = s.units[id];
    stepUnit(s, u, dt, ctx);
    u.preVx = u.body.velocity.x;
    u.preVy = u.body.velocity.y;
    if (!u.stopped) u.spin += spinRate(u.energy.value) * dt;
    if (u.falling) { u.fallT += dt; }
  }
  s.world.step(dt);
  for (const id of PLAYERS) sanitize(s.units[id]);
  handleContact(s, ctx);

  const arena = arenaOf(s);
  for (const id of PLAYERS) {
    const u = s.units[id];
    if (!u.falling && isRingOut(arena, u.body.position.x, u.body.position.y)) {
      u.falling = true;
      u.fallT = 0;
      u.body.velocity.x *= 0.6; u.body.velocity.y *= 0.6;
      ringOutFeedback(ctx);
      burst(s, u.body.position.x, u.body.position.y, 12, 120, s.settings.arena.palette.hazard);
    }
  }
  decide(s);

  hum(ctx, !s.resolution);
  for (const r of s.rings) r.age += dt;
  while (s.rings.length > 0 && s.rings[0].age > 0.4) s.rings.shift();
  s.particles.update(dt);

  const res = s.resolution;
  if (res) {
    res.t += dt;
    if (res.winner) { s.winner = res.winner; s.victoryT = res.t; }
    if (res.t >= SPINNER_BALANCE.resolveDelay) {
      s.resolution = null;
      if (res.reason !== 'rematch') s.ended = true;
      if (res.reason === 'rematch') {
        placeUnits(s);
      } else if (res.winner) {
        ctx.score(res.winner, 1, `sb-r${ctx.round}`);
        ctx.sound('roundWin', 1);
        ctx.endRound({ winner: res.winner, reason: res.reason });
      } else {
        ctx.endRound({ winner: 'draw', reason: res.reason });
      }
    }
  }
}

export function resetSpinnerRound(s: SpinnerState): void {
  for (const id of PLAYERS) {
    const u = s.units[id];
    u.energy.fill();
    u.boostCd.reset();
    u.stopped = false; u.lowWarned = false; u.boostCredited = false; u.spin = id === 'p1' ? 0 : 1.5;
  }
  placeUnits(s);
  s.clock.reset();
  s.suddenDeath = false; s.levelAtTime = false; s.resolution = null; s.ended = false; s.pairCooldown = 0;
  s.launched = false; s.victoryT = 0; s.winner = null; s.roundIndex++;
  s.particles.clear();
  s.rings.length = 0;
}

const RENDERER = createSpinnerRenderer();

export const spinnerBattleModule: GameModule<SpinnerState, never, never, GameConfiguration> = {
  id: 'spinnerBattle',
  timing: 'real-time',
  continuous: true,
  logicalSize: { width: SB_W, height: SB_H },
  overtimeSec: 20,
  rules: createSpinnerRules(),
  renderer: RENDERER,
  reserveControlBands: true,
  Controls: createArenaControls([{ id: 'boost', label: 'Boost', size: 1.15 }]),
  validateConfig: config => validateSpinnerOptions(config.options),
  createInitialState: (config, ctx) => createSpinnerState(config, ctx.rng),
  handleInput(s: SpinnerState, input: GameInput, ctx) { applySpinnerInput(s, input, ctx.config.mode === 'local'); },
  update: (s, dt, ctx) => stepSpinnerBattle(s, dt, ctx),
  resetRound: s => resetSpinnerRound(s),
  createAI: (config, rng) => new SpinnerBattleAI('p2', config.difficulty, rng),
  getStats: s => statisticsToRecord(s.stats),
  dispose: s => { s.world.clear(); s.particles.clear(); },
};

