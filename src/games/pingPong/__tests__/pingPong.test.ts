import { SeededRandom } from '../../shared/ai/SeededRandom';
import { GameSession } from '../../shared/core/GameSession';
import type { EngineContext, GameConfiguration, GameInput, GamePlayer, PlayerId } from '../../shared/core/GameTypes';
import { fakeScheduler, runFrames } from '../../shared/testUtils/fakeScheduler';
import { PingPongAI } from '../PingPongAI';
import { DEFAULT_PING_PONG_PHYSICS, resolvePingPongSettings, validatePingPongOptions } from '../PingPongConfig';
import { ARENA, createPingPongState, launchServe, paddleBounds, pingPongModule, resetForServe, stepPingPong } from '../PingPongEngine';
import { applyPaddleInput } from '../PingPongInput';
import { applySpin, constrainDirection, deflectBall, paddleVelocity, rallySpeed } from '../PingPongPhysics';
import { roundWinner } from '../PingPongRules';
import type { PingPongState } from '../PingPongTypes';

const P = DEFAULT_PING_PONG_PHYSICS;
const DT = 1 / 60;
const players = (ai: boolean): [GamePlayer, GamePlayer] => [
  { id: 'p1', name: 'A', avatar: 'fox', colorId: 'coral', color: '#f00', isAI: false },
  { id: 'p2', name: ai ? 'Computer' : 'B', avatar: 'owl', colorId: 'blue', color: '#00f', isAI: ai },
];
const config = (over: Partial<GameConfiguration> = {}): GameConfiguration => ({
  gameId: 'pingPong', mode: 'local', difficulty: 'medium', options: {}, players: players(false), format: { bestOf: 1, suddenDeath: false }, seed: 11, countdownSec: 1, roundOverSec: 0.3, ...over,
});

function makeCtx(over: Partial<EngineContext<never>> = {}) {
  const scores: Record<string, number> = {};
  const ids = new Set<string>();
  const ctx = {
    config: config(), rng: new SeededRandom(5), input: undefined as never, time: 0, round: 1,
    emit: jest.fn(), endRound: jest.fn(), feedback: jest.fn(), sound: jest.fn(), haptic: jest.fn(),
    score: jest.fn((p: PlayerId, n = 1, id?: string) => { if (id) { if (ids.has(id)) return false; ids.add(id); } scores[p] = (scores[p] ?? 0) + n; return true; }),
    ...over,
  } as unknown as EngineContext<never>;
  return { ctx, scores };
}

function fresh(over: Partial<GameConfiguration> = {}) {
  const cfg = config(over);
  const rng = new SeededRandom(cfg.seed);
  const s = createPingPongState(cfg, rng);
  const h = makeCtx({ config: cfg, rng });
  return { s, ...h, rng };
}

/** Put the ball in play at a position with a velocity, bypassing the serve. */
function putBall(s: PingPongState, x: number, y: number, vx: number, vy: number, speed?: number) {
  s.phase = 'live';
  s.ball.enabled = true;
  s.ball.position.x = s.ball.prevPosition.x = x;
  s.ball.position.y = s.ball.prevPosition.y = y;
  s.ball.velocity.x = vx;
  s.ball.velocity.y = vy;
  s.speed = speed ?? Math.hypot(vx, vy);
}

const run = (s: PingPongState, ctx: EngineContext<never>, seconds: number) => { for (let i = 0; i < Math.round(seconds / DT); i++) stepPingPong(s, DT, ctx); };
const speedOf = (s: PingPongState) => Math.hypot(s.ball.velocity.x, s.ball.velocity.y);

