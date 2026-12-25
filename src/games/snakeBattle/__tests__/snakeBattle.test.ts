import { SeededRandom } from '../../shared/ai/SeededRandom';
import { SpatialHash } from '../../shared/spatial/SpatialHash';
import type { EngineContext, GameConfiguration, GamePlayer, PlayerId } from '../../shared/core/GameTypes';
import { FIELD, FIELD_CX, FIELD_CY, SNAKE_ARENAS } from '../SnakeBattleArenas';
import { SnakeBattleAI } from '../SnakeBattleAI';
import { probeHit, rebuildBodyHash } from '../SnakeBattleCollision';
import { FOOD_TABLE, POWER_KINDS, resolveSnakeSettings, SNAKE, validateSnakeOptions } from '../SnakeBattleConfig';
import { createSnakeState, resetSnakeRound, snakeBattleModule, stepSnakeBattle } from '../SnakeBattleEngine';
import { spawnFood, updateFood } from '../SnakeBattleFood';
import { applySnakeInput } from '../SnakeBattleInput';
import { segmentsOf, wrapAngle } from '../SnakeBattleMovement';
import { applyPower, slowFactorFor, updatePowerSpawns } from '../SnakeBattlePowerUps';
import { SNAKE_SKINS } from '../SnakeBattleSkins';
import { snakeStatsToRecord } from '../SnakeBattleStatistics';
import type { SnakeState } from '../SnakeBattleTypes';

const DT = 1 / 60;
const players = (ai = false): [GamePlayer, GamePlayer] => [
  { id: 'p1', name: 'A', avatar: 'fox', colorId: 'coral', color: '#f00', isAI: false },
  { id: 'p2', name: ai ? 'CPU' : 'B', avatar: 'owl', colorId: 'blue', color: '#00f', isAI: ai },
];
const config = (over: Partial<GameConfiguration> = {}): GameConfiguration => ({
  gameId: 'snakeBattle', mode: 'local', difficulty: 'medium', options: {}, players: players(), format: { bestOf: 1, suddenDeath: false }, seed: 9, countdownSec: 1, roundOverSec: 0.3, timeLimitSec: 90, ...over,
});

function fresh(over: Partial<GameConfiguration> = {}) {
  const cfg = config(over);
  const rng = new SeededRandom(cfg.seed);
  const s = createSnakeState(cfg);
  const ends: Array<{ winner: string; reason?: string }> = [];
  const scores: Array<[string, number]> = [];
  const ctx = {
    config: cfg, round: 1, rng, sound: jest.fn(), haptic: jest.fn(), loop: jest.fn(), emit: jest.fn(), feedback: jest.fn(),
    score: jest.fn((p: string, pts: number) => { scores.push([p, pts]); return true; }),
    endRound: jest.fn((o: { winner: string; reason?: string }) => { ends.push(o); return true; }),
  } as unknown as EngineContext<never>;
  return { s, ctx, ends, scores, cfg, rng };
}
const run = (s: SnakeState, ctx: EngineContext<never>, sec: number, each?: () => void) => { for (let i = 0; i < Math.round(sec / DT); i++) { stepSnakeBattle(s, DT, ctx); each?.(); } };
const clearItems = (s: SnakeState) => { s.food.length = 0; s.powers.length = 0; s.foodTimer = 1e9; s.powerTimer = 1e9; };
const put = (s: SnakeState, id: PlayerId, x: number, y: number, dir: number) => {
  const u = s.units[id];
  u.x = x; u.y = y; u.dir = dir; u.target = dir;
  u.trail.reset(x, y, Math.cos(dir), Math.sin(dir), u.length + 6);
};
const stick = (s: SnakeState, id: PlayerId, angle: number | null) => applySnakeInput(s, { type: 'axis', player: id, x: angle === null ? 0 : Math.cos(angle), y: angle === null ? 0 : Math.sin(angle) }, false);
const bodyOf = (s: SnakeState, id: PlayerId, k: number) => { const o = { x: 0, y: 0 }; s.units[id].trail.sample(k * SNAKE.segGap, o); return o; };

