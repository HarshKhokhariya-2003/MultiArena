import { profileFor } from '../shared/ai/AIDifficulty';
import type { SeededRandom } from '../shared/ai/SeededRandom';
import type { EngineContext, GameConfiguration, GameInput, GameModule, PlayerId } from '../shared/core/GameTypes';
import { createBody, type PhysicsBody } from '../shared/physics/PhysicsBody';
import { Category } from '../shared/physics/PhysicsConstants';
import { PhysicsWorld, type CollisionEvent } from '../shared/physics/PhysicsWorld';
import { ParticleSystem } from '../shared/rendering/ParticleSystem';
import { AirHockeyAI } from './AirHockeyAI';
import { goalFeedback, postHitFeedback, strikerHitFeedback, wallHitFeedback } from './AirHockeyAudio';
import { OVERTIME_SEC, resolveAirHockeySettings, validateAirHockeyOptions, type AirHockeySettings } from './AirHockeyConfig';
import { AH_H, AH_W, ARENA, BOTTOM_Y, CENTER_X, CORNER, MID_Y, TOP_Y, TRAIL_LENGTH } from './AirHockeyGeometry';
import { applyStrikerInput } from './AirHockeyInput';
import { clampStriker, confinePuck, detectGoal, leftTableIllegally, postsFor, strikerPuckResponse, strikerVelocity, unstickPuck, type V2 } from './AirHockeyPhysics';
import { createAirHockeyRules, otherPlayer } from './AirHockeyRules';
import { createStatistics, recordGoal, recordSave, recordShot, recordSpeed, SHOT_MIN_SPEED, statisticsToRecord } from './AirHockeyStatistics';
import { createAirHockeyRenderer } from './AirHockeyScene';
import type { AirHockeyState, StrikerState } from './AirHockeyTypes';

export { AH_H, AH_W, ARENA };

const PLAYERS: readonly PlayerId[] = ['p1', 'p2'];
const HIT_COOLDOWN = 0.05;
/** Minimum seconds between two hits by the same striker for the second to count in the statistics. */
const STAT_GAP = 0.4;
const homeY = (id: PlayerId): number => (id === 'p1' ? BOTTOM_Y - 90 : TOP_Y + 90);
const tmp: V2 = { x: 0, y: 0 };

type Rng = Pick<SeededRandom, 'next' | 'range' | 'noise'>;

function makeStriker(id: PlayerId, s: AirHockeySettings, speedScale: number): StrikerState {
  const p = s.physics;
  const body = createBody({
    tag: id, type: 'kinematic', shape: { kind: 'circle', radius: p.strikerRadius }, x: CENTER_X, y: homeY(id),
    restitution: p.strikerRestitution, friction: 0, category: id === 'p1' ? Category.player1 : Category.player2, mask: Category.ball,
  });
  return { id, body, targetX: CENTER_X, targetY: homeY(id), speedScale, lastDragX: null, lastDragY: null, touching: false, sinceHit: 9 };
}