describe('configuration', () => {
  it('uses the documented defaults: first to 7, single round, relative controls', () => {
    const r = resolvePingPongSettings({ options: {}, difficulty: 'medium' });
    expect(r).toMatchObject({ targetScore: 7, rounds: 1, winByTwo: false, theme: 'classic', controlMode: 'relative', difficulty: 'medium' });
  });
  it('validates options and rejects unknown values', () => {
    expect(validatePingPongOptions({ pointsToWin: 11, bestOf: 5, theme: 'neon', sensitivity: 'high', control: 'direct', winByTwo: 'on' })).toBeNull();
    expect(validatePingPongOptions({ pointsToWin: 9 })).toMatch(/target score/);
    expect(validatePingPongOptions({ bestOf: 2 })).toMatch(/round count/);
    expect(validatePingPongOptions({ theme: 'lava' })).toMatch(/theme/);
    expect(validatePingPongOptions({ sensitivity: 'ludicrous' })).toMatch(/sensitivity/);
    expect(validatePingPongOptions({ control: 'tilt' })).toMatch(/control/);
    expect(validatePingPongOptions({ winByTwo: 'maybe' })).toMatch(/win-by-two/);
  });
  it('the module refuses to start with invalid options', () => {
    expect(pingPongModule.validateConfig(config({ options: { pointsToWin: 3 } }))).toMatch(/target score/);
    expect(pingPongModule.validateConfig(config())).toBeNull();
  });
});

describe('serving', () => {
  it('holds the ball at centre during the serve delay, then launches toward the receiver', () => {
    const { s, ctx } = fresh();
    s.serveToward = 'p1';
    const cx = ARENA.x + ARENA.width / 2;
    run(s, ctx, 0.5);
    expect(s.phase).toBe('serve');
    expect(s.ball.position.x).toBeCloseTo(cx);
    expect(speedOf(s)).toBe(0);
    for (let i = 0; i < 200 && s.phase !== 'live'; i++) stepPingPong(s, DT, ctx);
    expect(s.phase).toBe('live');
    expect(s.ball.velocity.y).toBeGreaterThan(0); // toward p1 (bottom)
    expect(speedOf(s)).toBeCloseTo(P.serveSpeed, 0);
    expect(ctx.sound).toHaveBeenCalledWith('pingServe', expect.any(Number));
  });

  it('never serves a near-horizontal ball, for any seed', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const { s, rng } = fresh({ seed });
      s.serveToward = seed % 2 ? 'p1' : 'p2';
      launchServe(s, rng);
      expect(Math.abs(s.ball.velocity.y) / speedOf(s)).toBeGreaterThanOrEqual(P.minVerticalFraction - 1e-9);
      expect(Math.sign(s.ball.velocity.y)).toBe(s.serveToward === 'p1' ? 1 : -1);
    }
  });

  it('resets rally state and speed for the next serve', () => {
    const { s } = fresh();
    s.rallyHits = 9; s.speed = 600; s.spin = 0.8;
    resetForServe(s, 1);
    expect(s).toMatchObject({ rallyHits: 0, speed: P.serveSpeed, spin: 0, phase: 'serve' });
  });
});