describe('configuration, skins and arenas', () => {
  it('has eight distinct cosmetic skins, five arenas and the specified fruit table', () => {
    expect(SNAKE_SKINS.map(k => k.id)).toEqual(['crimson', 'ocean', 'neon', 'golden', 'emerald', 'frost', 'shadow', 'rainbow']);
    expect(new Set(SNAKE_SKINS.map(k => k.head)).size).toBe(8);
    expect(new Set(SNAKE_SKINS.map(k => k.pattern)).size).toBe(8);
    expect(SNAKE_ARENAS.map(a => a.id)).toEqual(['garden', 'neon', 'desert', 'frozen', 'space']);
    expect(FOOD_TABLE.normal).toMatchObject({ growth: 1, score: 10 });
    expect(FOOD_TABLE.golden).toMatchObject({ growth: 3, score: 30 });
    expect(FOOD_TABLE.energy).toMatchObject({ growth: 1, score: 15 });
    expect(FOOD_TABLE.energy.energy).toBeGreaterThan(0);
    expect(FOOD_TABLE.crystal).toMatchObject({ growth: 5, score: 50 });
    expect(POWER_KINDS).toHaveLength(5);
  });
  it('skins change looks only: the state a skin produces has identical gameplay numbers', () => {
    const a = createSnakeState(config({ options: { p1Character: 'crimson' } }));
    const b = createSnakeState(config({ options: { p1Character: 'rainbow' } }));
    expect(a.units.p1.length).toBe(b.units.p1.length);
    expect(a.units.p1.energy.max).toBe(b.units.p1.energy.max);
    expect(a.units.p1.speed).toBe(b.units.p1.speed);
  });
  it('defaults and validation', () => {
    const d = resolveSnakeSettings(config());
    expect(d).toMatchObject({ mode: 'classic', startSegs: 5, powerUps: false, slippery: false });
    expect(resolveSnakeSettings(config({ options: { mode: 'power' } })).powerUps).toBe(true);
    expect(resolveSnakeSettings(config({ options: { mode: 'power', powerUps: 'off' } })).powerUps).toBe(false);
    expect(resolveSnakeSettings(config({ options: { mode: 'classic', powerUps: 'on' } })).powerUps).toBe(true);
    expect(validateSnakeOptions({ mode: 'score', p1Character: 'neon', arena: 'space', startLength: 8 })).toBeNull();
    expect(validateSnakeOptions({ mode: 'x' })).toMatch(/mode/);
    expect(validateSnakeOptions({ p2Character: 'x' })).toMatch(/skin/);
    expect(validateSnakeOptions({ arena: 'x' })).toMatch(/arena/);
    expect(validateSnakeOptions({ startLength: 2 })).toMatch(/length/);
    expect(snakeBattleModule.validateConfig(config({ options: { arena: 'x' } }))).toBeTruthy();
  });
  it('every arena is point-symmetric and leaves both start lanes clear', () => {
    for (const a of SNAKE_ARENAS) {
      for (const o of a.obstacles) expect(a.obstacles.some(q => Math.abs(q.x - (2 * FIELD_CX - o.x)) < 1e-6 && Math.abs(q.y - (2 * FIELD_CY - o.y)) < 1e-6 && q.r === o.r)).toBe(true);
      for (const o of a.obstacles) { expect(o.x - o.r).toBeGreaterThan(FIELD.left); expect(o.x + o.r).toBeLessThan(FIELD.right); expect(o.y - o.r).toBeGreaterThan(FIELD.top); expect(o.y + o.r).toBeLessThan(FIELD.bottom); }
      const { s, ctx } = fresh({ options: { arena: a.id, startLength: 12 } });
      clearItems(s);
      run(s, ctx, 1.6);
      expect(s.units.p1.alive).toBe(true);
      expect(s.units.p2.alive).toBe(true);
    }
  });
});