function buildWorld(s: AirHockeySettings): { world: PhysicsWorld } {
  const p = s.physics;
  const world = new PhysicsWorld(
    { gravity: { x: 0, y: 0 }, maxSpeed: p.maxPuckSpeed * 1.5, restitutionThreshold: 6 },
    { ...ARENA, closed: { left: true, right: true, top: false, bottom: false } },
  );
  const wallW = (ARENA.width - p.goalWidth) / 2;
  const thick = 40;
  for (const [cy, name] of [[TOP_Y - thick / 2, 'top'], [BOTTOM_Y + thick / 2, 'bottom']] as const) {
    world.add(createBody({ tag: `endwall-${name}-l`, type: 'static', shape: { kind: 'rect', width: wallW, height: thick }, x: ARENA.x + wallW / 2, y: cy, restitution: p.wallRestitution, friction: 0, category: Category.wall }));
    world.add(createBody({ tag: `endwall-${name}-r`, type: 'static', shape: { kind: 'rect', width: wallW, height: thick }, x: ARENA.x + ARENA.width - wallW / 2, y: cy, restitution: p.wallRestitution, friction: 0, category: Category.wall }));
  }
  for (const player of PLAYERS) for (const post of postsFor(player, p)) {
    world.add(createBody({ tag: 'post', type: 'static', shape: { kind: 'circle', radius: p.postRadius }, x: post.x, y: post.y, restitution: p.postRestitution, friction: 0, category: Category.wall }));
  }
  // Diagonal corner guards: a puck can never wedge into a right angle.
  const R = ARENA.x + ARENA.width;
  world.add(createBody({ tag: 'corner', type: 'static', shape: { kind: 'segment', dx: CORNER, dy: -CORNER }, x: ARENA.x, y: TOP_Y + CORNER, restitution: p.wallRestitution, friction: 0, category: Category.wall }));
  world.add(createBody({ tag: 'corner', type: 'static', shape: { kind: 'segment', dx: CORNER, dy: CORNER }, x: R - CORNER, y: TOP_Y, restitution: p.wallRestitution, friction: 0, category: Category.wall }));
  world.add(createBody({ tag: 'corner', type: 'static', shape: { kind: 'segment', dx: CORNER, dy: CORNER }, x: ARENA.x, y: BOTTOM_Y - CORNER, restitution: p.wallRestitution, friction: 0, category: Category.wall }));
  world.add(createBody({ tag: 'corner', type: 'static', shape: { kind: 'segment', dx: CORNER, dy: -CORNER }, x: R - CORNER, y: BOTTOM_Y, restitution: p.wallRestitution, friction: 0, category: Category.wall }));
  return { world };
}

export function createAirHockeyState(config: GameConfiguration, rng: Rng): AirHockeyState {
  const settings = resolveAirHockeySettings(config);
  const p = settings.physics;
  const { world } = buildWorld(settings);
  const puck = createBody({
    tag: 'puck', shape: { kind: 'circle', radius: p.puckRadius }, x: CENTER_X, y: MID_Y, mass: p.puckMass, restitution: p.wallRestitution, friction: 0,
    linearDamping: p.puckDamping, groundFriction: p.puckFriction, maxSpeed: p.maxPuckSpeed, category: Category.ball,
  });
  const ai = config.mode === 'ai';
  const strikers = { p1: makeStriker('p1', settings, 1), p2: makeStriker('p2', settings, ai ? profileFor(config.difficulty).speed : 1) };
  world.add(strikers.p1.body);
  world.add(strikers.p2.body);
  world.add(puck);
  const particles = new ParticleSystem(160);
  particles.colorIndex('#FFFFFF');
  const state: AirHockeyState = {
    settings, world, puck, strikers, phase: 'serve', phaseTimer: 0.6, serveSide: rng.next() < 0.5 ? 'p1' : 'p2', preVx: 0, preVy: 0, pointIndex: 0,
    stats: createStatistics(), particles, rings: [], trail: new Float32Array(TRAIL_LENGTH * 2), trailHead: 0,
    goalLight: { player: null, t: 0 }, clock: 0, scores: [0, 0], rejectedGoals: 0, restTimer: 0,
  };
  placePuckForServe(state, 0.6);
  return state;
}

/** Freeze the puck in the conceding player's half and start the restart delay. Nobody can score while it is frozen. */
export function placePuckForServe(s: AirHockeyState, delay: number): void {
  const y = s.serveSide === 'p1' ? BOTTOM_Y - 160 : TOP_Y + 160;
  s.puck.enabled = false;
  s.restTimer = 0;
  s.puck.position.x = s.puck.prevPosition.x = CENTER_X;
  s.puck.position.y = s.puck.prevPosition.y = y;
  s.puck.velocity.x = 0;
  s.puck.velocity.y = 0;
  s.phase = 'serve';
  s.phaseTimer = delay;
  for (let i = 0; i < s.trail.length; i += 2) { s.trail[i] = CENTER_X; s.trail[i + 1] = y; }
}

