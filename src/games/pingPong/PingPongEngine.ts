import type { SeededRandom } from '../shared/ai/SeededRandom';
import type { EngineContext, GameConfiguration, GameInput, GameModule, PlayerId } from '../shared/core/GameTypes';
import { createBody, type PhysicsBody } from '../shared/physics/PhysicsBody';
import { Category } from '../shared/physics/PhysicsConstants';
import { PhysicsWorld, type CollisionEvent } from '../shared/physics/PhysicsWorld';
import { clamp } from '../shared/physics/Vector2';
import { ParticleSystem } from '../shared/rendering/ParticleSystem';
import { profileFor } from '../shared/ai/AIDifficulty';
import { PingPongAI } from './PingPongAI';
import { paddleHitFeedback, pointFeedback, serveFeedback, wallBounceFeedback } from './PingPongAudio';
import { resolvePingPongSettings, validatePingPongOptions, type PingPongSettings } from './PingPongConfig';
import { applyPaddleInput } from './PingPongInput';
import { applySpin, constrainDirection, deflectBall, paddleVelocity, rallySpeed } from './PingPongPhysics';
import { createPingPongRules, otherPlayer, roundWinner } from './PingPongRules';
import { createStatistics, recordPointEnd, recordReturn, recordSpeed, statisticsToRecord } from './PingPongStatistics';
import type { PaddleState, PingPongState } from './PingPongTypes';
import { ARENA, PADDLE_INSET, PP_H, PP_W, TRAIL_LENGTH } from './PingPongGeometry';
import { createPingPongRenderer } from './PingPongScene';

export { ARENA, PADDLE_INSET, PP_H, PP_W, TRAIL_LENGTH };
const PADDLE_COOLDOWN = 0.12;

const PLAYERS: readonly PlayerId[] = ['p1', 'p2'];
const paddleY = (id: PlayerId): number => (id === 'p1' ? ARENA.y + ARENA.height - PADDLE_INSET : ARENA.y + PADDLE_INSET);
export const paddleBounds = (s: PingPongSettings): { minX: number; maxX: number } => ({
  minX: ARENA.x + s.physics.paddleWidth / 2, maxX: ARENA.x + ARENA.width - s.physics.paddleWidth / 2,
});

type Rng = Pick<SeededRandom, 'next' | 'range' | 'noise'>;

function makePaddle(id: PlayerId, s: PingPongSettings, speedScale: number): PaddleState {
  const p = s.physics;
  const body = createBody({
    tag: id, type: 'kinematic', shape: { kind: 'rect', width: p.paddleWidth, height: p.paddleHeight },
    x: ARENA.x + ARENA.width / 2, y: paddleY(id), restitution: p.paddleRestitution, friction: 0,
    category: id === 'p1' ? Category.player1 : Category.player2,
  });
  return { id, body, targetX: body.position.x, speedScale, lastDragX: null, touching: false };
}

export function createPingPongState(config: GameConfiguration, rng: Rng): PingPongState {
  const settings = resolvePingPongSettings(config);
  const p = settings.physics;
  const world = new PhysicsWorld(
    { gravity: { x: 0, y: 0 }, maxSpeed: p.maxSpeed * 1.2, restitutionThreshold: 8 },
    { ...ARENA, closed: { left: true, right: true, top: false, bottom: false } },
  );
  const ball = createBody({
    tag: 'ball', shape: { kind: 'circle', radius: p.ballRadius }, x: ARENA.x + ARENA.width / 2, y: ARENA.y + ARENA.height / 2,
    mass: p.ballMass, restitution: p.wallRestitution, friction: 0, linearDamping: 0, groundFriction: 0, maxSpeed: p.maxSpeed * 1.1, category: Category.ball,
  });
  const ai = config.mode === 'ai';
  const aiScale = profileFor(config.difficulty).speed;
  const paddles = { p1: makePaddle('p1', settings, 1), p2: makePaddle('p2', settings, ai ? aiScale : 1) };
  world.add(paddles.p1.body);
  world.add(paddles.p2.body);
  world.add(ball);
  const particles = new ParticleSystem(160);
  particles.colorIndex('#FFFFFF');
  const first: PlayerId = rng.next() < 0.5 ? 'p1' : 'p2';
  return {
    settings, world, ball, paddles, phase: 'serve', phaseTimer: p.serveDelay + 0.2, serveToward: first, speed: p.serveSpeed,
    rallyHits: 0, spin: 0, ballAngle: 0, sinceHit: { p1: 9, p2: 9 }, pointIndex: 0, stats: createStatistics(), particles, rings: [],
    trail: new Float32Array(TRAIL_LENGTH * 2), trailHead: 0, flash: { player: null, t: 0 }, clock: 0, scores: [0, 0],
  };
}