describe('movement', () => {
  it('moves continuously at a frame-rate-independent speed and keeps going when the stick is released', () => {
    const a = fresh(); const b = fresh();
    clearItems(a.s); clearItems(b.s);
    stick(a.s, 'p1', null);
    const y0 = a.s.units.p1.y;
    run(a.s, a.ctx, 0.5);
    expect(y0 - a.s.units.p1.y).toBeCloseTo(SNAKE.baseSpeed * 0.5, 0);
    for (let i = 0; i < 15; i++) stepSnakeBattle(b.s, 1 / 30, b.ctx);
    expect(b.s.units.p1.y).toBeCloseTo(a.s.units.p1.y, 0);
    expect(a.s.units.p1.dir).toBeCloseTo(-Math.PI / 2, 6);
  });
  it('limits the turn rate, so a reverse takes time and never happens in one step', () => {
    const { s, ctx } = fresh(); clearItems(s);
    stick(s, 'p1', Math.PI / 2); // straight back
    stepSpinnerStep(s, ctx);
    expect(Math.abs(wrapAngle(s.units.p1.dir - -Math.PI / 2))).toBeLessThanOrEqual(SNAKE.turnRate * DT + 1e-9);
    run(s, ctx, 0.3);
    expect(Math.abs(wrapAngle(s.units.p1.dir - -Math.PI / 2))).toBeGreaterThan(0.5);
    expect(Math.abs(wrapAngle(s.units.p1.dir - -Math.PI / 2))).toBeLessThan(Math.PI);
  });
  it('keeps body segments evenly spaced and connected through turns', () => {
    const { s, ctx } = fresh({ options: { startLength: 12 } }); clearItems(s);
    let a = 0;
    run(s, ctx, 2, () => { a += 0.05; stick(s, 'p1', -Math.PI / 2 + Math.sin(a) * 1.2); stick(s, 'p2', Math.PI / 2 - Math.sin(a) * 1.2); });
    const u = s.units.p1;
    const n = segmentsOf(u.length);
    expect(n).toBe(12);
    let prev = { x: u.x, y: u.y };
    for (let k = 1; k <= n; k++) {
      const p = bodyOf(s, 'p1', k);
      const gap = Math.hypot(p.x - prev.x, p.y - prev.y);
      expect(gap).toBeGreaterThan(SNAKE.segGap * 0.7);
      expect(gap).toBeLessThanOrEqual(SNAKE.segGap + 1e-3);
      prev = p;
    }
  });
  it('turning is slower on slippery ice, only on the Frozen arena', () => {
    const turn = (arena: string, slippery: string) => {
      const { s, ctx } = fresh({ options: { arena, slippery } }); clearItems(s);
      stick(s, 'p1', 0);
      run(s, ctx, 0.2);
      return Math.abs(wrapAngle(s.units.p1.dir + Math.PI / 2));
    };
    expect(turn('frozen', 'on')).toBeLessThan(turn('frozen', 'off'));
    expect(turn('garden', 'on')).toBeCloseTo(turn('garden', 'off'), 6);
  });
  it('boost raises speed within the global limit, drains energy and regenerates it afterwards', () => {
    const { s, ctx } = fresh(); clearItems(s);
    const u = s.units.p1;
    applySnakeInput(s, { type: 'button', player: 'p1', id: 'boost', pressed: true }, false);
    stick(s, 'p1', 0);
    run(s, ctx, 0.5);
    expect(u.boosting).toBe(true);
    expect(u.speed).toBeGreaterThan(SNAKE.baseSpeed * 1.4);
    expect(u.speed).toBeLessThanOrEqual(SNAKE.maxSpeed);
    expect(u.energy.value).toBeLessThan(100);
    // Stacked with the speed power-up it still never passes the cap.
    u.effects.speed = 5;
    run(s, ctx, 0.5);
    expect(u.speed).toBeLessThanOrEqual(SNAKE.maxSpeed);
    // Energy runs out and boosting stops; releasing then recovers it.
    u.energy.drain(100); stick(s, 'p1', Math.PI);
    run(s, ctx, 0.1);
    expect(u.boosting).toBe(false);
    applySnakeInput(s, { type: 'button', player: 'p1', id: 'boost', pressed: false }, false);
    const before = u.energy.value;
    run(s, ctx, 0.2); put(s, 'p1', FIELD_CX, FIELD_CY, 0);
    run(s, ctx, 1.5);
    expect(u.energy.value).toBeGreaterThan(before);
    expect(s.stats.boostSeconds[0]).toBeGreaterThan(0.4);
  });
  it('never produces invalid numbers, even from garbage input', () => {
    const { s, ctx } = fresh(); clearItems(s);
    applySnakeInput(s, { type: 'axis', player: 'p1', x: NaN, y: Infinity }, false);
    applySnakeInput(s, { type: 'axis', player: 'p2', x: 1e9, y: -1e9 }, true);
    run(s, ctx, 1);
    for (const id of ['p1', 'p2'] as const) { const u = s.units[id]; expect(Number.isFinite(u.x) && Number.isFinite(u.y) && Number.isFinite(u.dir) && Number.isFinite(u.speed)).toBe(true); }
  });
  it('flips player 2\'s stick only in local play', () => {
    const { s } = fresh();
    applySnakeInput(s, { type: 'axis', player: 'p2', x: 1, y: 0 }, true);
    expect(s.units.p2.inX).toBeLessThan(0);
    applySnakeInput(s, { type: 'axis', player: 'p2', x: 1, y: 0 }, false);
    expect(s.units.p2.inX).toBeGreaterThan(0);
  });
});