function stepStrikers(s: AirHockeyState, dt: number): void {
  const p = s.settings.physics;
  for (const id of PLAYERS) {
    const st = s.strikers[id];
    const b = st.body;
    const target = clampStriker(p, id, st.targetX, st.targetY);
    strikerVelocity(b.position, b.velocity, target, dt, p.maxStrikerSpeed * st.speedScale, p.strikerAccel, tmp);
    // Keep the striker on its legal area: the next position is clamped and the velocity follows.
    const next = clampStriker(p, id, b.position.x + tmp.x * dt, b.position.y + tmp.y * dt);
    b.velocity.x = (next.x - b.position.x) / dt;
    b.velocity.y = (next.y - b.position.y) / dt;
  }
}

function burst(s: AirHockeyState, x: number, y: number, count: number, speed: number, color: string): void {
  s.particles.burst(x, y, count, speed, 0.4, 3, s.particles.colorIndex(color), Math.random);
}

function awardGoal(s: AirHockeyState, scorer: PlayerId, ctx: EngineContext<never>): void {
  if (s.phase !== 'live') return; // a goal can only be scored once
  const p = s.settings.physics;
  s.phase = 'scored';
  s.phaseTimer = p.goalDelay;
  s.puck.velocity.x = 0;
  s.puck.velocity.y = 0;
  s.puck.enabled = false;
  const eventId = `ah-r${ctx.round}-g${s.pointIndex}`;
  s.pointIndex++;
  if (ctx.score(scorer, 1, eventId)) {
    s.scores[scorer === 'p1' ? 0 : 1]++;
    recordGoal(s.stats, scorer);
  }
  s.serveSide = otherPlayer(scorer);
  s.goalLight.player = scorer;
  s.goalLight.t = 1.4;
  goalFeedback(ctx);
  const y = scorer === 'p1' ? TOP_Y + 6 : BOTTOM_Y - 6;
  burst(s, s.puck.position.x, y, 16, 170, '#FFFFFF');
  const target = s.settings.targetGoals;
  if (Math.max(s.scores[0], s.scores[1]) >= target) {
    for (let i = 0; i < 4; i++) burst(s, ARENA.x + (ARENA.width * (i + 0.5)) / 4, MID_Y + (scorer === 'p1' ? 80 : -80), 8, 220, i % 2 ? '#FFC93C' : '#FFFFFF');
  }
}

function onStrikerHit(s: AirHockeyState, id: PlayerId, ctx: EngineContext<never>): void {
  const p = s.settings.physics;
  const st = s.strikers[id];
  if (st.sinceHit < HIT_COOLDOWN) return;
  const puck = s.puck;
  const sp = st.body.position;
  let nx = puck.position.x - sp.x;
  let ny = puck.position.y - sp.y;
  let d = Math.hypot(nx, ny);
  if (d < 1e-6) { nx = 0; ny = id === 'p1' ? -1 : 1; d = 1; }
  nx /= d; ny /= d;
  const preSpeed = Math.hypot(s.preVx, s.preVy);
  const sinceLast = st.sinceHit;
  const resp = strikerPuckResponse(p, { x: s.preVx, y: s.preVy }, st.body.velocity, nx, ny);
  if (!resp) return;
  st.sinceHit = 0;
  puck.velocity.x = resp.vx;
  puck.velocity.y = resp.vy;
  const R = p.strikerRadius + p.puckRadius;
  if (d < R) { puck.position.x = sp.x + nx * R; puck.position.y = sp.y + ny * R; }
  const out = Math.hypot(resp.vx, resp.vy);
  const towardOwnGoal = id === 'p1' ? s.preVy > 0 : s.preVy < 0;
  const towardOpponent = id === 'p1' ? resp.vy < 0 : resp.vy > 0;
  // A striker that keeps pushing the puck is one shot or save, not one per contact.
  if (sinceLast >= STAT_GAP) {
    if (towardOwnGoal && preSpeed >= SHOT_MIN_SPEED) recordSave(s.stats, id);
    if (towardOpponent && out >= SHOT_MIN_SPEED) recordShot(s.stats, id);
  }
  strikerHitFeedback(ctx, resp.closing, p.maxPuckSpeed);
  const hx = sp.x + nx * p.strikerRadius;
  const hy = sp.y + ny * p.strikerRadius;
  s.rings.push({ x: hx, y: hy, age: 0, strength: Math.min(1, Math.max(0.3, resp.closing / p.maxPuckSpeed)) });
  if (s.rings.length > 6) s.rings.shift();
  burst(s, hx, hy, Math.min(6, 2 + Math.floor(resp.closing / 250)), 110, '#FFFFFF');
}