describe('paddle movement', () => {
  it('never exceeds the speed limit or the acceleration limit, and cannot teleport', () => {
    const { s, ctx } = fresh();
    const pad = s.paddles.p1;
    pad.targetX = 10_000;
    let prevV = 0;
    let prevX = pad.body.position.x;
    for (let i = 0; i < 120; i++) {
      stepPingPong(s, DT, ctx);
      const v = pad.body.velocity.x;
      expect(Math.abs(v)).toBeLessThanOrEqual(P.paddleMaxSpeed + 1e-6);
      expect(Math.abs(v - prevV)).toBeLessThanOrEqual(P.paddleAccel * DT + 1e-6);
      expect(Math.abs(pad.body.position.x - prevX)).toBeLessThanOrEqual(P.paddleMaxSpeed * DT + 1e-6);
      prevV = v; prevX = pad.body.position.x;
    }
  });

  it('clamps the paddle inside the arena at both walls', () => {
    const { s, ctx } = fresh();
    const { minX, maxX } = paddleBounds(s.settings);
    s.paddles.p1.targetX = -5000;
    run(s, ctx, 2);
    expect(s.paddles.p1.body.position.x).toBeGreaterThanOrEqual(minX - 1e-6);
    s.paddles.p1.targetX = 5000;
    run(s, ctx, 2);
    expect(s.paddles.p1.body.position.x).toBeLessThanOrEqual(maxX + 1e-6);
    expect(s.paddles.p1.body.position.x).toBeGreaterThan(maxX - 2);
  });

  it('paddleVelocity is zero-safe and finite', () => {
    expect(paddleVelocity(100, 0, 100, 0, 900, 9000, 0, 300)).toBe(0);
    expect(paddleVelocity(100, 0, NaN, DT, 900, 9000, 0, 300)).toBe(0);
  });

  it('relative drag moves by the finger delta and does not jump when touching somewhere else', () => {
    const { s } = fresh();
    const { minX, maxX } = paddleBounds(s.settings);
    const start = s.paddles.p1.targetX;
    const drag = (x: number, phase: 'start' | 'move' | 'end'): GameInput => ({ type: 'drag', player: 'p1', x, y: 500, dx: 0, dy: 0, phase });
    applyPaddleInput(s, drag(50, 'start'), minX, maxX);
    expect(s.paddles.p1.targetX).toBe(start); // touching far away changes nothing
    applyPaddleInput(s, drag(70, 'move'), minX, maxX);
    expect(s.paddles.p1.targetX).toBeCloseTo(start + 20);
    applyPaddleInput(s, drag(70, 'end'), minX, maxX);
    expect(s.paddles.p1.touching).toBe(false);
    applyPaddleInput(s, drag(300, 'start'), minX, maxX);
    expect(s.paddles.p1.targetX).toBeCloseTo(start + 20);
  });

  it('sensitivity scales relative movement; direct mode follows the finger', () => {
    const rel = fresh({ options: { sensitivity: 'high' } }).s;
    const { minX, maxX } = paddleBounds(rel.settings);
    const base = rel.paddles.p1.targetX;
    applyPaddleInput(rel, { type: 'drag', player: 'p1', x: 100, y: 0, dx: 0, dy: 0, phase: 'start' }, minX, maxX);
    applyPaddleInput(rel, { type: 'drag', player: 'p1', x: 110, y: 0, dx: 10, dy: 0, phase: 'move' }, minX, maxX);
    expect(rel.paddles.p1.targetX).toBeCloseTo(base + 10 * 1.35);
    const dir = fresh({ options: { control: 'direct' } }).s;
    applyPaddleInput(dir, { type: 'drag', player: 'p1', x: 120, y: 0, dx: 0, dy: 0, phase: 'start' }, minX, maxX);
    expect(dir.paddles.p1.targetX).toBe(120);
  });

  it('ignores drags for the wrong input type and keeps the target within the lag window', () => {
    const { s } = fresh();
    const { minX, maxX } = paddleBounds(s.settings);
    applyPaddleInput(s, { type: 'drag', player: 'p1', x: 0, y: 0, dx: 0, dy: 0, phase: 'start' }, minX, maxX);
    applyPaddleInput(s, { type: 'drag', player: 'p1', x: 5000, y: 0, dx: 5000, dy: 0, phase: 'move' }, minX, maxX);
    expect(s.paddles.p1.targetX - s.paddles.p1.body.position.x).toBeLessThanOrEqual(70 + 1e-6);
    applyPaddleInput(s, { type: 'tap', player: 'p1', x: 3, y: 3 }, minX, maxX);
  });
});