describe('growth, food and scoring', () => {
  it('collecting each fruit grows the snake and scores exactly as specified, once', () => {
    for (const kind of ['normal', 'golden', 'energy', 'crystal'] as const) {
      const { s, ctx, scores, rng } = fresh(); clearItems(s);
      const u = s.units.p1;
      u.energy.drain(60);
      const before = u.energy.value;
      const f = spawnFood(s, rng, kind)!;
      f.x = u.x; f.y = u.y - 12; f.born = 1;
      run(s, ctx, 0.5);
      expect(f.active).toBe(false);
      expect(scores.filter(x => x[0] === 'p1')).toEqual([['p1', FOOD_TABLE[kind].score]]);
      run(s, ctx, 1.5);
      expect(segmentsOf(u.targetLength)).toBe(5 + FOOD_TABLE[kind].growth);
      expect(segmentsOf(u.length)).toBe(segmentsOf(u.targetLength));
      if (kind === 'energy') expect(u.energy.value).toBeGreaterThan(before + 20);
      expect(s.stats.food[0]).toBe(1);
    }
  });
  it('double score doubles points, and growth is smooth rather than a jump', () => {
    const { s, ctx, scores, rng } = fresh(); clearItems(s);
    const u = s.units.p1; u.effects.double = 5;
    const f = spawnFood(s, rng, 'golden')!; f.x = u.x; f.y = u.y - 10; f.born = 1;
    stepSnakeBattle(s, DT, ctx); stepSnakeBattle(s, DT, ctx); stepSnakeBattle(s, DT, ctx); stepSnakeBattle(s, DT, ctx);
    expect(scores).toEqual([['p1', 60]]);
    expect(u.length).toBeLessThan(u.targetLength);
  });
  it('spawns food only on free, valid ground, never overlapping and never beyond the cap', () => {
    for (const a of SNAKE_ARENAS) {
      const { s, ctx } = fresh({ options: { arena: a.id } });
      for (let i = 0; i < 4000; i++) { stepSnakeBattle(s, DT, ctx); if (i % 600 === 0) { s.units.p1.alive = true; s.units.p2.alive = true; } }
      const live = s.food.filter(f => f.active);
      expect(live.length).toBeLessThanOrEqual(SNAKE.food.max);
      for (const f of live) {
        expect(f.x).toBeGreaterThan(FIELD.left); expect(f.x).toBeLessThan(FIELD.right); expect(f.y).toBeGreaterThan(FIELD.top); expect(f.y).toBeLessThan(FIELD.bottom);
        for (const o of a.obstacles) expect(Math.hypot(f.x - o.x, f.y - o.y)).toBeGreaterThan(o.r);
        for (const g of live) if (g !== f) expect(Math.hypot(f.x - g.x, f.y - g.y)).toBeGreaterThan(10);
      }
    }
  });
  it('terminates with a safe fallback when the arena has no free space', () => {
    const { s, rng } = fresh();
    for (const id of ['p1', 'p2'] as const) s.units[id].length = SNAKE.maxLen * SNAKE.segGap;
    s.hash = new SpatialHash(FIELD.left, FIELD.top, 324, 320, 16, 7000);
    // Fill the hash with a dense wall of segments.
    for (let y = FIELD.top; y <= FIELD.bottom; y += 4) for (let x = FIELD.left; x <= FIELD.right; x += 4) s.hash.insert(x, y, 3);
    expect(spawnFood(s, rng)).toBeNull();
  });
  it('timed fruit expires and the spawn animation completes', () => {
    const { s, ctx, rng } = fresh(); clearItems(s);
    const f = spawnFood(s, rng, 'crystal')!;
    f.x = FIELD.left + 20; f.y = FIELD.top + 20;
    run(s, ctx, 0.5);
    expect(f.born).toBe(1);
    updateFood(s, SNAKE.food.lifetime.crystal, rng);
    expect(f.active).toBe(false);
  });
  it('caps the body length', () => {
    const { s, ctx } = fresh(); clearItems(s);
    s.units.p1.targetLength = 1e6;
    run(s, ctx, 0.2);
    expect(s.units.p1.targetLength).toBeLessThanOrEqual(SNAKE.maxLen * SNAKE.segGap);
  });
});

