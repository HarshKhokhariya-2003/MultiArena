import { profileFor } from '../shared/ai/AIDifficulty';
import { AbilityCooldown } from '../shared/combat/AbilityCooldown';
import { isRingOut, type CircleArena } from '../shared/combat/ArenaBoundary';
import { resolveCircleContact, separateCircles } from '../shared/combat/ContactResolver';
import { Meter } from '../shared/combat/Meter';
import { RoundClock } from '../shared/combat/RoundClock';
import { createArenaControls } from '../shared/controls/ArenaControls';
import type { EngineContext, GameConfiguration, GameInput, GameModule, PlayerId } from '../shared/core/GameTypes';
import { createBody } from '../shared/physics/PhysicsBody';
import { Category } from '../shared/physics/PhysicsConstants';
import { PhysicsWorld, type CollisionEvent } from '../shared/physics/PhysicsWorld';
import { turnToward } from '../shared/animation/angles';
import { ParticleSystem } from '../shared/rendering/ParticleSystem';
import { SumoBattleAI } from './SumoBattleAI';
import { bodyHitSound, chargeSound, guardHitSound, ringOutSound, stepSound } from './SumoBattleAudio';
import { resolveSumoSettings, specFor, SUMO_BALANCE as B, validateSumoOptions } from './SumoBattleConfig';
import { CENTRE, START_OFFSET, SU_H, SU_W } from './SumoBattleGeometry';
import { applySumoInput } from './SumoBattleInput';
import { centreWinner, chargeVelocity, suddenDeathRadius, walkVelocity } from './SumoBattlePhysics';
import { createSumoRules, otherPlayer } from './SumoBattleRules';
import { createSumoRenderer } from './SumoBattleScene';
import { createStatistics, recordCharge, recordGuard, recordRingOut, statisticsToRecord } from './SumoBattleStatistics';
import type { SumoState, SumoUnit } from './SumoBattleTypes';

export { SU_H, SU_W };
const PLAYERS: readonly PlayerId[] = ['p1', 'p2'];
const startY = (id: PlayerId): number => (id === 'p1' ? CENTRE.y + START_OFFSET : CENTRE.y - START_OFFSET);
const startFace = (id: PlayerId): number => (id === 'p1' ? -Math.PI / 2 : Math.PI / 2);
const prevA = { x: 0, y: 0 };
const prevB = { x: 0, y: 0 };

function makeUnit(id: PlayerId, characterId: string, grip: number, speedScale: number): SumoUnit {
  const spec = specFor(characterId, grip);
  const body = createBody({
    tag: id, shape: { kind: 'circle', radius: spec.radius }, x: CENTRE.x, y: startY(id), mass: spec.mass, restitution: 0.1, friction: 0,
    linearDamping: 0, groundFriction: 0, maxSpeed: spec.chargeSpeed * 1.05, category: id === 'p1' ? Category.player1 : Category.player2,
  });
  return {
    id, spec, body, contact: { position: body.position, velocity: body.velocity, invMass: body.invMass, radius: spec.radius },
    stamina: new Meter(spec.maxStamina), chargeCd: new AbilityCooldown(B.chargeCooldown),
    inX: 0, inY: 0, guardHeld: false, chargeHeld: false, chargeLatch: false, action: 'idle', actionT: 0, face: startFace(id),
    sinceSpend: 9, chargeCredited: false, guardCd: 0, stride: 0, falling: false, fallT: 0, speedScale, preVx: 0, preVy: 0,
  };
}

export function createSumoState(config: GameConfiguration): SumoState {
  const settings = resolveSumoSettings(config);
  const world = new PhysicsWorld({ gravity: { x: 0, y: 0 }, maxSpeed: 1400, restitutionThreshold: 5 }, null);
  const ai = config.mode === 'ai';
  const grip = settings.arena.grip;
  const units = { p1: makeUnit('p1', settings.p1, grip, 1), p2: makeUnit('p2', settings.p2, grip, ai ? profileFor(config.difficulty).speed : 1) };
  world.add(units.p1.body);
  world.add(units.p2.body);
  const particles = new ParticleSystem(140);
  return {
    settings, world, units, clock: new RoundClock(settings.seconds), stats: createStatistics(), particles, radius: B.ringRadius, suddenDeath: false,
    levelAtTime: false, resolution: null, ended: false, contactTime: 0, hitCooldown: 0, launched: false, time: 0, winner: null, victoryT: 0, impacts: [],
  };
}

const arenaOf = (s: SumoState): CircleArena => ({ x: CENTRE.x, y: CENTRE.y, radius: s.radius });
const dust = (s: SumoState, x: number, y: number, n: number, speed: number): void => { s.particles.burst(x, y, n, speed, 0.5, 3, s.particles.colorIndex('#E8D8B8'), Math.random); };

