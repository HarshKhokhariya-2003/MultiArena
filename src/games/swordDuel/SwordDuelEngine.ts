import { profileFor } from '../shared/ai/AIDifficulty';
import { turnToward } from '../shared/animation/angles';
import { AbilityCooldown } from '../shared/combat/AbilityCooldown';
import { approachVelocity } from '../shared/combat/CharacterMovement';
import { RoundClock } from '../shared/combat/RoundClock';
import { createArenaControls } from '../shared/controls/ArenaControls';
import type { EngineContext, GameConfiguration, GameInput, GameModule, PlayerId } from '../shared/core/GameTypes';
import { ParticleSystem } from '../shared/rendering/ParticleSystem';
import { SwordDuelAI } from './SwordDuelAI';
import type { SwordAudio } from './SwordDuelAudioFacade';
import { createSwordAudio } from './SwordDuelAudioImpl';
import { advanceState, createMeters, isFree, resolveHits, startAttack, startDodge, transition } from './SwordDuelCombat';
import { resolveSwordSettings, specFor, SWORD_BALANCE as B, validateSwordOptions } from './SwordDuelConfig';
import { FLOOR, SD_H, SD_W, START } from './SwordDuelGeometry';
import { applySwordInput } from './SwordDuelInput';
import { createSwordRules, otherPlayer } from './SwordDuelRules';
import { createSwordRenderer } from './SwordDuelScene';
import { createStatistics, statisticsToRecord } from './SwordDuelStatistics';
import type { Fighter, SwordState } from './SwordDuelTypes';

export { SD_H, SD_W };
const PLAYERS: readonly PlayerId[] = ['p1', 'p2'];
const faceStart = (id: PlayerId): number => (id === 'p1' ? -Math.PI / 2 : Math.PI / 2);

function makeFighter(id: PlayerId, characterId: string, speedScale: number): Fighter {
  const { health, stamina } = createMeters();
  return {
    id, spec: specFor(characterId), x: START[id].x, y: START[id].y, px: START[id].x, py: START[id].y, vx: 0, vy: 0, face: faceStart(id),
    health, stamina, dodgeCd: new AbilityCooldown(B.dodgeCooldown), state: 'idle', stateT: 0, inX: 0, inY: 0,
    attackHeld: false, attackHeldT: 0, lightBuf: 0, heavyDone: false, blockHeld: false, blockT: 0, dodgeBuf: 0, dodgeHeld: false,
    attack: 'light', swingId: 0, swingHit: false, swingDodged: false, invulnerable: false, sinceSpend: 9, dodgeDx: 0, dodgeDy: 0, swingFlash: 0, speedScale,
  };
}

export function createSwordState(config: GameConfiguration): SwordState {
  const settings = resolveSwordSettings(config);
  const ai = config.mode === 'ai';
  return {
    settings, fighters: { p1: makeFighter('p1', settings.p1, 1), p2: makeFighter('p2', settings.p2, ai ? profileFor(config.difficulty).speed : 1) },
    clock: new RoundClock(settings.seconds), stats: createStatistics(), particles: new ParticleSystem(120), suddenDeath: false, levelAtTime: false,
    resolution: null, ended: false, time: 0, swingCounter: 0, winner: null, victoryT: 0, effects: [],
  };
}

function stateSpeed(f: Fighter): number {
  switch (f.state) {
    case 'idle': case 'moving': return 1;
    case 'blocking': return B.blockSpeed;
    case 'attackWindup': return B.windupSpeed;
    case 'attackRecovery': return B.recoverySpeed;
    default: return 0;
  }
}

