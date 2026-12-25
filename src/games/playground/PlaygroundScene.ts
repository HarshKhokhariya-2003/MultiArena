import type { SkCanvas } from '@shopify/react-native-skia';
import type { EngineContext, GameInput, GameModule, GameRenderer, GameRules, PlayerId, RenderContext } from '../shared/core/GameTypes';
import { createBody, type PhysicsBody } from '../shared/physics/PhysicsBody';
import { Category } from '../shared/physics/PhysicsConstants';
import { PhysicsWorld } from '../shared/physics/PhysicsWorld';
import { drawArena } from '../shared/rendering/ArenaRenderer';
import { drawParticles } from '../shared/rendering/ParticleRenderer';
import { ParticleSystem } from '../shared/rendering/ParticleSystem';
import { drawBody, drawBodyDebug } from '../shared/rendering/PhysicsBodyRenderer';
import { Painter } from '../shared/rendering/Painter';
import { clamp } from '../shared/physics/Vector2';

export const PG_W = 360;
export const PG_H = 480;
const ARENA = { x: 10, y: 10, width: PG_W - 20, height: PG_H - 20 };
const PADDLE_R = 26;
const MAX_PADDLE_SPEED = 1100;
export const MAX_BALLS = 200;

export type PlaygroundParams = {
  /** Multiplier on launch speed. */
  speed: number;
  restitution: number;
  /** Surface friction: 0 (ice) .. 1. Drives both collision friction and ground deceleration. */
  friction: number;
  balls: number;
};

export type PlaygroundState = {
  world: PhysicsWorld;
  balls: PhysicsBody[];
  crates: PhysicsBody[];
  paddles: Record<PlayerId, PhysicsBody>;
  targets: Record<PlayerId, { x: number; y: number }>;
  pointers: Record<PlayerId, { x: number; y: number; active: boolean }>;
  particles: ParticleSystem;
  params: PlaygroundParams;
  debug: boolean;
  collisions: number;
  goalHits: number;
};

export type PlaygroundEvent = { type: 'collision' };

export const DEFAULT_PARAMS: PlaygroundParams = { speed: 1, restitution: 0.9, friction: 0.1, balls: 6 };

const BALL_COLORS = ['#FFB52A', '#2DBE4E', '#B79CFF', '#FF5CA8', '#7FE3D9', '#FFFFFF'];

function applyMaterial(b: PhysicsBody, p: PlaygroundParams): void {
  b.restitution = p.restitution;
  b.friction = p.friction;
  b.groundFriction = p.friction * 140;
}

function spawnBall(s: PlaygroundState, rng: EngineContext<PlaygroundEvent>['rng'], index: number, speedOverride?: number): PhysicsBody {
  const r = 9 + rng.range(0, 7);
  const a = rng.range(0, Math.PI * 2);
  const sp = (speedOverride ?? rng.range(160, 360)) * s.params.speed;
  const b = createBody({
    tag: 'ball', shape: { kind: 'circle', radius: r }, x: rng.range(70, PG_W - 70), y: PG_H / 2 + rng.range(-60, 60),
    vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, mass: r * r * 0.02, category: Category.ball,
  });
  b.mask = Category.all;
  applyMaterial(b, s.params);
  b.tag = `ball-${index}`;
  return b;
}