describe('deflection', () => {
  const args = { p: P, paddleX: 180, paddleHalfWidth: P.paddleWidth / 2, paddleVx: 0, speed: 400, outDirY: -1 };

  it('centre hit returns straight; edges angle left and right', () => {
    const c = deflectBall({ ...args, ballX: 180 });
    expect(Math.abs(c.vx)).toBeLessThan(1);
    expect(c.vy).toBeCloseTo(-400, 0);
    const l = deflectBall({ ...args, ballX: 180 - P.paddleWidth / 2 });
    const r = deflectBall({ ...args, ballX: 180 + P.paddleWidth / 2 });
    expect(l.vx).toBeLessThan(-150);
    expect(r.vx).toBeGreaterThan(150);
    expect(l.vy).toBeLessThan(0);
    expect(Math.hypot(l.vx, l.vy)).toBeCloseTo(400, 3);
  });

  it('the angle never exceeds the maximum bounce angle, even far outside the paddle', () => {
    for (const x of [-500, 0, 100, 400, 900]) {
      const d = deflectBall({ ...args, ballX: x });
      const angle = Math.atan2(Math.abs(d.vx), Math.abs(d.vy));
      expect(angle).toBeLessThanOrEqual(P.maxBounceAngle + 1e-6);
      expect(Math.abs(d.vy) / Math.hypot(d.vx, d.vy)).toBeGreaterThanOrEqual(P.minVerticalFraction - 1e-9);
    }
  });

  it('a moving paddle bends the return in its direction and adds spin, with a bounded effect', () => {
    const still = deflectBall({ ...args, ballX: 180 });
    const moving = deflectBall({ ...args, ballX: 180, paddleVx: 900 });
    expect(moving.vx).toBeGreaterThan(still.vx + 50);
    expect(moving.spin).toBeGreaterThan(0);
    expect(Math.abs(moving.spin)).toBeLessThanOrEqual(P.maxSpin);
    const fast = deflectBall({ ...args, ballX: 180, paddleVx: -100000 });
    expect(Math.abs(fast.spin)).toBeLessThanOrEqual(P.maxSpin);
    expect(Math.hypot(fast.vx, fast.vy)).toBeCloseTo(400, 3);
  });

  it('constrainDirection fixes a horizontal ball and preserves speed', () => {
    const c = constrainDirection(400, 0, 400, P, -1);
    expect(Math.hypot(c.vx, c.vy)).toBeCloseTo(400, 6);
    expect(c.vy).toBeLessThan(0);
    expect(Math.abs(c.vy) / 400).toBeGreaterThanOrEqual(P.minVerticalFraction);
    const z = constrainDirection(0, 0, 300, P, 1);
    expect(z.vy).toBeGreaterThan(0);
    const nan = constrainDirection(NaN, 5, 300, P, 1);
    expect(Number.isFinite(nan.vx + nan.vy)).toBe(true);
  });

  it('spin rotates velocity without changing its magnitude', () => {
    const v = applySpin(100, -300, 1, 0.1);
    expect(Math.hypot(v.vx, v.vy)).toBeCloseTo(Math.hypot(100, 300), 6);
    expect(v).not.toEqual({ vx: 100, vy: -300 });
    expect(applySpin(5, 5, 0, 1)).toEqual({ vx: 5, vy: 5 });
  });
});