function stepFighter(s: SwordState, f: Fighter, o: Fighter, dt: number, audio: SwordAudio): void {
  if (f.state === 'defeated') { const k = Math.exp(-B.knockbackDecay * dt); f.vx *= k; f.vy *= k; return; }
  f.dodgeCd.update(dt);
  f.sinceSpend += dt;
  f.lightBuf = Math.max(0, f.lightBuf - dt);
  f.dodgeBuf = Math.max(0, f.dodgeBuf - dt);
  if (f.attackHeld) f.attackHeldT += dt;
  f.swingFlash = Math.max(0, f.swingFlash - dt * 6);
  advanceState(f, dt);
  if (s.resolution) { f.inX = 0; f.inY = 0; f.blockHeld = false; f.attackHeld = false; f.lightBuf = 0; f.dodgeBuf = 0; }

  const awayX = f.x - o.x; const awayY = f.y - o.y; const am = Math.hypot(awayX, awayY) || 1;
  if (f.dodgeBuf > 0 && startDodge(s, f, awayX / am, awayY / am, audio)) f.dodgeBuf = 0;
  if (isFree(f)) {
    if (f.attackHeld && f.attackHeldT >= B.heavyHold && !f.heavyDone) { if (startAttack(s, f, 'heavy', audio)) f.heavyDone = true; }
    else if (f.lightBuf > 0 && startAttack(s, f, 'light', audio)) f.lightBuf = 0;
  }
  if (f.blockHeld && isFree(f) && f.stamina.value > 0 && transition(f, 'blocking')) f.blockT = 0;
  if (f.state === 'blocking') { if (!f.blockHeld) transition(f, 'idle'); else f.blockT += dt; }
  if (f.state !== 'blocking') f.blockT = 0;

  // Stamina comes back after a short pause, more slowly while busy or guarding.
  if (f.sinceSpend > B.regenDelay) f.stamina.restore(f.spec.regen * (isFree(f) ? 1 : f.state === 'blocking' ? 0.3 : 0.5) * dt);

  // Movement.
  const k = stateSpeed(f);
  if (f.state === 'dodging' && f.stateT < B.dodgeDash) { f.vx = f.dodgeDx * B.dodgeSpeed; f.vy = f.dodgeDy * B.dodgeSpeed; }
  else if (k > 0) {
    const out = { x: 0, y: 0 };
    approachVelocity(f.vx, f.vy, f.inX * f.spec.maxSpeed * k * f.speedScale, f.inY * f.spec.maxSpeed * k * f.speedScale, f.spec.accel, f.spec.accel, dt, out);
    f.vx = out.x; f.vy = out.y;
  } else { const d = Math.exp(-B.knockbackDecay * dt); f.vx *= d; f.vy *= d; }
  if (isFree(f)) { const moving = Math.hypot(f.inX, f.inY) > 0.1; if (moving && f.state === 'idle') transition(f, 'moving'); else if (!moving && f.state === 'moving') transition(f, 'idle'); }
  if (f.state !== 'attacking' && f.state !== 'dodging') f.face = turnToward(f.face, Math.atan2(o.y - f.y, o.x - f.x), f.spec.turnRate * dt);
}

function integrate(s: SwordState, dt: number): void {
  const R = B.fighterRadius;
  for (const id of PLAYERS) {
    const f = s.fighters[id];
    f.px = f.x; f.py = f.y;
    if (!Number.isFinite(f.vx + f.vy)) { f.vx = 0; f.vy = 0; }
    f.x += f.vx * dt; f.y += f.vy * dt;
    if (!Number.isFinite(f.x + f.y)) { f.x = START[id].x; f.y = START[id].y; }
  }
  const a = s.fighters.p1; const b = s.fighters.p2;
  const dx = b.x - a.x; const dy = b.y - a.y; const d = Math.hypot(dx, dy);
  if (d < R * 2) {
    const nx = d < 1e-6 ? 1 : dx / d; const ny = d < 1e-6 ? 0 : dy / d; const push = (R * 2 - d) / 2;
    a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
  }
  for (const id of PLAYERS) {
    const f = s.fighters[id];
    if (f.x < FLOOR.left + R) { f.x = FLOOR.left + R; if (f.vx < 0) f.vx = 0; }
    if (f.x > FLOOR.right - R) { f.x = FLOOR.right - R; if (f.vx > 0) f.vx = 0; }
    if (f.y < FLOOR.top + R) { f.y = FLOOR.top + R; if (f.vy < 0) f.vy = 0; }
    if (f.y > FLOOR.bottom - R) { f.y = FLOOR.bottom - R; if (f.vy > 0) f.vy = 0; }
  }
}