function handleCollisions(s: AirHockeyState, ctx: EngineContext<never>): void {
  const p = s.settings.physics;
  for (const e of s.world.getEvents() as readonly CollisionEvent[]) {
    if (e.sensor) continue;
    const aIsPuck = e.a === s.puck;
    if (!aIsPuck && e.b !== s.puck) continue;
    const other: PhysicsBody | null = aIsPuck ? e.b : e.a;
    if (other === null) { wallHitFeedback(ctx, e.speed, p.maxPuckSpeed); continue; }
    if (other.tag === 'p1' || other.tag === 'p2') onStrikerHit(s, other.tag, ctx);
    else if (other.tag === 'post') postHitFeedback(ctx, e.speed, p.maxPuckSpeed);
    else wallHitFeedback(ctx, e.speed, p.maxPuckSpeed);
  }
}

export function stepAirHockey(s: AirHockeyState, dt: number, ctx: EngineContext<never>): void {
  const p = s.settings.physics;
  s.clock += dt;
  s.strikers.p1.sinceHit += dt;
  s.strikers.p2.sinceHit += dt;
  if (s.goalLight.t > 0) s.goalLight.t = Math.max(0, s.goalLight.t - dt);
  stepStrikers(s, dt);
  const puck = s.puck;
  const live = s.phase === 'live';
  if (live) { s.preVx = puck.velocity.x; s.preVy = puck.velocity.y; }

  s.world.step(dt);

  if (live) {
    handleCollisions(s, ctx);
    for (const id of PLAYERS) {
      confinePuck(p, puck.position, puck.velocity);
      unstickPuck(p, puck.position, puck.velocity, s.strikers[id].body.position);
    }
    let sp = Math.hypot(puck.velocity.x, puck.velocity.y);
    if (!Number.isFinite(sp)) { puck.velocity.x = 0; puck.velocity.y = 0; sp = 0; }
    if (sp > p.maxPuckSpeed) { puck.velocity.x *= p.maxPuckSpeed / sp; puck.velocity.y *= p.maxPuckSpeed / sp; sp = p.maxPuckSpeed; }
    if (sp < 3) { puck.velocity.x = 0; puck.velocity.y = 0; sp = 0; }
    recordSpeed(s.stats, sp);
    // Shot clock: a puck left at rest too long is passed to the other half, so a passive player cannot stall the match.
    if (sp < 25) s.restTimer += dt; else s.restTimer = 0;
    if (s.restTimer >= p.restLimit) {
      s.restTimer = 0;
      const toTop = puck.position.y > MID_Y;
      puck.position.y = puck.prevPosition.y = toTop ? TOP_Y + 160 : BOTTOM_Y - 160;
      puck.position.x = puck.prevPosition.x = CENTER_X + (puck.position.x - CENTER_X) * 0.5;
      puck.velocity.x = 0; puck.velocity.y = 0;
      s.rings.push({ x: puck.position.x, y: puck.position.y, age: 0, strength: 0.6 });
    }
    s.trailHead = (s.trailHead + 1) % TRAIL_LENGTH;
    s.trail[s.trailHead * 2] = puck.position.x;
    s.trail[s.trailHead * 2 + 1] = puck.position.y;

    const scorer = detectGoal(puck.prevPosition, puck.position, p);
    if (scorer) awardGoal(s, scorer, ctx);
    else if (leftTableIllegally(puck.position, p)) {
      // Never a goal: put the puck back on the table, heading inward.
      s.rejectedGoals++;
      puck.position.x = Math.min(ARENA.x + ARENA.width - p.puckRadius, Math.max(ARENA.x + p.puckRadius, puck.position.x));
      puck.position.y = Math.min(BOTTOM_Y - p.puckRadius - 1, Math.max(TOP_Y + p.puckRadius + 1, puck.position.y));
      puck.velocity.x = (CENTER_X - puck.position.x) * 0.8;
      puck.velocity.y = (MID_Y - puck.position.y) * 0.8;
    }
  } else {
    const before = Math.ceil(s.phaseTimer / 0.5);
    s.phaseTimer -= dt;
    if (s.phase === 'serve') {
      const after = Math.ceil(Math.max(0, s.phaseTimer) / 0.5);
      if (after !== before && after >= 1 && after <= 2 && s.pointIndex > 0) ctx.sound('countdown', 0.5);
    }
    if (s.phaseTimer <= 0) {
      if (s.phase === 'scored') placePuckForServe(s, p.restartDelay);
      else {
        // Always start play from the serve spot, whatever happened to the frozen puck meanwhile.
        placePuckForServe(s, 0);
        puck.enabled = true;
        s.phase = 'live';
      }
    }
  }

  for (const r of s.rings) r.age += dt;
  while (s.rings.length > 0 && s.rings[0].age > 0.35) s.rings.shift();
  s.particles.update(dt);
}