describe('collisions', () => {
  it('a wall eliminates the snake, exactly once', () => {
    const { s, ctx, ends } = fresh(); clearItems(s);
    put(s, 'p1', FIELD.left + 8, FIELD_CY, Math.PI);
    stick(s, 'p1', Math.PI);
    run(s, ctx, 0.5);
    expect(s.units.p1.alive).toBe(false);
    expect(s.units.p1.cause).toBe('wall');
    run(s, ctx, 2);
    expect(ends).toEqual([{ winner: 'p2', reason: 'wall' }]);
    expect(s.stats.eliminations[0]).toBe(0); // only counted in Score Challenge
  });
  it('an obstacle eliminates the snake', () => {
    const { s, ctx } = fresh({ options: { arena: 'desert' } }); clearItems(s);
    const o = s.settings.arena.obstacles[0];
    put(s, 'p1', o.x, o.y + o.r + 22, -Math.PI / 2);
    run(s, ctx, 0.7);
    expect(s.units.p1.alive).toBe(false);
    expect(s.units.p1.cause).toBe('obstacle');
  });
  it('hitting the opponent\'s body eliminates only the one who hit it', () => {
    const { s, ctx } = fresh({ options: { startLength: 12 } }); clearItems(s);
    put(s, 'p2', FIELD_CX, FIELD_CY + 30, Math.PI); // lies horizontally, tail to the right
    put(s, 'p1', FIELD_CX - 20, FIELD_CY + 90, -Math.PI / 2);
    stick(s, 'p2', Math.PI);
    run(s, ctx, 0.8);
    expect(s.units.p1.alive).toBe(false);
    expect(s.units.p1.cause).toBe('body');
    expect(s.units.p2.alive).toBe(true);
  });
  it('self collision eliminates, but the neck never does', () => {
    const { s, ctx } = fresh({ options: { startLength: 12, mode: 'score' } }); clearItems(s);
    const u = s.units.p1;
    put(s, 'p2', FIELD.right - 30, FIELD.top + 30, -Math.PI / 2);
    stick(s, 'p1', -Math.PI / 2 + 0.8);
    run(s, ctx, 0.25);
    expect(u.alive).toBe(true); // a sharp turn right after start overlaps the neck without dying
    // Force a loop onto the body.
    u.length = u.targetLength = 30 * SNAKE.segGap;
    put(s, 'p1', FIELD_CX - 30, FIELD_CY + 60, -Math.PI / 2);
    let died: string | null = null;
    run(s, ctx, 6, () => { if (u.alive) stick(s, 'p1', u.dir + 1.5); else died ??= u.cause; }); // hard left, always
    expect(died).toBe('self');
  });
  it('head-on: equal lengths eliminate both and draw; two or more segments longer survives', () => {
    const a = fresh(); clearItems(a.s);
    put(a.s, 'p1', FIELD_CX, FIELD_CY + 8, -Math.PI / 2); put(a.s, 'p2', FIELD_CX, FIELD_CY - 8, Math.PI / 2);
    run(a.s, a.ctx, 1.8);
    expect(a.s.units.p1.alive || a.s.units.p2.alive).toBe(false);
    expect(a.ends).toEqual([{ winner: 'draw', reason: 'simultaneous' }]);
    const b = fresh(); clearItems(b.s);
    b.s.units.p1.length = b.s.units.p1.targetLength = 9 * SNAKE.segGap;
    put(b.s, 'p1', FIELD_CX, FIELD_CY + 8, -Math.PI / 2); put(b.s, 'p2', FIELD_CX, FIELD_CY - 8, Math.PI / 2);
    run(b.s, b.ctx, 1.8);
    expect(b.s.units.p1.alive).toBe(true);
    expect(b.s.units.p2.alive).toBe(false);
    expect(b.ends).toEqual([{ winner: 'p1', reason: 'head' }]);
  });
  it('simultaneous wall deaths are one draw, not two results', () => {
    const { s, ctx, ends } = fresh(); clearItems(s);
    put(s, 'p1', FIELD.left + 7, FIELD_CY, Math.PI); put(s, 'p2', FIELD.right - 7, FIELD_CY, 0);
    run(s, ctx, 3);
    expect(ends).toEqual([{ winner: 'draw', reason: 'simultaneous' }]);
  });
  it('a boosted snake cannot skip through a body (substepping)', () => {
    const { s, ctx } = fresh({ options: { startLength: 12 } }); clearItems(s);
    s.units.p1.effects.speed = 5; applySnakeInput(s, { type: 'button', player: 'p1', id: 'boost', pressed: true }, false);
    put(s, 'p2', FIELD_CX, FIELD_CY, Math.PI);
    stick(s, 'p2', Math.PI);
    put(s, 'p1', FIELD_CX - 40, FIELD_CY + 70, -Math.PI / 2);
    for (let i = 0; i < 90; i++) stepSnakeBattle(s, 1 / 20, ctx); // coarse steps: 8.5 units of travel per step
    expect(s.units.p1.alive).toBe(false);
  });
  it('the spatial hash gives the same answer as checking every segment', () => {
    const { s, ctx } = fresh({ options: { startLength: 12 } }); clearItems(s);
    s.units.p2.targetLength = 120 * SNAKE.segGap;
    s.units.p2.length = 120 * SNAKE.segGap;
    put(s, 'p2', FIELD_CX, FIELD_CY, 0);
    run(s, ctx, 0.05);
    rebuildBodyHash(s);
    const segs: { x: number; y: number }[] = [];
    for (const id of ['p1', 'p2'] as const) for (let k = 1; k <= segmentsOf(s.units[id].length); k++) segs.push({ ...bodyOf(s, id, k) });
    let mism = 0;
    const rng = new SeededRandom(1);
    for (let i = 0; i < 400; i++) {
      const x = rng.range(FIELD.left + 8, FIELD.right - 8); const y = rng.range(FIELD.top + 8, FIELD.bottom - 8);
      const naive = segs.some(p => Math.hypot(p.x - x, p.y - y) < SNAKE.hitDist - 1e-6);
      const hashed = probeHit(s, 'p1', x, y, false);
      const obstacle = s.settings.arena.obstacles.some(o => Math.hypot(x - o.x, y - o.y) < o.r + SNAKE.headR - 1);
      // The hash hit may only differ from the naive check by the exempt own neck.
      if (naive && !hashed && !obstacle) { const near = segs.filter(p => Math.hypot(p.x - x, p.y - y) < SNAKE.hitDist).every(p => Math.hypot(p.x - s.units.p1.x, p.y - s.units.p1.y) < SNAKE.neckLen + 2); if (!near) mism++; }
      if (!naive && hashed === 'body') mism++;
    }
    expect(mism).toBe(0);
  });
  it('long snakes stay fast: 2000 steps with two 150-segment bodies', () => {
    const { s, ctx } = fresh(); clearItems(s);
    for (const id of ['p1', 'p2'] as const) { s.units[id].length = s.units[id].targetLength = 150 * SNAKE.segGap; }
    put(s, 'p1', FIELD_CX - 40, FIELD.bottom - 30, -Math.PI / 2); put(s, 'p2', FIELD_CX + 40, FIELD.top + 30, Math.PI / 2);
    const t0 = Date.now();
    for (let i = 0; i < 2000 && s.units.p1.alive && s.units.p2.alive; i++) stepSnakeBattle(s, DT, ctx);
    expect(Date.now() - t0).toBeLessThan(3000);
  });
});

