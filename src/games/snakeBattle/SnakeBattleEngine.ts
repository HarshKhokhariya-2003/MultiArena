import { SeededRandom } from '../shared/ai/SeededRandom';
import { createArenaControls } from '../shared/controls/ArenaControls';
import type { EngineContext, GameConfiguration, GameInput, GameModule, PlayerId } from '../shared/core/GameTypes';
import { ParticleSystem } from '../shared/rendering/ParticleSystem';
import { SpatialHash } from '../shared/spatial/SpatialHash';
import { SnakeBattleAI } from './SnakeBattleAI';
import { FIELD, FIELD_CX, FIELD_CY, FIELD_H, FIELD_W } from './SnakeBattleArenas';
import { boostFeedback, crashFeedback, eatFeedback, powerFeedback, shieldFeedback } from './SnakeBattleAudio';
import { headsTouch, probeHit, rebuildBodyHash, type HitKind } from './SnakeBattleCollision';
import { FOOD_TABLE, resolveSnakeSettings, SNAKE, validateSnakeOptions, type SnakeSettings } from './SnakeBattleConfig';
import { applyMagnet, spawnFood, updateFood } from './SnakeBattleFood';
import { applySnakeInput } from './SnakeBattleInput';
import { segmentsOf, steer, targetSpeed, updateBoost, updateLength } from './SnakeBattleMovement';
import { applyPower, opponentOf, slowFactorFor, updateEffects, updatePowerSpawns, POWER_COLOR } from './SnakeBattlePowerUps';
import { createSnakeRules } from './SnakeBattleRules';
import { createSnakeRenderer } from './SnakeBattleScene';
import { addBoost, addFood, addPower, addSurvival, createSnakeStats, noteLength, snakeStatsToRecord } from './SnakeBattleStatistics';
import { makeEnergy, makeTrail, type FoodItem, type PowerItem, type SnakeState, type SnakeUnit } from './SnakeBattleTypes';

export { FIELD_H, FIELD_W };
export const SNAKE_W = 360;
export const SNAKE_H = 560;
const PLAYERS: readonly PlayerId[] = ['p1', 'p2'];
const ACCEL = 420;
const SURVIVOR_BONUS = 25;

export function startPose(id: PlayerId, settings: SnakeSettings): { x: number; y: number; dir: number } {
  const tail = Math.max(36, settings.startSegs * SNAKE.segGap);
  return id === 'p1'
    ? { x: FIELD_CX - SNAKE.start.offsetX, y: FIELD.bottom - 20 - tail, dir: -Math.PI / 2 }
    : { x: FIELD_CX + SNAKE.start.offsetX, y: FIELD.top + 20 + tail, dir: Math.PI / 2 };
}

function placeUnit(u: SnakeUnit, settings: SnakeSettings): void {
  const p = startPose(u.id, settings);
  u.x = p.x; u.y = p.y; u.dir = p.dir; u.target = p.dir;
  u.length = u.targetLength = settings.startSegs * SNAKE.segGap;
  u.trail.reset(u.x, u.y, Math.cos(u.dir), Math.sin(u.dir), u.length + 6);
  u.speed = SNAKE.baseSpeed;
  u.energy.fill();
  u.boosting = false; u.boostHeld = false; u.sinceBoost = 0; u.hasInput = false; u.inX = 0; u.inY = 0;
  u.effects.speed = u.effects.double = u.effects.magnet = u.effects.shield = 0;
  u.grace = 0; u.alive = true; u.deadT = 0; u.respawnT = 0; u.cause = null; u.slowed = false; u.eat = 0; u.growPulse = 0;
  u.maxLen = segmentsOf(u.length);
}

function makeUnit(id: PlayerId, settings: SnakeSettings): SnakeUnit {
  const u: SnakeUnit = {
    id, x: 0, y: 0, dir: 0, target: 0, hasInput: false, speed: 0, trail: makeTrail(), length: 0, targetLength: 0, energy: makeEnergy(),
    boosting: false, boostHeld: false, sinceBoost: 0, inX: 0, inY: 0, effects: { speed: 0, double: 0, magnet: 0, shield: 0 },
    grace: 0, alive: true, deadT: 0, respawnT: 0, cause: null, slowed: false, eat: 0, growPulse: 0, maxLen: 0,
  };
  placeUnit(u, settings);
  return u;
}