function spend(s: SumoState, u: SumoUnit, amount: number): void {
  const got = u.stamina.drain(amount);
  u.sinceSpend = 0;
  if (u.id === 'p1') s.stats.p1Stamina += got; else s.stats.p2Stamina += got;
}

function setAction(u: SumoUnit, a: SumoUnit['action'], t = 0): void { u.action = a; u.actionT = t; }

function tryCharge(s: SumoState, u: SumoUnit, ctx: EngineContext<never>): void {
  if (u.falling || s.resolution) return;
  if (!(u.action === 'idle' || u.action === 'walk')) return;
  if (!u.chargeCd.ready || !u.stamina.can(B.chargeCost)) return;
  if (Math.hypot(u.inX, u.inY) > 0.25) u.face = Math.atan2(u.inY, u.inX);
  spend(s, u, B.chargeCost);
  u.chargeCd.trigger();
  setAction(u, 'charge', B.chargeTime);
  u.chargeCredited = false;
  const v = chargeVelocity(u.spec, u.face);
  u.body.velocity.x = v.x; u.body.velocity.y = v.y;
  chargeSound(ctx);
  dust(s, u.body.position.x, u.body.position.y, 5, 70);
}

function stepUnit(s: SumoState, u: SumoUnit, dt: number, ctx: EngineContext<never>): void {
  u.chargeCd.update(dt);
  u.sinceSpend += dt;
  if (u.falling) return;
  const v = u.body.velocity;
  // Timed actions.
  if (u.actionT > 0) {
    u.actionT -= dt;
    if (u.actionT <= 0) {
      if (u.action === 'charge') setAction(u, 'recover', B.chargeRecovery);
      else setAction(u, 'idle');
    }
  }
  if (s.resolution) { u.inX = 0; u.inY = 0; u.guardHeld = false; if (u.action === 'guard') setAction(u, 'idle'); }
  // Guard: held, drains stamina, and ends the moment it runs out.
  if (u.guardHeld && (u.action === 'idle' || u.action === 'walk') && u.stamina.value > B.minGuardStamina) setAction(u, 'guard');
  if (u.action === 'guard') {
    if (!u.guardHeld) setAction(u, 'idle');
    else {
      spend(s, u, B.guardDrain * dt);
      if (u.stamina.empty) setAction(u, 'winded', B.windedTime);
    }
  }
  if (u.chargeLatch) { u.chargeLatch = false; tryCharge(s, u, ctx); }
  if (u.action !== 'guard' && u.action !== 'winded' && u.sinceSpend > B.regenDelay) u.stamina.restore(u.spec.regen * dt);
  if (u.action === 'winded' && u.actionT <= 0) setAction(u, 'idle');

  if (u.action === 'charge') return; // committed: no steering
  const nv = walkVelocity(u.spec, v.x, v.y, u.inX, u.inY, u.action, u.speedScale, dt);
  v.x = nv.x; v.y = nv.y;
  const sp = Math.hypot(v.x, v.y);
  if (u.action === 'idle' || u.action === 'walk') u.action = sp > 12 ? 'walk' : 'idle';
  if (sp > 18 && u.action !== 'stagger') u.face = turnToward(u.face, Math.atan2(v.y, v.x), 9 * dt);
  u.stride += sp * dt;
  if (u.action === 'walk' && u.stride > B.stepDistance) { u.stride = 0; stepSound(ctx, 0.5); }
}