function build(ctx: EngineContext<PlaygroundEvent>, params: PlaygroundParams): PlaygroundState {
  const world = new PhysicsWorld({ gravity: { x: 0, y: 0 } }, { ...ARENA });
  const particles = new ParticleSystem(240);
  particles.setLimit(240);
  particles.colorIndex('#FFFFFF');
  const s: PlaygroundState = {
    world, balls: [], crates: [],
    paddles: {
      p1: createBody({ tag: 'p1', type: 'kinematic', shape: { kind: 'circle', radius: PADDLE_R }, x: PG_W / 2, y: PG_H - 70, category: Category.player1 }),
      p2: createBody({ tag: 'p2', type: 'kinematic', shape: { kind: 'circle', radius: PADDLE_R }, x: PG_W / 2, y: 70, category: Category.player2 }),
    },
    targets: { p1: { x: PG_W / 2, y: PG_H - 70 }, p2: { x: PG_W / 2, y: 70 } },
    pointers: { p1: { x: 0, y: 0, active: false }, p2: { x: 0, y: 0, active: false } },
    particles, params: { ...params }, debug: false, collisions: 0, goalHits: 0,
  };
  world.add(s.paddles.p1);
  world.add(s.paddles.p2);
  // Static obstacles: a centre block and two slanted bars, to exercise rect and segment collisions.
  world.add(createBody({ tag: 'block', type: 'static', shape: { kind: 'rect', width: 70, height: 24 }, x: PG_W / 2, y: PG_H / 2, restitution: 0.9 }));
  world.add(createBody({ tag: 'bar-l', type: 'static', shape: { kind: 'segment', dx: 60, dy: 40 }, x: 40, y: PG_H / 2 - 20 }));
  world.add(createBody({ tag: 'bar-r', type: 'static', shape: { kind: 'segment', dx: -60, dy: 40 }, x: PG_W - 40, y: PG_H / 2 - 20 }));
  // Goal sensors score points for the opposite player.
  world.add(createBody({ tag: 'goal-top', type: 'static', isSensor: true, shape: { kind: 'rect', width: 120, height: 14 }, x: PG_W / 2, y: ARENA.y + 7, category: Category.sensor }));
  world.add(createBody({ tag: 'goal-bottom', type: 'static', isSensor: true, shape: { kind: 'rect', width: 120, height: 14 }, x: PG_W / 2, y: ARENA.y + ARENA.height - 7, category: Category.sensor }));
  for (let i = 0; i < 3; i++) {
    const c = createBody({ tag: `crate-${i}`, shape: { kind: 'rect', width: 34, height: 34 }, x: 90 + i * 90, y: PG_H / 2 + (i % 2 ? 50 : -50), mass: 2.5, category: Category.default });
    applyMaterial(c, s.params);
    s.crates.push(c);
    world.add(c);
  }
  for (let i = 0; i < params.balls; i++) {
    const b = spawnBall(s, ctx.rng, i);
    s.balls.push(b);
    world.add(b);
  }
  return s;
}

/** Change the number of balls in place (stress test). */
export function setBallCount(s: PlaygroundState, n: number, ctx: Pick<EngineContext<PlaygroundEvent>, 'rng'>): void {
  const target = clamp(Math.round(n), 0, MAX_BALLS);
  s.params.balls = target;
  while (s.balls.length > target) s.world.remove(s.balls.pop() as PhysicsBody);
  while (s.balls.length < target) {
    const b = spawnBall(s, ctx.rng, s.balls.length);
    s.balls.push(b);
    s.world.add(b);
  }
}

export function setMaterial(s: PlaygroundState, patch: Partial<PlaygroundParams>): void {
  s.params = { ...s.params, ...patch };
  for (const b of s.balls) applyMaterial(b, s.params);
  for (const c of s.crates) applyMaterial(c, s.params);
}

/** Fire a very fast ball at the nearest wall to verify it cannot tunnel through. */
export function fireFastBall(s: PlaygroundState, speed = 2400): void {
  const b = createBody({ tag: 'fast', shape: { kind: 'circle', radius: 8 }, x: PG_W / 2, y: PG_H / 2 + 80, vx: speed * 0.35, vy: -speed * 0.94, mass: 0.3, maxSpeed: 2600 });
  applyMaterial(b, s.params);
  s.balls.push(b);
  s.world.add(b);
}

export function resetPlayground(s: PlaygroundState, ctx: EngineContext<PlaygroundEvent>): void {
  s.world.clear();
  const fresh = build(ctx, s.params);
  Object.assign(s, fresh, { debug: s.debug });
}

const playgroundRules: GameRules<PlaygroundState> = { evaluate: () => null };