export function createSnakeState(config: GameConfiguration): SnakeState {
  const settings = resolveSnakeSettings(config);
  const particles = new ParticleSystem(160);
  particles.colorIndex('#FFFFFF');
  return {
    settings, units: { p1: makeUnit('p1', settings), p2: makeUnit('p2', settings) }, food: [], powers: [],
    field: { x: 0, y: 0, r: SNAKE.power.slowRadius, t: 0, owner: 'p1', active: false },
    hash: new SpatialHash(FIELD.left, FIELD.top, FIELD_W, FIELD_H, 16, 460), particles, stats: createSnakeStats(), nextId: 1,
    foodTimer: 0.4, powerTimer: 4, time: 0, roundTime: 0, resolution: null, ended: false, suddenDeath: false, victoryT: 0, winner: null, pops: [], roundIndex: 0,
  };
}

function burst(s: SnakeState, x: number, y: number, n: number, speed: number, color: string): void {
  s.particles.burst(x, y, n, speed, 0.5, 2.6, s.particles.colorIndex(color), Math.random);
}
function pop(s: SnakeState, x: number, y: number, text: string, color: string): void {
  if (s.pops.length >= 8) s.pops.shift();
  s.pops.push({ x, y, text, age: 0, color });
}

function eliminate(s: SnakeState, u: SnakeUnit, cause: string, ctx: EngineContext<never>): void {
  if (!u.alive) return; // exactly once
  u.alive = false;
  u.cause = cause;
  u.deadT = 0;
  u.boosting = false;
  u.respawnT = SNAKE.score.respawnDelay;
  burst(s, u.x, u.y, 18, 160, s.settings[u.id].primary);
  crashFeedback(ctx);
  if (s.settings.mode === 'score') ctx.score(u.id, -SNAKE.score.penalty, `elim-${ctx.round}-${s.roundIndex}-${u.id}-${s.stats.eliminations[u.id === 'p1' ? 0 : 1]++}`);
}

function collectFood(s: SnakeState, u: SnakeUnit, f: FoodItem, ctx: EngineContext<never>): void {
  const info = FOOD_TABLE[f.kind];
  f.active = false;
  u.targetLength += info.growth * SNAKE.segGap;
  if (info.energy > 0) u.energy.restore(info.energy);
  const pts = info.score * (u.effects.double > 0 ? 2 : 1);
  ctx.score(u.id, pts, `food-${s.roundIndex}-${f.id}`);
  addFood(s.stats, u.id);
  u.eat = 1;
  burst(s, f.x, f.y, f.kind === 'normal' ? 6 : 12, 110, info.color);
  pop(s, f.x, f.y - 8, `+${pts}`, info.color);
  eatFeedback(ctx, f.kind);
}

function collectPower(s: SnakeState, u: SnakeUnit, p: PowerItem, ctx: EngineContext<never>): void {
  p.active = false;
  applyPower(s, u, p.kind);
  addPower(s.stats, u.id);
  burst(s, p.x, p.y, 14, 130, POWER_COLOR[p.kind]);
  powerFeedback(ctx);
}

function pickups(s: SnakeState, u: SnakeUnit, ctx: EngineContext<never>): void {
  const fr = SNAKE.headR + SNAKE.food.r;
  for (const f of s.food) if (f.active && f.born > 0.4 && (u.x - f.x) ** 2 + (u.y - f.y) ** 2 < fr * fr) collectFood(s, u, f, ctx);
  const pr = SNAKE.headR + SNAKE.power.r;
  for (const p of s.powers) if (p.active && (u.x - p.x) ** 2 + (u.y - p.y) ** 2 < pr * pr) collectPower(s, u, p, ctx);
}

function absorb(s: SnakeState, u: SnakeUnit, ctx: EngineContext<never>): void {
  u.effects.shield = 0;
  u.grace = SNAKE.power.shieldGrace;
  burst(s, u.x, u.y, 10, 120, '#5BC8FF');
  shieldFeedback(ctx);
}