function handleContact(s: SumoState, ctx: EngineContext<never>): void {
  const a = s.units.p1;
  const b = s.units.p2;
  separateCircles(a.contact, b.contact);
  if (s.hitCooldown > 0) return;
  let touched = false;
  for (const e of s.world.getEvents() as readonly CollisionEvent[]) {
    if (e.sensor || !e.b) continue;
    if ((e.a === a.body && e.b === b.body) || (e.a === b.body && e.b === a.body)) { touched = true; break; }
  }
  if (!touched || a.falling || b.falling) return;
  prevA.x = a.preVx; prevA.y = a.preVy; prevB.x = b.preVx; prevB.y = b.preVy;
  const aCharge = a.action === 'charge';
  const bCharge = b.action === 'charge';
  const aGuard = a.action === 'guard';
  const bGuard = b.action === 'guard';
  const power = (u: SumoUnit): number => (u.action === 'charge' ? u.spec.chargePower : u.spec.pushPower);
  const resist = (u: SumoUnit): number => u.spec.resist * (u.action === 'guard' ? B.guardResistBonus : 1) * (u.action === 'stagger' ? 0.8 : 1);
  const res = resolveCircleContact(a.contact, b.contact, prevA, prevB, {
    restitution: aCharge || bCharge ? B.chargeRestitution : B.restitution, maxDelta: aCharge || bCharge ? B.maxChargeDelta : B.maxDelta,
    aPower: power(a), bPower: power(b), aResist: resist(a), bResist: resist(b),
  });
  if (!res || res.closing < B.minHitSpeed) return;
  s.hitCooldown = 0.2;
  const aDrive = prevA.x * res.nx + prevA.y * res.ny;
  const bDrive = -(prevB.x * res.nx + prevB.y * res.ny);
  const aStruck = bDrive > aDrive;
  const attacker = aStruck ? b : a;
  const victim = aStruck ? a : b;
  const victimGuarding = aStruck ? aGuard : bGuard;
  if (attacker.action === 'charge' && !(aCharge && bCharge)) {
    if (!attacker.chargeCredited) { attacker.chargeCredited = true; recordCharge(s.stats, attacker.id); }
    setAction(attacker, 'recover', B.chargeRecovery);
    if (!victimGuarding) setAction(victim, 'stagger', B.staggerTime);
  }
  const mx = (a.body.position.x + b.body.position.x) / 2;
  const my = (a.body.position.y + b.body.position.y) / 2;
  if (victimGuarding && res.closing >= B.minGuardSpeed) { recordGuard(s.stats, victim.id); guardHitSound(ctx); }
  else bodyHitSound(ctx, res.closing);
  s.impacts.push({ x: mx, y: my, age: 0, strength: Math.min(1, res.closing / 400) });
  if (s.impacts.length > 5) s.impacts.shift();
  dust(s, mx, my, Math.min(9, 3 + Math.floor(res.closing / 80)), 90 + res.closing * 0.2);
}

/** Locked together too long: break the clinch so neither wrestler can stall the round. Runs after contact resolution. */
function breakClinch(s: SumoState, dt: number): void {
  const a = s.units.p1;
  const b = s.units.p2;
  const gap = Math.hypot(b.body.position.x - a.body.position.x, b.body.position.y - a.body.position.y) - a.spec.radius - b.spec.radius;
  if (gap >= 2 || a.falling || b.falling) { s.contactTime = 0; return; }
  s.contactTime += dt;
  if (s.contactTime <= B.clinchLimit) return;
  s.contactTime = 0;
  const dx = b.body.position.x - a.body.position.x;
  const dy = b.body.position.y - a.body.position.y;
  const d = Math.hypot(dx, dy) || 1;
  a.body.velocity.x -= (dx / d) * B.clinchBreakSpeed; a.body.velocity.y -= (dy / d) * B.clinchBreakSpeed;
  b.body.velocity.x += (dx / d) * B.clinchBreakSpeed; b.body.velocity.y += (dy / d) * B.clinchBreakSpeed;
}

function capSpeed(u: SumoUnit): void {
  const v = u.body.velocity;
  const sp = Math.hypot(v.x, v.y);
  if (sp > B.maxKnockSpeed) { v.x *= B.maxKnockSpeed / sp; v.y *= B.maxKnockSpeed / sp; }
}

function sanitize(u: SumoUnit): void {
  const p = u.body.position; const v = u.body.velocity;
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) { p.x = u.body.prevPosition.x = CENTRE.x; p.y = u.body.prevPosition.y = startY(u.id); v.x = 0; v.y = 0; }
  if (!Number.isFinite(v.x) || !Number.isFinite(v.y)) { v.x = 0; v.y = 0; }
}

function decide(s: SumoState, ctx: EngineContext<never>): void {
  if (s.resolution || s.ended) return;
  const a = s.units.p1; const b = s.units.p2;
  if (a.falling && b.falling) { s.resolution = { winner: null, reason: 'rematch', t: 0 }; return; }
  if (a.falling || b.falling) {
    const winner: PlayerId = a.falling ? 'p2' : 'p1';
    s.resolution = { winner, reason: 'ringOut', t: 0 };
    recordRingOut(s.stats, winner);
    return;
  }
  if (s.clock.expired && !s.levelAtTime) {
    const da = Math.hypot(a.body.position.x - CENTRE.x, a.body.position.y - CENTRE.y);
    const db = Math.hypot(b.body.position.x - CENTRE.x, b.body.position.y - CENTRE.y);
    const w = centreWinner(da, db);
    if (w) s.resolution = { winner: w, reason: 'time', t: 0 };
    else if (s.settings.suddenDeath) s.levelAtTime = true; // the session starts sudden death
    else { s.ended = true; ctx.endRound({ winner: 'draw', reason: 'time' }); }
  }
}