function decide(s: SwordState): void {
  if (s.resolution || s.ended) return;
  const a = s.fighters.p1; const b = s.fighters.p2;
  s.stats.p1Health = a.health.value; s.stats.p2Health = b.health.value;
  const aDown = a.state === 'defeated'; const bDown = b.state === 'defeated';
  if (aDown && bDown) { s.resolution = { winner: null, reason: 'doubleKO', t: 0 }; return; }
  if (aDown || bDown) { s.resolution = { winner: aDown ? 'p2' : 'p1', reason: 'knockout', t: 0 }; return; }
  if (s.clock.expired && !s.levelAtTime) {
    const d = a.health.value - b.health.value;
    if (Math.abs(d) > B.levelHealth) s.resolution = { winner: d > 0 ? 'p1' : 'p2', reason: 'time', t: 0 };
    else s.levelAtTime = true; // level: the session starts sudden death
  }
}

export function stepSwordDuel(s: SwordState, dt: number, ctx: EngineContext<never>): void {
  const audio = createSwordAudio(ctx);
  s.time += dt;
  s.clock.tick(dt);
  for (const id of PLAYERS) stepFighter(s, s.fighters[id], s.fighters[otherPlayer(id)], dt, audio);
  integrate(s, dt);
  resolveHits(s, audio);
  decide(s);
  for (const e of s.effects) e.age += dt;
  while (s.effects.length > 0 && s.effects[0].age > 0.4) s.effects.shift();
  s.particles.update(dt);
  const res = s.resolution;
  if (res) {
    res.t += dt;
    if (res.winner) { s.winner = res.winner; s.victoryT = res.t; }
    if (res.t >= B.resolveDelay) {
      s.resolution = null; s.ended = true;
      if (res.winner) { ctx.score(res.winner, 1, `sd-r${ctx.round}`); ctx.sound('roundWin', 1); ctx.endRound({ winner: res.winner, reason: res.reason }); }
      else ctx.endRound({ winner: 'draw', reason: res.reason });
    }
  }
}

export function resetSwordRound(s: SwordState): void {
  for (const id of PLAYERS) {
    const f = s.fighters[id];
    f.health.fill(); f.stamina.fill(); f.dodgeCd.reset();
    f.x = f.px = START[id].x; f.y = f.py = START[id].y; f.vx = 0; f.vy = 0; f.face = faceStart(id);
    f.state = 'idle'; f.stateT = 0; f.inX = 0; f.inY = 0; f.attackHeld = false; f.attackHeldT = 0; f.lightBuf = 0; f.heavyDone = false;
    f.blockHeld = false; f.blockT = 0; f.dodgeBuf = 0; f.dodgeHeld = false; f.swingHit = false; f.swingDodged = false; f.invulnerable = false; f.sinceSpend = 9; f.swingFlash = 0;
  }
  s.clock.reset(); s.suddenDeath = false; s.levelAtTime = false; s.resolution = null; s.ended = false; s.winner = null; s.victoryT = 0;
  s.effects.length = 0; s.particles.clear();
  s.stats.p1Health = B.maxHealth; s.stats.p2Health = B.maxHealth;
}

const RENDERER = createSwordRenderer();

export const swordDuelModule: GameModule<SwordState, never, never, GameConfiguration> = {
  id: 'swordDuel',
  timing: 'real-time',
  continuous: true,
  logicalSize: { width: SD_W, height: SD_H },
  overtimeSec: 20,
  rules: createSwordRules(),
  renderer: RENDERER,
  reserveControlBands: true,
  Controls: createArenaControls([{ id: 'attack', label: 'Attack', size: 1.1 }, { id: 'block', label: 'Block', size: 0.9, color: '#4DA3FF' }, { id: 'dodge', label: 'Dodge', size: 0.9, color: '#7BE0A0' }]),
  validateConfig: config => validateSwordOptions(config.options),
  createInitialState: config => createSwordState(config),
  handleInput(s: SwordState, input: GameInput, ctx) { applySwordInput(s, input, ctx.config.mode === 'local'); },
  update: (s, dt, ctx) => stepSwordDuel(s, dt, ctx),
  resetRound: s => resetSwordRound(s),
  createAI: (config, rng) => new SwordDuelAI('p2', config.difficulty, rng),
  getStats: s => statisticsToRecord(s.stats),
  dispose: s => { s.particles.clear(); },
};