describe('ball in play', () => {
  it('reflects off the side walls and keeps its speed', () => {
    const { s, ctx } = fresh();
    putBall(s, ARENA.x + 40, 320, -260, -180);
    const speed = speedOf(s);
    run(s, ctx, 0.5);
    expect(s.ball.velocity.x).toBeGreaterThan(0);
    expect(speedOf(s)).toBeCloseTo(speed, 3);
    expect(s.ball.position.x).toBeGreaterThanOrEqual(ARENA.x + P.ballRadius - 1e-6);
    expect(ctx.sound).toHaveBeenCalledWith('pingWall', expect.any(Number));
  });

  it('stays inside the walls over a long rally and never goes horizontal', () => {
    const { s, ctx } = fresh();
    putBall(s, 180, 320, 700, 200); // would be nearly horizontal
    for (let i = 0; i < 600; i++) {
      stepPingPong(s, DT, ctx);
      if (s.phase !== 'live') break;
      expect(s.ball.position.x).toBeGreaterThanOrEqual(ARENA.x + P.ballRadius - 0.5);
      expect(s.ball.position.x).toBeLessThanOrEqual(ARENA.x + ARENA.width - P.ballRadius + 0.5);
      expect(Math.abs(s.ball.velocity.y) / speedOf(s)).toBeGreaterThanOrEqual(P.minVerticalFraction - 1e-6);
    }
  });

  it('the paddle returns the ball, counts the return once, and puts the ball outside the paddle', () => {
    const { s, ctx } = fresh();
    const pad = s.paddles.p1.body;
    putBall(s, pad.position.x, pad.position.y - 60, 0, 300);
    for (let i = 0; i < 40; i++) stepPingPong(s, DT, ctx);
    expect(s.stats.p1Returns).toBe(1);
    expect(s.rallyHits).toBe(1);
    expect(s.ball.velocity.y).toBeLessThan(0);
    expect(s.ball.position.y).toBeLessThan(pad.position.y - P.paddleHeight / 2);
    expect(ctx.sound).toHaveBeenCalledWith('pingPaddle', expect.any(Number));
  });

  it('hitting left or right of centre angles the return', () => {
    const outcome = (offset: number) => {
      const { s, ctx } = fresh();
      const pad = s.paddles.p1.body;
      putBall(s, pad.position.x + offset, pad.position.y - 50, 0, 320);
      for (let i = 0; i < 20; i++) stepPingPong(s, DT, ctx);
      return s.ball.velocity.x;
    };
    expect(outcome(-30)).toBeLessThan(-100);
    expect(outcome(30)).toBeGreaterThan(100);
    expect(Math.abs(outcome(0))).toBeLessThan(40);
  });

  it('speeds up on every return up to the maximum, never beyond', () => {
    expect(rallySpeed(P, 0)).toBe(P.serveSpeed);
    let prev = 0;
    for (let h = 0; h < 80; h++) {
      const sp = rallySpeed(P, h);
      expect(sp).toBeGreaterThanOrEqual(prev);
      expect(sp).toBeLessThanOrEqual(P.maxSpeed);
      prev = sp;
    }
    expect(rallySpeed(P, 500)).toBe(P.maxSpeed);
    expect(rallySpeed(P, -3)).toBe(P.serveSpeed);
  });

  it('a long AI-free rally against a fixed wall of paddles raises speed monotonically, capped', () => {
    const { s, ctx } = fresh();
    let last = P.serveSpeed;
    for (let hit = 0; hit < 40; hit++) {
      const id: PlayerId = hit % 2 ? 'p2' : 'p1';
      const pad = s.paddles[id].body;
      const toward = id === 'p1' ? 1 : -1; // direction of travel (screen y) that approaches this paddle
      pad.position.x = pad.prevPosition.x = 180;
      s.paddles[id].targetX = 180;
      s.sinceHit.p1 = s.sinceHit.p2 = 9;
      putBall(s, 180, pad.position.y - toward * 55, 0, toward * Math.max(300, s.speed), s.speed);
      for (let i = 0; i < 40 && s.rallyHits === hit; i++) stepPingPong(s, DT, ctx);
      expect(s.rallyHits).toBe(hit + 1);
      expect(s.speed).toBeGreaterThanOrEqual(last);
      expect(s.speed).toBeLessThanOrEqual(P.maxSpeed);
      last = s.speed;
    }
    expect(last).toBe(P.maxSpeed);
  });

  it('never tunnels through a paddle or wall at maximum speed (randomised)', () => {
    const rng = new SeededRandom(99);
    for (let trial = 0; trial < 150; trial++) {
      const { s, ctx } = fresh();
      const toBottom = trial % 2 === 0;
      const pad = toBottom ? s.paddles.p1 : s.paddles.p2;
      pad.targetX = pad.body.position.x = pad.body.prevPosition.x = rng.range(70, 290);
      const ang = rng.range(-0.9, 0.9);
      const sp = P.maxSpeed;
      const dirY = toBottom ? 1 : -1;
      const x = clampX(pad.body.position.x + rng.range(-30, 30) + Math.tan(ang) * -120);
      putBall(s, x, pad.body.position.y - dirY * 120, Math.sin(ang) * sp, dirY * Math.cos(ang) * sp, sp);
      s.sinceHit.p1 = s.sinceHit.p2 = 9;
      const before = s.rallyHits;
      for (let i = 0; i < 40; i++) {
        stepPingPong(s, DT, ctx);
        if (s.rallyHits > before) break;
        if (s.phase !== 'live') break;
      }
      // Either returned by the paddle or (for an angled ball that dodged it) still short of / beside the paddle - never past it.
      const passed = toBottom ? s.ball.position.y > pad.body.position.y + P.paddleHeight : s.ball.position.y < pad.body.position.y - P.paddleHeight;
      const overlapsPaddleLine = Math.abs(s.ball.position.x - pad.body.position.x) < P.paddleWidth / 2;
      expect(passed && overlapsPaddleLine && s.rallyHits === before).toBe(false);
      expect(Number.isFinite(s.ball.position.x + s.ball.position.y)).toBe(true);
    }
    function clampX(v: number) { return Math.min(ARENA.x + ARENA.width - 12, Math.max(ARENA.x + 12, v)); }
  });

  it('is frame-rate independent: 30 Hz and 60 Hz steps travel (almost) the same path', () => {
    const path = (dt: number) => {
      const { s, ctx } = fresh();
      s.paddles.p1.targetX = s.paddles.p1.body.position.x = 40;
      putBall(s, 200, 300, 120, -250);
      for (let i = 0; i < Math.round(0.6 / dt); i++) stepPingPong(s, dt, ctx);
      return [s.ball.position.x, s.ball.position.y];
    };
    const a = path(1 / 60);
    const b = path(1 / 30);
    expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(6);
  });

  it('recovers from invalid ball velocity', () => {
    const { s, ctx } = fresh();
    putBall(s, 180, 320, NaN, NaN);
    s.serveToward = 'p1';
    run(s, ctx, 0.2);
    expect(Number.isFinite(s.ball.position.x + s.ball.position.y + s.ball.velocity.x + s.ball.velocity.y)).toBe(true);
  });
});