/** Puts the ball back at centre, paddles at their defaults, and starts a serve delay. Statistics are kept. */
export function resetForServe(s: PingPongState, delay: number): void {
  const p = s.settings.physics;
  s.ball.enabled = true;
  s.ball.position.x = s.ball.prevPosition.x = ARENA.x + ARENA.width / 2;
  s.ball.position.y = s.ball.prevPosition.y = ARENA.y + ARENA.height / 2;
  s.ball.velocity.x = 0;
  s.ball.velocity.y = 0;
  s.phase = 'serve';
  s.phaseTimer = delay;
  s.speed = p.serveSpeed;
  s.rallyHits = 0;
  s.spin = 0;
  s.sinceHit.p1 = s.sinceHit.p2 = 9;
  for (let i = 0; i < s.trail.length; i += 2) { s.trail[i] = s.ball.position.x; s.trail[i + 1] = s.ball.position.y; }
}

/** Launch toward `serveToward` at the serve speed, at a modest random angle that never starts horizontal. */
export function launchServe(s: PingPongState, rng: Rng): void {
  const p = s.settings.physics;
  const dirY = s.serveToward === 'p1' ? 1 : -1;
  const angle = rng.range(-0.38, 0.38);
  s.speed = p.serveSpeed;
  const v = constrainDirection(Math.sin(angle) * s.speed, dirY * Math.cos(angle) * s.speed, s.speed, p, dirY);
  s.ball.velocity.x = v.vx;
  s.ball.velocity.y = v.vy;
  s.phase = 'live';
  s.phaseTimer = 0;
}

function stepPaddles(s: PingPongState, dt: number): void {
  const p = s.settings.physics;
  const { minX, maxX } = paddleBounds(s.settings);
  for (const id of PLAYERS) {
    const pad = s.paddles[id];
    const b = pad.body;
    b.prevPosition.x = b.position.x;
    b.prevPosition.y = b.position.y;
    b.velocity.x = paddleVelocity(b.position.x, b.velocity.x, pad.targetX, dt, p.paddleMaxSpeed * pad.speedScale, p.paddleAccel, minX, maxX);
    b.velocity.y = 0;
  }
}

function burst(s: PingPongState, x: number, y: number, count: number, speed: number, color: string, scale: number): void {
  const n = Math.max(1, Math.round(count * scale));
  s.particles.burst(x, y, n, speed, 0.4, 3, s.particles.colorIndex(color), Math.random);
}

function awardPoint(s: PingPongState, scorer: PlayerId, ctx: EngineContext<never>): void {
  if (s.phase !== 'live') return; // a point can only end once
  const p = s.settings.physics;
  s.phase = 'scored';
  s.phaseTimer = p.pointDelay;
  s.ball.velocity.x = 0;
  s.ball.velocity.y = 0;
  s.ball.enabled = false;
  recordPointEnd(s.stats, s.rallyHits);
  const eventId = `pp-r${ctx.round}-p${s.pointIndex}`;
  s.pointIndex++;
  if (ctx.score(scorer, 1, eventId)) s.scores[scorer === 'p1' ? 0 : 1]++;
  s.serveToward = otherPlayer(scorer);
  s.flash.player = scorer;
  s.flash.t = 0.9;
  pointFeedback(ctx);
  const y = scorer === 'p1' ? ARENA.y + 6 : ARENA.y + ARENA.height - 6;
  burst(s, s.ball.position.x, y, 14, 150, '#FFFFFF', 1);
  if (roundWinner(s.scores, s.settings.targetScore, s.settings.winByTwo)) {
    // Victory celebration: confetti from the winner's end line.
    const cy = scorer === 'p1' ? ARENA.y + ARENA.height - 30 : ARENA.y + 30;
    for (let i = 0; i < 4; i++) burst(s, ARENA.x + (ARENA.width * (i + 0.5)) / 4, cy, 8, 210, i % 2 ? '#FFC93C' : '#FFFFFF', 1);
  }
}