describe('shield', () => {
  it('absorbs one wall hit by bouncing, then runs out; the next hit eliminates', () => {
    const { s, ctx } = fresh(); clearItems(s);
    const u = s.units.p1; u.effects.shield = 10;
    put(s, 'p1', FIELD.left + 9, FIELD_CY, Math.PI);
    run(s, ctx, 0.4);
    expect(u.alive).toBe(true);
    expect(u.effects.shield).toBe(0);
    expect(Math.cos(u.dir)).toBeGreaterThan(0); // turned back into the arena
    put(s, 'p1', FIELD.left + 9, FIELD_CY, Math.PI);
    run(s, ctx, 0.5);
    expect(u.alive).toBe(false);
  });
  it('absorbs one body hit with a short grace period, and expires on its own', () => {
    const { s, ctx } = fresh({ options: { startLength: 12 } }); clearItems(s);
    s.units.p1.effects.shield = 10;
    put(s, 'p2', FIELD_CX, FIELD_CY + 30, Math.PI); stick(s, 'p2', Math.PI);
    put(s, 'p1', FIELD_CX - 20, FIELD_CY + 90, -Math.PI / 2);
    run(s, ctx, 0.8);
    expect(s.units.p1.alive).toBe(true);
    const e = fresh(); clearItems(e.s);
    e.s.units.p1.effects.shield = SNAKE.power.shieldMax;
    run(e.s, e.ctx, 0.01);
    e.s.units.p1.effects.shield = 0.05;
    run(e.s, e.ctx, 0.2);
    expect(e.s.units.p1.effects.shield).toBe(0);
  });
});