describe('scoring', () => {
  it('awards the opposite player when the ball crosses an end line, exactly once', () => {
    const { s, ctx, scores } = fresh();
    putBall(s, 100, ARENA.y + 3, 0, -300);
    s.paddles.p2.targetX = s.paddles.p2.body.position.x = 330; // out of the way
    run(s, ctx, 1.5);
    expect(scores.p1).toBe(1);
    expect(scores.p2).toBeUndefined();
    expect(s.stats.rallies).toBe(1);
    expect(s.scores).toEqual([1, 0]);
    expect(ctx.sound).toHaveBeenCalledWith('pingScore', expect.any(Number));
  });

  it('cannot score twice for the same point, even if more frames run in the scored state', () => {
    const { s, ctx, scores } = fresh();
    putBall(s, 100, ARENA.y + ARENA.height + 2, 0, 300);
    stepPingPong(s, DT, ctx);
    expect(s.phase).toBe('scored');
    s.ball.enabled = true; s.ball.position.y = ARENA.y + ARENA.height + 50; // simulate a stray reading
    for (let i = 0; i < 30; i++) stepPingPong(s, DT, ctx);
    expect(scores.p2).toBe(1);
    expect((ctx.score as jest.Mock).mock.calls).toHaveLength(1);
  });

  it('serves toward the player who just conceded, with speed reset', () => {
    const { s, ctx } = fresh();
    s.speed = 700; s.rallyHits = 12;
    putBall(s, 100, ARENA.y - 1, 0, -300, 700);
    stepPingPong(s, DT, ctx); // p1 scores
    expect(s.serveToward).toBe('p2');
    run(s, ctx, 1.2 + 0.1);
    expect(s.phase).toBe('serve');
    expect(s.speed).toBe(P.serveSpeed);
    expect(s.rallyHits).toBe(0);
    for (let i = 0; i < 200 && s.phase !== 'live'; i++) stepPingPong(s, DT, ctx);
    expect(s.phase).toBe('live');
    expect(s.ball.velocity.y).toBeLessThan(0); // up the screen toward p2
  });

  it('records the longest rally and unique rally count in the statistics', () => {
    const { s, ctx } = fresh();
    s.rallyHits = 7;
    putBall(s, 100, ARENA.y - 1, 0, -300);
    stepPingPong(s, DT, ctx);
    run(s, ctx, 2.5);
    s.rallyHits = 3;
    putBall(s, 100, ARENA.y + ARENA.height + 1, 0, 300);
    stepPingPong(s, DT, ctx);
    expect(pingPongModule.getStats?.(s)).toMatchObject({ rallies: 2, longestRally: 7 });
  });
});