export function stepSumoBattle(s: SumoState, dt: number, ctx: EngineContext<never>): void {
  s.time += dt;
  s.clock.tick(dt);
  s.hitCooldown = Math.max(0, s.hitCooldown - dt);
  s.launched = true;
  if (s.suddenDeath) s.radius = suddenDeathRadius(Math.max(0, s.clock.elapsed - (s.settings.seconds ?? 0)));
  for (const id of PLAYERS) {
    const u = s.units[id];
    stepUnit(s, u, dt, ctx);
    u.preVx = u.body.velocity.x; u.preVy = u.body.velocity.y;
    if (u.falling) u.fallT += dt;
  }
  s.world.step(dt);
  for (const id of PLAYERS) sanitize(s.units[id]);
  handleContact(s, ctx);
  breakClinch(s, dt);
  capSpeed(s.units.p1); capSpeed(s.units.p2);
  // Face the opponent while standing still, so the charge has a sensible direction.
  for (const id of PLAYERS) {
    const u = s.units[id]; const o = s.units[otherPlayer(id)];
    if ((u.action === 'idle' || u.action === 'guard') && !u.falling) {
      const want = Math.atan2(o.body.position.y - u.body.position.y, o.body.position.x - u.body.position.x);
      u.face = turnToward(u.face, want, 5 * dt);
    }
  }
  const arena = arenaOf(s);
  for (const id of PLAYERS) {
    const u = s.units[id];
    if (!u.falling && isRingOut(arena, u.body.position.x, u.body.position.y)) {
      u.falling = true; u.fallT = 0; setAction(u, 'idle');
      u.body.velocity.x *= 0.5; u.body.velocity.y *= 0.5;
      ringOutSound(ctx);
      dust(s, u.body.position.x, u.body.position.y, 10, 100);
    }
  }
  decide(s, ctx);
  for (const im of s.impacts) im.age += dt;
  while (s.impacts.length > 0 && s.impacts[0].age > 0.35) s.impacts.shift();
  s.particles.update(dt);

  const res = s.resolution;
  if (res) {
    res.t += dt;
    if (res.winner) { s.winner = res.winner; s.victoryT = res.t; }
    if (res.t >= B.resolveDelay) {
      s.resolution = null;
      if (res.reason === 'rematch') {
        placeUnits(s);
      } else if (res.winner) {
        s.ended = true;
        ctx.score(res.winner, 1, `su-r${ctx.round}`);
        ctx.sound('roundWin', 1);
        ctx.endRound({ winner: res.winner, reason: res.reason });
      } else { s.ended = true; ctx.endRound({ winner: 'draw', reason: res.reason }); }
    }
  }
}

function placeUnits(s: SumoState): void {
  for (const id of PLAYERS) {
    const u = s.units[id];
    u.body.position.x = u.body.prevPosition.x = CENTRE.x; u.body.position.y = u.body.prevPosition.y = startY(id);
    u.body.velocity.x = 0; u.body.velocity.y = 0;
    u.falling = false; u.fallT = 0; u.inX = 0; u.inY = 0; u.chargeLatch = false; u.guardHeld = false; u.chargeHeld = false;
    setAction(u, 'idle'); u.face = startFace(id);
  }
  s.radius = B.ringRadius; s.contactTime = 0;
}

export function resetSumoRound(s: SumoState): void {
  for (const id of PLAYERS) { const u = s.units[id]; u.stamina.fill(); u.chargeCd.reset(); u.sinceSpend = 9; u.chargeCredited = false; }
  placeUnits(s);
  s.clock.reset(); s.suddenDeath = false; s.levelAtTime = false; s.resolution = null; s.ended = false; s.hitCooldown = 0; s.launched = false;
  s.winner = null; s.victoryT = 0; s.particles.clear(); s.impacts.length = 0;
}

const RENDERER = createSumoRenderer();

export const sumoBattleModule: GameModule<SumoState, never, never, GameConfiguration> = {
  id: 'sumoBattle',
  timing: 'real-time',
  continuous: true,
  logicalSize: { width: SU_W, height: SU_H },
  overtimeSec: 25,
  rules: createSumoRules(),
  renderer: RENDERER,
  reserveControlBands: true,
  Controls: createArenaControls([{ id: 'charge', label: 'Charge', size: 1.1 }, { id: 'guard', label: 'Guard', size: 1.0, color: '#4DA3FF' }]),
  validateConfig: config => validateSumoOptions(config.options),
  createInitialState: config => createSumoState(config),
  handleInput(s: SumoState, input: GameInput, ctx) { applySumoInput(s, input, ctx.config.mode === 'local'); },
  update: (s, dt, ctx) => stepSumoBattle(s, dt, ctx),
  resetRound: s => resetSumoRound(s),
  createAI: (config, rng) => new SumoBattleAI('p2', config.difficulty, rng),
  getStats: s => statisticsToRecord(s.stats),
  dispose: s => { s.world.clear(); s.particles.clear(); },
};