/** One snake for one step. Movement is split into substeps no longer than `maxSubstep`, with a collision check at each, so boosted snakes cannot skip through a body. */
function moveUnit(s: SnakeState, u: SnakeUnit, dt: number, ctx: EngineContext<never>): void {
  updateEffects(s, u, dt);
  const was = u.boosting;
  const used = updateBoost(u, dt);
  if (used > 0) addBoost(s.stats, u.id, used);
  if (u.boosting && !was) boostFeedback(ctx);
  const slow = slowFactorFor(s, u);
  u.slowed = slow < 1;
  steer(u, s.settings, dt);
  const want = targetSpeed(u, slow);
  u.speed += Math.max(-ACCEL * dt, Math.min(ACCEL * dt, want - u.speed));
  u.speed = Math.min(SNAKE.maxSpeed, Math.max(0, Number.isFinite(u.speed) ? u.speed : SNAKE.baseSpeed));
  updateLength(u, dt);
  noteLength(s.stats, u.id, segmentsOf(u.length));
  applyMagnet(s, u, dt);
  u.eat = Math.max(0, u.eat - dt * 4);
  u.growPulse = Math.max(0, u.growPulse - dt * 5);

  const dist = u.speed * dt;
  const n = Math.max(1, Math.ceil(dist / SNAKE.maxSubstep));
  const sd = dist / n;
  const cx = Math.cos(u.dir);
  const cy = Math.sin(u.dir);
  for (let k = 0; k < n && u.alive; k++) {
    const nx = u.x + cx * sd;
    const ny = u.y + cy * sd;
    const hit: HitKind | null = probeHit(s, u.id, nx, ny, u.grace > 0);
    if (hit) {
      if (u.effects.shield > 0) {
        absorb(s, u, ctx);
        if (hit === 'wall') {
          // Bounce: turn back into the arena and skip this substep.
          const sideways = nx - SNAKE.headR < FIELD.left || nx + SNAKE.headR > FIELD.right;
          u.dir = sideways ? Math.PI - u.dir : -u.dir;
          u.target = u.dir;
          break;
        }
      } else {
        eliminate(s, u, hit, ctx);
        break;
      }
    }
    u.x = nx; u.y = ny;
    u.trail.advance(nx, ny);
    pickups(s, u, ctx);
  }
}

/** Head-on rule: a snake at least `headOnMargin` segments longer survives; otherwise both are eliminated. A shield saves its owner once. */
function resolveHeadOn(s: SnakeState, ctx: EngineContext<never>): void {
  const a = s.units.p1;
  const b = s.units.p2;
  if (!a.alive || !b.alive || a.grace > 0 || b.grace > 0 || !headsTouch(a, b)) return;
  const la = segmentsOf(a.length);
  const lb = segmentsOf(b.length);
  const victims: SnakeUnit[] = [];
  if (la - lb < SNAKE.headOnMargin) victims.push(a);
  if (lb - la < SNAKE.headOnMargin) victims.push(b);
  for (const v of victims) {
    if (v.effects.shield > 0) { absorb(s, v, ctx); v.dir += Math.PI; v.target = v.dir; } else eliminate(s, v, 'head', ctx);
  }
}

function respawn(s: SnakeState, u: SnakeUnit): void {
  placeUnit(u, s.settings);
  u.grace = SNAKE.score.spawnShield;
  // If the usual start is blocked by the other snake, use the mirrored lane instead.
  const o = s.units[opponentOf(u.id)];
  if (o.alive && Math.hypot(o.x - u.x, o.y - u.y) < 40) { u.y = FIELD_CY + (u.id === 'p1' ? 1 : -1) * 20; u.trail.reset(u.x, u.y, Math.cos(u.dir), Math.sin(u.dir), u.length + 6); }
  burst(s, u.x, u.y, 12, 110, '#FFFFFF');
}

function decide(s: SnakeState): void {
  if (s.resolution || s.ended || s.settings.mode === 'score') return;
  const a = s.units.p1;
  const b = s.units.p2;
  if (a.alive && b.alive) return;
  if (!a.alive && !b.alive) s.resolution = { winner: null, reason: 'simultaneous', t: 0 };
  else s.resolution = { winner: a.alive ? 'p1' : 'p2', reason: (a.alive ? b : a).cause ?? 'collision', t: 0 };
}