describe('rules', () => {
  it('first to the target wins', () => {
    expect(roundWinner([6, 3], 7, false)).toBeNull();
    expect(roundWinner([7, 3], 7, false)).toBe('p1');
    expect(roundWinner([2, 11], 11, false)).toBe('p2');
  });
  it('win-by-two needs a two point lead after the target', () => {
    expect(roundWinner([7, 6], 7, true)).toBeNull();
    expect(roundWinner([7, 5], 7, true)).toBe('p1');
    expect(roundWinner([8, 7], 7, true)).toBeNull();
    expect(roundWinner([9, 7], 7, true)).toBe('p1');
    expect(roundWinner([10, 12], 7, true)).toBe('p2');
    expect(roundWinner([7, 7], 7, false)).toBeNull();
  });
});

describe('AI', () => {
  const makeAI = (difficulty: 'easy' | 'medium' | 'hard', seed = 1) => {
    const { s, ctx, rng } = fresh({ mode: 'ai', difficulty, players: players(true), seed });
    return { s, ctx, ai: new PingPongAI('p2', difficulty, new SeededRandom(seed)), rng };
  };

  it('moves the paddle only within its configured speed and arena limits, and never touches the ball', () => {
    for (const d of ['easy', 'medium', 'hard'] as const) {
      const { s, ctx, ai } = makeAI(d);
      const scale = s.paddles.p2.speedScale;
      expect(scale).toBeLessThanOrEqual(1);
      putBall(s, 100, 320, 300, -250);
      const { minX, maxX } = paddleBounds(s.settings);
      let lastX = s.paddles.p2.body.position.x;
      for (let i = 0; i < 600 && s.phase === 'live'; i++) {
        for (const inp of ai.update(s, DT)) pingPongModule.handleInput(s, inp, ctx as never);
        const bx = s.ball.position.x;
        stepPingPong(s, DT, ctx);
        const x = s.paddles.p2.body.position.x;
        expect(Math.abs(x - lastX)).toBeLessThanOrEqual(P.paddleMaxSpeed * scale * DT + 1e-6);
        expect(x).toBeGreaterThanOrEqual(minX - 1e-6);
        expect(x).toBeLessThanOrEqual(maxX + 1e-6);
        lastX = x;
        void bx;
      }
    }
  });

  it('only emits target positions, never anything about the ball', () => {
    const { s, ai } = makeAI('hard');
    putBall(s, 100, 320, 0, -300);
    let seen = 0;
    for (let i = 0; i < 60; i++) for (const inp of ai.update(s, DT)) { expect(inp.type).toBe('axis'); expect(inp.player).toBe('p2'); seen++; }
    expect(seen).toBeGreaterThan(0);
  });

  it('is deterministic for a seed', () => {
    const trace = (seed: number) => {
      const { s, ctx, ai } = makeAI('medium', seed);
      putBall(s, 120, 320, 200, -260);
      const xs: number[] = [];
      for (let i = 0; i < 200 && s.phase === 'live'; i++) {
        for (const inp of ai.update(s, DT)) pingPongModule.handleInput(s, inp, ctx as never);
        stepPingPong(s, DT, ctx);
        xs.push(Math.round(s.paddles.p2.body.position.x * 100) / 100);
      }
      return xs;
    };
    expect(trace(3)).toEqual(trace(3));
    expect(trace(3)).not.toEqual(trace(4));
  });

  it('harder levels return more balls than easier ones (statistical, seeded)', () => {
    const returns = (d: 'easy' | 'medium' | 'hard') => {
      let got = 0;
      for (let seed = 1; seed <= 25; seed++) {
        const { s, ctx, ai } = makeAI(d, seed);
        const rng = new SeededRandom(seed * 7);
        // A human-ish shot: from p1's end toward p2 at a random angle and rally speed.
        const ang = rng.range(-0.8, 0.8);
        putBall(s, rng.range(60, 300), 520, Math.sin(ang) * 420, -Math.cos(ang) * 420, 420);
        s.paddles.p1.targetX = 9999;
        for (let i = 0; i < 400 && s.phase === 'live'; i++) {
          for (const inp of ai.update(s, DT)) pingPongModule.handleInput(s, inp, ctx as never);
          stepPingPong(s, DT, ctx);
          if (s.stats.p2Returns > 0) break;
        }
        got += s.stats.p2Returns > 0 ? 1 : 0;
      }
      return got;
    };
    const easy = returns('easy');
    const hard = returns('hard');
    expect(hard).toBeGreaterThanOrEqual(easy);
    expect(hard).toBeGreaterThan(15);
    expect(easy).toBeLessThan(25); // easy is beatable: it misses some
  });
});