describe('power-ups', () => {
  it('spawn in mirrored pairs, only when enabled, never more than two', () => {
    const off = fresh(); off.s.powerTimer = 0;
    run(off.s, off.ctx, 5);
    expect(off.s.powers.some(p => p.active)).toBe(false);
    const on = fresh({ options: { mode: 'power' } });
    on.s.powerTimer = 0; on.s.foodTimer = 1e9;
    updatePowerSpawns(on.s, 0.1, on.rng);
    const live = on.s.powers.filter(p => p.active);
    expect(live).toHaveLength(2);
    expect(live[0].kind).toBe(live[1].kind);
    expect(live[0].x + live[1].x).toBeCloseTo(2 * FIELD_CX, 5);
    expect(live[0].y + live[1].y).toBeCloseTo(2 * FIELD_CY, 5);
    on.s.powerTimer = 0;
    updatePowerSpawns(on.s, 0.1, on.rng);
    expect(on.s.powers.filter(p => p.active)).toHaveLength(2);
  });
  it('each of the five works, is collected exactly once, refreshes instead of stacking, and expires', () => {
    for (const kind of POWER_KINDS) {
      const { s, ctx } = fresh({ options: { mode: 'power' } }); clearItems(s);
      const u = s.units.p1;
      s.powers.push({ id: 99, kind, x: u.x, y: u.y - 10, age: 1, active: true });
      run(s, ctx, 0.3);
      expect(s.powers[0].active).toBe(false);
      expect(s.stats.powerUps[0]).toBe(1);
      const e = u.effects;
      if (kind === 'speed') { expect(e.speed).toBeGreaterThan(5); applyPower(s, u, 'speed'); expect(e.speed).toBeLessThanOrEqual(SNAKE.power.duration.speed); }
      if (kind === 'shield') expect(e.shield).toBeGreaterThan(10);
      if (kind === 'magnet') expect(e.magnet).toBeGreaterThan(5);
      if (kind === 'double') expect(e.double).toBeGreaterThan(6);
      if (kind === 'slow') expect(s.field.active).toBe(true);
      s.food.length = 0; s.foodTimer = 1e9;
      put(s, 'p1', FIELD_CX, FIELD_CY, 0); put(s, 'p2', FIELD_CX, FIELD_CY - 120, 0);
      stick(s, 'p1', Math.PI); stick(s, 'p2', Math.PI);
      for (let i = 0; i < 20 * 60; i++) { if (s.units.p1.alive && s.units.p2.alive) stepSnakeBattle(s, DT, ctx); if (i % 100 === 0) { put(s, 'p1', FIELD_CX, FIELD_CY, 0); put(s, 'p2', FIELD_CX, FIELD_CY - 120, 0); } }
      expect(e.speed + e.double + e.magnet + e.shield).toBe(0);
      expect(s.field.active).toBe(false);
    }
  });
  it('magnet pulls nearby food but not through an obstacle', () => {
    const { s, ctx, rng } = fresh({ options: { arena: 'desert' } }); clearItems(s);
    const u = s.units.p1; u.effects.magnet = 5;
    const f = spawnFood(s, rng, 'normal')!; f.born = 1;
    f.x = u.x + 30; f.y = u.y - 20;
    const d0 = Math.hypot(f.x - u.x, f.y - u.y);
    stepSnakeBattle(s, DT, ctx);
    expect(Math.hypot(f.x - u.x, f.y - u.y)).toBeLessThan(d0);
    const blocked = fresh({ options: { arena: 'desert' } }); clearItems(blocked.s);
    const o = blocked.s.settings.arena.obstacles[0];
    const bu = blocked.s.units.p1; bu.effects.magnet = 5;
    put(blocked.s, 'p1', o.x - 30, o.y, Math.PI);
    const g = spawnFood(blocked.s, blocked.rng, 'normal')!; g.born = 1; g.x = o.x + o.r + 6; g.y = o.y;
    const gx = g.x;
    blocked.s.units.p1.x = o.x - 30; blocked.s.units.p1.y = o.y;
    stepSnakeBattle(blocked.s, DT, blocked.ctx);
    expect(g.x).toBeCloseTo(gx, 6);
  });
  it('slow field slows only the opponent, only inside, by a fixed fraction, then ends', () => {
    const { s, ctx } = fresh({ options: { mode: 'power' } }); clearItems(s);
    applyPower(s, s.units.p1, 'slow');
    s.field.x = s.units.p2.x; s.field.y = s.units.p2.y;
    expect(slowFactorFor(s, s.units.p1)).toBe(1);
    expect(slowFactorFor(s, s.units.p2)).toBe(SNAKE.power.slowFactor);
    s.units.p2.x = s.field.x + s.field.r + 5;
    expect(slowFactorFor(s, s.units.p2)).toBe(1);
    run(s, ctx, SNAKE.power.duration.slow + 0.2);
    expect(s.field.active).toBe(false);
  });
});

describe('modes and rounds', () => {
  it('Classic: last snake alive wins the round with a survivor bonus', () => {
    const { s, ctx, ends, scores } = fresh(); clearItems(s);
    put(s, 'p1', FIELD.left + 8, FIELD_CY, Math.PI); stick(s, 'p1', Math.PI);
    run(s, ctx, 2);
    expect(ends).toEqual([{ winner: 'p2', reason: 'wall' }]);
    expect(scores).toContainEqual(['p2', 25]);
    run(s, ctx, 2);
    expect(ends).toHaveLength(1);
  });
  it('Score Challenge: eliminated snakes respawn after a delay with a penalty and a spawn shield, and the round is not ended', () => {
    const { s, ctx, ends, scores } = fresh({ options: { mode: 'score' } }); clearItems(s);
    put(s, 'p1', FIELD.left + 8, FIELD_CY, Math.PI); stick(s, 'p1', Math.PI);
    run(s, ctx, 0.4);
    expect(s.units.p1.alive).toBe(false);
    expect(scores).toContainEqual(['p1', -SNAKE.score.penalty]);
    run(s, ctx, SNAKE.score.respawnDelay + 0.2);
    expect(s.units.p1.alive).toBe(true);
    expect(s.units.p1.grace).toBeGreaterThan(0);
    expect(segmentsOf(s.units.p1.length)).toBe(5);
    expect(ends).toHaveLength(0);
  });
  it('rules: time-up winner comes from the scores; overtime goes to the first to score ahead', () => {
    const rules = snakeBattleModule.rules;
    const { s } = fresh();
    const base = { scores: [0, 0] as const, time: 0, round: 1, config: config(), overtime: false };
    expect(rules.evaluate(s, base)).toBeNull();
    expect(rules.evaluate(s, { ...base, overtime: true, scores: [30, 30] })).toBeNull();
    expect(rules.evaluate(s, { ...base, overtime: true, scores: [30, 40] })).toEqual({ winner: 'p2', reason: 'overtime' });
    expect(s.suddenDeath).toBe(true);
  });
  it('resetRound restores both snakes, food and effects, and keeps statistics', () => {
    const { s, ctx, rng } = fresh({ options: { mode: 'power' } });
    run(s, ctx, 1);
    s.units.p1.effects.shield = 5; s.units.p1.alive = false; s.stats.food[0] = 4;
    resetSnakeRound(s, rng);
    expect(s.units.p1.alive).toBe(true);
    expect(s.units.p1.effects.shield).toBe(0);
    expect(segmentsOf(s.units.p1.length)).toBe(5);
    expect(s.food.filter(f => f.active).length).toBeGreaterThan(0);
    expect(s.stats.food[0]).toBe(4);
    expect(snakeStatsToRecord(s.stats).p1Food).toBe(4);
  });
  it('a full match with two AIs always finishes with a single result per round', () => {
    for (const mode of ['classic', 'power'] as const) {
      const { s, ctx, ends, rng, cfg } = fresh({ mode: 'ai', players: players(true), options: { mode }, difficulty: 'hard' });
      const a1 = new SnakeBattleAI('p1', 'medium', new SeededRandom(3));
      const a2 = snakeBattleModule.createAI!(cfg, rng)!;
      for (let r = 0; r < 3; r++) {
        for (let i = 0; i < 60 * 150 && ends.length === r; i++) {
          for (const inp of a1.update(s, DT)) applySnakeInput(s, inp, false);
          for (const inp of a2.update(s, DT)) applySnakeInput(s, inp, false);
          stepSnakeBattle(s, DT, ctx);
          for (const id of ['p1', 'p2'] as const) { const u = s.units[id]; if (!Number.isFinite(u.x + u.y + u.speed)) throw new Error('NaN'); }
        }
        expect(ends.length).toBe(r + 1);
        resetSnakeRound(s, rng);
      }
    }
  });
});