export function stepSnakeBattle(s: SnakeState, dt: number, ctx: EngineContext<never>): void {
  s.time += dt;
  s.roundTime += dt;
  rebuildBodyHash(s);
  if (!s.resolution) {
    updateFood(s, dt, ctx.rng);
    updatePowerSpawns(s, dt, ctx.rng);
  }
  for (const id of PLAYERS) {
    const u = s.units[id];
    if (u.alive) {
      if (s.resolution?.winner === id) { s.victoryT = s.resolution.t; continue; } // the survivor holds still while the result plays
      moveUnit(s, u, dt, ctx);
      if (!s.resolution) addSurvival(s.stats, id, dt);
    } else {
      u.deadT += dt;
      if (s.settings.mode === 'score' && !s.resolution) {
        u.respawnT -= dt;
        if (u.respawnT <= 0) respawn(s, u);
      }
    }
  }
  resolveHeadOn(s, ctx);
  decide(s);
  s.particles.update(dt);
  for (const p of s.pops) p.age += dt;
  while (s.pops.length > 0 && s.pops[0].age > 0.9) s.pops.shift();

  const res = s.resolution;
  if (res) {
    res.t += dt;
    if (res.winner) { s.winner = res.winner; s.victoryT = res.t; }
    if (res.t >= SNAKE.resolveDelay && !s.ended) {
      s.ended = true;
      if (res.winner) {
        ctx.score(res.winner, SURVIVOR_BONUS, `win-${s.roundIndex}`);
        ctx.sound('roundWin', 1);
        ctx.endRound({ winner: res.winner, reason: res.reason });
      } else {
        ctx.endRound({ winner: 'draw', reason: res.reason });
      }
    }
  }
}

export function resetSnakeRound(s: SnakeState, rng?: Pick<SeededRandom, 'next' | 'range'>): void {
  for (const id of PLAYERS) placeUnit(s.units[id], s.settings);
  s.food.length = 0;
  s.powers.length = 0;
  s.field.active = false;
  s.foodTimer = 0.4;
  s.powerTimer = 4;
  s.roundTime = 0;
  s.resolution = null; s.ended = false; s.suddenDeath = false; s.victoryT = 0; s.winner = null;
  s.roundIndex++;
  s.particles.clear();
  s.pops.length = 0;
  s.stats.roundStart = s.time;
  s.hash.clear();
  if (rng) primeFood(s, rng);
}

/** The first few fruit, so the arena is never empty when a round begins. */
export function primeFood(s: SnakeState, rng: Pick<SeededRandom, 'next' | 'range'>): void {
  rebuildBodyHash(s);
  for (let i = 0; i < 3; i++) spawnFood(s, rng, i === 0 ? 'normal' : undefined);
}

const RENDERER = createSnakeRenderer();

export const snakeBattleModule: GameModule<SnakeState, never, never, GameConfiguration> = {
  id: 'snakeBattle',
  timing: 'real-time',
  continuous: true,
  logicalSize: { width: SNAKE_W, height: SNAKE_H },
  overtimeSec: 20,
  rules: createSnakeRules(),
  renderer: RENDERER,
  reserveControlBands: true,
  Controls: createArenaControls([{ id: 'boost', label: 'Boost', size: 1.15 }]),
  validateConfig: config => validateSnakeOptions(config.options),
  createInitialState: config => {
    const s = createSnakeState(config);
    primeFood(s, new SeededRandom(config.seed));
    return s;
  },
  handleInput(s: SnakeState, input: GameInput, ctx) { applySnakeInput(s, input, ctx.config.mode === 'local'); },
  update: (s, dt, ctx) => stepSnakeBattle(s, dt, ctx),
  resetRound: (s, ctx) => resetSnakeRound(s, ctx.rng),
  createAI: (config, rng) => new SnakeBattleAI('p2', config.difficulty, rng),
  getStats: s => snakeStatsToRecord(s.stats),
  dispose: s => { s.particles.clear(); s.hash.clear(); },
};