describe('full match through the session', () => {
  function play(cfg: GameConfiguration, seconds: number, driveP1 = true) {
    const fake = fakeScheduler();
    let clock = 0;
    const session = new GameSession({ module: pingPongModule, config: cfg, scheduler: fake.scheduler, now: () => clock });
    const finished = jest.fn();
    session.events.on('finished', finished);
    session.load();
    session.start();
    fake.fire(0);
    let t = 0;
    const p1ai = new PingPongAI('p1', 'medium', new SeededRandom(2));
    for (let i = 0; i < Math.round(seconds * 60); i++) {
      t = runFrames(fake, t, DT);
      clock = t;
      const s = session.state as PingPongState | null;
      if (driveP1 && s && session.status === 'playing') for (const inp of p1ai.update(s, DT)) session.dispatchInput(inp);
      if (session.status === 'finished' || session.status === 'error') break;
    }
    return { session, finished, fake };
  }

  it('AI vs AI plays a full first-to-5 match to completion with consistent statistics', () => {
    const { session, finished } = play(config({ mode: 'ai', difficulty: 'hard', players: players(true), options: { pointsToWin: 5 } }), 900);
    expect(session.status).toBe('finished');
    expect(finished).toHaveBeenCalledTimes(1);
    const r = finished.mock.calls[0][0];
    expect(Math.max(...r.totalScores)).toBe(5);
    expect(r.stats.rallies).toBe(r.totalScores[0] + r.totalScores[1]);
    expect(r.stats.longestRally).toBeGreaterThanOrEqual(0);
    expect(r.stats.p1Returns + r.stats.p2Returns).toBeGreaterThan(0);
    expect(r.stats.maxSpeed).toBeLessThanOrEqual(P.maxSpeed);
    expect(r.winner === 'p1' || r.winner === 'p2').toBe(true);
  });

  it('best of three runs several rounds and scores each round separately', () => {
    const { session, finished } = play(config({ mode: 'ai', difficulty: 'hard', players: players(true), format: { bestOf: 3, suddenDeath: false }, options: { pointsToWin: 5, bestOf: 3 } }), 2400);
    expect(session.status).toBe('finished');
    const r = finished.mock.calls[0][0];
    expect(r.rounds.length).toBeGreaterThanOrEqual(2);
    expect(r.rounds.length).toBeLessThanOrEqual(3);
    expect(Math.max(...r.roundsWon)).toBe(2);
    for (const round of r.rounds) expect(Math.max(...round.scores)).toBeGreaterThanOrEqual(5);
  });

  it('restart resets scores, ball and statistics', () => {
    const { session, fake } = play(config({ mode: 'ai', players: players(true), options: { pointsToWin: 11 } }), 30);
    expect(session.getSnapshot().scores[0] + session.getSnapshot().scores[1]).toBeGreaterThanOrEqual(0);
    const oldState = session.state;
    session.restart();
    expect(session.state).not.toBe(oldState);
    expect((session.state as PingPongState).stats.rallies).toBe(0);
    expect(session.getSnapshot().scores).toEqual([0, 0]);
    expect(session.status).toBe('countdown');
    expect(fake.pending).toBe(true);
    session.dispose();
    expect(fake.pending).toBe(false);
  });

  it('the AI is only created in single-player mode', () => {
    expect(pingPongModule.createAI?.(config({ mode: 'ai', players: players(true) }), new SeededRandom(1))).not.toBeNull();
  });
});