describe('AI', () => {
  it('follows the same rules: bounded speed, turn rate and boost energy, and never teleports', () => {
    for (const d of ['easy', 'medium', 'hard'] as const) {
      const { s, ctx, rng } = fresh({ mode: 'ai', players: players(true), difficulty: d });
      const ai = new SnakeBattleAI('p2', d, rng);
      let maxJump = 0; let px = s.units.p2.x; let py = s.units.p2.y; let maxTurn = 0; let pd = s.units.p2.dir;
      for (let i = 0; i < 60 * 20 && s.units.p2.alive; i++) {
        for (const inp of ai.update(s, DT)) applySnakeInput(s, inp, false);
        stepSnakeBattle(s, DT, ctx);
        const u = s.units.p2;
        maxJump = Math.max(maxJump, Math.hypot(u.x - px, u.y - py)); px = u.x; py = u.y;
        maxTurn = Math.max(maxTurn, Math.abs(wrapAngle(u.dir - pd))); pd = u.dir;
        expect(u.energy.value).toBeGreaterThanOrEqual(0);
        expect(u.speed).toBeLessThanOrEqual(SNAKE.maxSpeed);
      }
      expect(maxJump).toBeLessThanOrEqual(SNAKE.maxSpeed * DT + 1e-6);
      expect(maxTurn).toBeLessThanOrEqual(SNAKE.turnRate * DT + 1e-6);
    }
  });
  it('harder AIs survive and eat more than easy ones, on average', () => {
    const play = (d: 'easy' | 'hard') => {
      let food = 0; let alive = 0;
      for (let seed = 1; seed <= 4; seed++) {
        const { s, ctx, rng } = fresh({ mode: 'ai', players: players(true), difficulty: d, seed, options: { arena: 'desert', mode: 'score' } });
        const ai = new SnakeBattleAI('p2', d, rng);
        s.units.p1.alive = false; s.units.p1.respawnT = 1e9; s.units.p1.x = -999; s.units.p1.y = -999; // a lone snake
        let t = 0;
        for (; t < 60 * 40 && s.units.p2.alive; t++) { for (const inp of ai.update(s, DT)) applySnakeInput(s, inp, false); stepSnakeBattle(s, DT, ctx); if (s.resolution) break; }
        food += s.stats.food[1]; alive += t / 60;
      }
      return { food, alive };
    };
    const easy = play('easy'); const hard = play('hard');
    expect(hard.food).toBeGreaterThanOrEqual(easy.food);
    expect(hard.alive).toBeGreaterThan(20);
  });
  it('stops acting when suspended and resumes after', () => {
    const { s, rng } = fresh({ mode: 'ai', players: players(true) });
    const ai = new SnakeBattleAI('p2', 'hard', rng);
    ai.update(s, 0.2);
    ai.suspend();
    expect(ai.update(s, 0.2)).toHaveLength(0);
    ai.resume();
    ai.update(s, 0.3);
    expect(ai.update(s, 0.3).length).toBeGreaterThan(0);
  });
});

function stepSpinnerStep(s: SnakeState, ctx: EngineContext<never>): void { stepSnakeBattle(s, DT, ctx); }