function onPaddleHit(s: PingPongState, id: PlayerId, ctx: EngineContext<never>): void {
  const p = s.settings.physics;
  const pad = s.paddles[id];
  const ball = s.ball;
  const pb = pad.body;
  const dir = id === 'p1' ? -1 : 1;
  const faceY = pb.position.y + dir * (p.paddleHeight / 2);
  // Hits from behind the paddle (the ball is past it) are left to the ordinary collision response.
  const behind = id === 'p1' ? ball.position.y > pb.position.y + p.paddleHeight / 2 : ball.position.y < pb.position.y - p.paddleHeight / 2;
  if (behind || s.sinceHit[id] < PADDLE_COOLDOWN) return;
  s.sinceHit[id] = 0;
  s.rallyHits++;
  s.speed = rallySpeed(p, s.rallyHits);
  const out = deflectBall({ p, ballX: ball.position.x, paddleX: pb.position.x, paddleHalfWidth: p.paddleWidth / 2, paddleVx: pb.velocity.x, speed: s.speed, outDirY: dir });
  ball.velocity.x = out.vx;
  ball.velocity.y = out.vy;
  s.spin = out.spin;
  // Never leave the ball overlapping the paddle: put it just outside the face it was hit from.
  const minY = faceY + dir * (p.ballRadius + 0.5);
  if ((dir < 0 && ball.position.y > minY) || (dir > 0 && ball.position.y < minY)) ball.position.y = minY;
  recordReturn(s.stats, id);
  paddleHitFeedback(ctx, s.speed, p.maxSpeed);
  s.rings.push({ x: ball.position.x, y: faceY, age: 0, strength: clamp(s.speed / p.maxSpeed, 0.3, 1) });
  if (s.rings.length > 6) s.rings.shift();
  burst(s, ball.position.x, faceY, 4, 90, '#FFFFFF', 1);
}

function handleCollisions(s: PingPongState, ctx: EngineContext<never>): void {
  const p = s.settings.physics;
  for (const e of s.world.getEvents() as readonly CollisionEvent[]) {
    if (e.sensor) continue;
    const aIsBall = e.a === s.ball;
    if (!aIsBall && e.b !== s.ball) continue;
    const other: PhysicsBody | null = aIsBall ? e.b : e.a;
    if (other === null) {
      if (e.side === 'left' || e.side === 'right') {
        wallBounceFeedback(ctx, e.speed, p.maxSpeed);
        s.spin *= -0.5; // a wall reverses and weakens spin
        burst(s, s.ball.position.x, s.ball.position.y, 2, 60, '#FFFFFF', 1);
      }
    } else if (other.tag === 'p1' || other.tag === 'p2') {
      onPaddleHit(s, other.tag, ctx);
    }
  }
}