const renderer: GameRenderer<PlaygroundState> & { painter: Painter } = {
  painter: new Painter(),
  draw(canvas: SkCanvas, s: Readonly<PlaygroundState>, rc: RenderContext) {
    const p = this.painter;
    const q = rc.quality;
    s.particles.setLimit(q.maxParticles);
    drawArena(canvas, p, rc.width, rc.height, ARENA, {
      background: '#1B1230', backgroundBottom: '#0B0B12', floor: '#2B2250', line: '#B79CFF', border: '#0B0B12', centerLine: 'horizontal', centerCircle: true,
    }, q);
    for (const b of s.world.bodies) {
      if (b.tag === 'goal-top') p.rect(canvas, b.position.x - 60, b.position.y - 7, 120, 14, '#FF4B4B', 0.55);
      else if (b.tag === 'goal-bottom') p.rect(canvas, b.position.x - 60, b.position.y - 7, 120, 14, '#19A7E8', 0.55);
    }
    for (const b of s.world.bodies) {
      if (b.isSensor) continue;
      let fill = '#7B2FA0';
      if (b.tag === 'p1') fill = '#FF4B4B';
      else if (b.tag === 'p2') fill = '#19A7E8';
      else if (b.tag.startsWith('ball')) fill = BALL_COLORS[b.id % BALL_COLORS.length];
      else if (b.tag === 'fast') fill = '#FFFFFF';
      else if (b.tag.startsWith('crate')) fill = '#D9532C';
      else if (b.tag.startsWith('bar')) fill = '#FFB52A';
      drawBody(canvas, p, b, rc.alpha, { fill, highlight: b.tag.startsWith('ball') }, q);
    }
    drawParticles(canvas, p, s.particles);
    if (s.debug) {
      for (const b of s.world.bodies) drawBodyDebug(canvas, p, b, rc.alpha);
      p.rectOutline(canvas, ARENA.x, ARENA.y, ARENA.width, ARENA.height, 1.5, '#22C55E');
    }
    for (const id of ['p1', 'p2'] as const) {
      const ptr = s.pointers[id];
      if (!ptr.active) continue;
      const c = id === 'p1' ? '#FF4B4B' : '#19A7E8';
      p.ring(canvas, ptr.x, ptr.y, 20, 3, c);
      p.circle(canvas, ptr.x, ptr.y, 4, c);
    }
  },
  dispose() { this.painter.dispose(); },
};

export const playgroundModule: GameModule<PlaygroundState, never, PlaygroundEvent> = {
  id: 'enginePlayground',
  timing: 'real-time',
  continuous: true,
  logicalSize: { width: PG_W, height: PG_H },
  rules: playgroundRules,
  renderer,
  validateConfig: () => null,
  createInitialState: (_config, ctx) => build(ctx, DEFAULT_PARAMS),
  handleInput(s, input: GameInput) {
    if (input.type !== 'drag') return;
    const t = s.targets[input.player];
    const ptr = s.pointers[input.player];
    if (input.phase === 'end') { ptr.active = false; return; }
    t.x = input.x;
    t.y = input.y;
    ptr.x = input.x;
    ptr.y = input.y;
    ptr.active = true;
  },
  update(s, dt, ctx) {
    for (const id of ['p1', 'p2'] as const) {
      const p = s.paddles[id];
      const t = s.targets[id];
      const minY = id === 'p1' ? PG_H / 2 + PADDLE_R + 4 : ARENA.y + PADDLE_R;
      const maxY = id === 'p1' ? ARENA.y + ARENA.height - PADDLE_R : PG_H / 2 - PADDLE_R - 4;
      const tx = clamp(t.x, ARENA.x + PADDLE_R, ARENA.x + ARENA.width - PADDLE_R);
      const ty = clamp(t.y, minY, maxY);
      let vx = (tx - p.position.x) / dt;
      let vy = (ty - p.position.y) / dt;
      const sp = Math.hypot(vx, vy);
      if (sp > MAX_PADDLE_SPEED) { vx *= MAX_PADDLE_SPEED / sp; vy *= MAX_PADDLE_SPEED / sp; }
      p.velocity.x = vx;
      p.velocity.y = vy;
    }
    s.world.step(dt);
    for (const e of s.world.getEvents()) {
      if (e.sensor) {
        const goal = e.a.tag.startsWith('goal') ? e.a : e.b;
        const ball = e.a.tag.startsWith('goal') ? e.b : e.a;
        if (goal && ball && !ball.tag.startsWith('p')) {
          s.goalHits++;
          ctx.score(goal.tag === 'goal-top' ? 'p1' : 'p2', 1, `goal-${ball.id}-${Math.floor(ctx.time * 2)}`);
        }
        continue;
      }
      s.collisions++;
      if (e.speed > 40) {
        const x = e.b ? (e.a.position.x + e.b.position.x) / 2 : e.a.position.x;
        const y = e.b ? (e.a.position.y + e.b.position.y) / 2 : e.a.position.y;
        s.particles.burst(x, y, Math.min(6, 1 + Math.floor(e.speed / 120)), 120, 0.35, 3, 0, Math.random);
        ctx.feedback('collision');
      }
    }
    s.particles.update(dt);
  },
  resetRound: (s, ctx) => resetPlayground(s, ctx),
  dispose: s => { s.world.clear(); s.particles.clear(); },
};