const RENDERER = createAirHockeyRenderer();

export const airHockeyModule: GameModule<AirHockeyState, never, never, GameConfiguration> = {
  id: 'airHockey',
  timing: 'real-time',
  continuous: true,
  logicalSize: { width: AH_W, height: AH_H },
  overtimeSec: OVERTIME_SEC,
  rules: createAirHockeyRules(),
  renderer: RENDERER,
  validateConfig: config => validateAirHockeyOptions(config.options),
  createInitialState: (config, ctx) => createAirHockeyState(config, ctx.rng),
  handleInput(s: AirHockeyState, input: GameInput) { applyStrikerInput(s, input); },
  update: (s, dt, ctx) => stepAirHockey(s, dt, ctx),
  resetRound(s) {
    s.scores = [0, 0];
    s.pointIndex = 0;
    for (const id of PLAYERS) {
      const st = s.strikers[id];
      st.body.position.x = st.body.prevPosition.x = CENTER_X;
      st.body.position.y = st.body.prevPosition.y = homeY(id);
      st.body.velocity.x = 0; st.body.velocity.y = 0;
      st.targetX = CENTER_X; st.targetY = homeY(id);
      st.touching = false; st.lastDragX = null; st.lastDragY = null;
    }
    s.particles.clear();
    s.rings.length = 0;
    s.goalLight.t = 0;
    placePuckForServe(s, 0.6);
  },
  createAI: (config, rng) => new AirHockeyAI('p2', config.difficulty, rng),
  createZones: (_orientation, config) => (config?.mode === 'ai'
    ? [{ id: 'ah-p1', player: 'p1', kind: 'drag', rect: { x: 0, y: 0, width: 1, height: 1 }, maxPointers: 1 }]
    : [
      { id: 'ah-p2', player: 'p2', kind: 'drag', rect: { x: 0, y: 0, width: 1, height: 0.5 }, maxPointers: 1 },
      { id: 'ah-p1', player: 'p1', kind: 'drag', rect: { x: 0, y: 0.5, width: 1, height: 0.5 }, maxPointers: 1 },
    ]),
  getStats: s => statisticsToRecord(s.stats),
  dispose: s => { s.world.clear(); s.particles.clear(); },
};