export function stepPingPong(s: PingPongState, dt: number, ctx: EngineContext<never>): void {
  const p = s.settings.physics;
  if (!Number.isFinite(s.speed) || s.speed <= 0) s.speed = p.serveSpeed;
  s.clock += dt;
  s.sinceHit.p1 += dt;
  s.sinceHit.p2 += dt;
  if (s.flash.t > 0) s.flash.t = Math.max(0, s.flash.t - dt);
  stepPaddles(s, dt);

  if (s.phase === 'live') {
    const v = applySpin(s.ball.velocity.x, s.ball.velocity.y, s.spin, dt);
    s.ball.velocity.x = v.vx;
    s.ball.velocity.y = v.vy;
    s.spin *= Math.exp(-p.spinDecay * dt);
    s.ball.prevPosition.x = s.ball.position.x;
    s.ball.prevPosition.y = s.ball.position.y;
  }

  s.world.step(dt);

  if (s.phase === 'live') {
    handleCollisions(s, ctx);
    // The rally speed is a game variable: hold the ball to it, and keep its direction useful.
    const b = s.ball;
    const cur = Math.hypot(b.velocity.x, b.velocity.y);
    if (!Number.isFinite(cur) || cur < 1) {
      b.velocity.x = 0;
      b.velocity.y = (s.serveToward === 'p1' ? 1 : -1) * s.speed;
    } else {
      const fallback = Math.sign(b.velocity.y) || (s.serveToward === 'p1' ? 1 : -1);
      const c = constrainDirection(b.velocity.x, b.velocity.y, s.speed, p, fallback);
      b.velocity.x = c.vx;
      b.velocity.y = c.vy;
    }
    recordSpeed(s.stats, s.speed);
    s.ballAngle += (b.velocity.x * 0.04 + s.spin * 6) * dt;
    s.trailHead = (s.trailHead + 1) % TRAIL_LENGTH;
    s.trail[s.trailHead * 2] = b.position.x;
    s.trail[s.trailHead * 2 + 1] = b.position.y;
    // Goal: the ball's centre crossed an end line.
    if (b.position.y < ARENA.y) awardPoint(s, 'p1', ctx);
    else if (b.position.y > ARENA.y + ARENA.height) awardPoint(s, 'p2', ctx);
  } else {
    s.phaseTimer -= dt;
    if (s.phaseTimer <= 0) {
      if (s.phase === 'scored') resetForServe(s, p.serveDelay);
      else if (s.phase === 'serve') { launchServe(s, ctx.rng); serveFeedback(ctx); }
    }
  }

  for (const r of s.rings) r.age += dt;
  while (s.rings.length > 0 && s.rings[0].age > 0.35) s.rings.shift();
  s.particles.update(dt);
}

function aiFor(config: GameConfiguration, rng: SeededRandom): PingPongAI {
  return new PingPongAI('p2', config.difficulty, rng);
}

const PING_PONG_RENDERER = createPingPongRenderer();

export const pingPongModule: GameModule<PingPongState, never, never, GameConfiguration> = {
  id: 'pingPong',
  timing: 'real-time',
  continuous: true,
  logicalSize: { width: PP_W, height: PP_H },
  rules: createPingPongRules(),
  renderer: PING_PONG_RENDERER,
  validateConfig: config => validatePingPongOptions(config.options),
  createInitialState: (config, ctx) => createPingPongState(config, ctx.rng),
  handleInput(s: PingPongState, input: GameInput) {
    const { minX, maxX } = paddleBounds(s.settings);
    applyPaddleInput(s, input, minX, maxX);
  },
  update: (s, dt, ctx) => stepPingPong(s, dt, ctx),
  resetRound(s) {
    s.scores = [0, 0];
    s.pointIndex = 0;
    for (const id of PLAYERS) { const pad = s.paddles[id]; pad.body.position.x = pad.body.prevPosition.x = ARENA.x + ARENA.width / 2; pad.body.velocity.x = 0; pad.targetX = pad.body.position.x; pad.touching = false; pad.lastDragX = null; }
    s.particles.clear();
    s.rings.length = 0;
    s.flash.t = 0;
    resetForServe(s, s.settings.physics.serveDelay + 0.2);
  },
  createAI: (config, rng) => aiFor(config, rng),
  createZones: (_orientation, config) => (config?.mode === 'ai'
    ? [{ id: 'pp-p1', player: 'p1', kind: 'drag', rect: { x: 0, y: 0, width: 1, height: 1 }, maxPointers: 1 }]
    : [
      { id: 'pp-p2', player: 'p2', kind: 'drag', rect: { x: 0, y: 0, width: 1, height: 0.5 }, maxPointers: 1 },
      { id: 'pp-p1', player: 'p1', kind: 'drag', rect: { x: 0, y: 0.5, width: 1, height: 0.5 }, maxPointers: 1 },
    ]),
  getStats: s => statisticsToRecord(s.stats),
  dispose: s => { s.world.clear(); s.particles.clear(); },
};
