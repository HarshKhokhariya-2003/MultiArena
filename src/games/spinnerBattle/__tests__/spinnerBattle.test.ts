import { SeededRandom } from '../../shared/ai/SeededRandom';
import { GameSession } from '../../shared/core/GameSession';
import type { EngineContext, GameConfiguration, GamePlayer, PlayerId } from '../../shared/core/GameTypes';
import { dominates } from '../../shared/characters/Roster';
import { fakeScheduler, runFrames } from '../../shared/testUtils/fakeScheduler';
import { SpinnerBattleAI, SPINNER_AI_STYLE } from '../SpinnerBattleAI';
import { SPINNER_ARENAS } from '../SpinnerBattleArenas';
import { SPINNER_CHARACTERS } from '../SpinnerBattleCharacters';
import { resolveSpinnerSettings, specFor, SPINNER_BALANCE, validateSpinnerOptions } from '../SpinnerBattleConfig';
import { createSpinnerState, resetSpinnerRound, spinnerBattleModule, stepSpinnerBattle } from '../SpinnerBattleEngine';
import { CENTRE } from '../SpinnerBattleGeometry';
import { applySpinnerInput } from '../SpinnerBattleInput';
import { boostVelocity, controlVelocity, energySpeedScale } from '../SpinnerBattlePhysics';
import type { SpinnerState } from '../SpinnerBattleTypes';

const DT = 1 / 60;
const players = (ai = false): [GamePlayer, GamePlayer] => [
  { id: 'p1', name: 'A', avatar: 'fox', colorId: 'coral', color: '#f00', isAI: false },
  { id: 'p2', name: ai ? 'CPU' : 'B', avatar: 'owl', colorId: 'blue', color: '#00f', isAI: ai },
];
const config = (over: Partial<GameConfiguration> = {}): GameConfiguration => ({
  gameId: 'spinnerBattle', mode: 'local', difficulty: 'medium', options: {}, players: players(), format: { bestOf: 1, suddenDeath: false }, seed: 4, countdownSec: 1, roundOverSec: 0.3, timeLimitSec: 60, ...over,
});

function fresh(over: Partial<GameConfiguration> = {}) {
  const cfg = config(over);
  const s = createSpinnerState(cfg, new SeededRandom(cfg.seed));
  const ends: Array<{ winner: string; reason?: string }> = [];
  const ctx = {
    config: cfg, round: 1, sound: jest.fn(), haptic: jest.fn(), loop: jest.fn(), emit: jest.fn(), feedback: jest.fn(),
    score: jest.fn(() => true), endRound: jest.fn((o: { winner: string; reason?: string }) => { ends.push(o); return true; }),
  } as unknown as EngineContext<never>;
  return { s, ctx, ends, cfg };
}
const run = (s: SpinnerState, ctx: EngineContext<never>, sec: number, each?: () => void) => { for (let i = 0; i < Math.round(sec / DT); i++) { stepSpinnerBattle(s, DT, ctx); each?.(); } };
const place = (s: SpinnerState, id: PlayerId, x: number, y: number, vx = 0, vy = 0) => {
  const b = s.units[id].body;
  b.position.x = b.prevPosition.x = x; b.position.y = b.prevPosition.y = y; b.velocity.x = vx; b.velocity.y = vy;
};
const speed = (s: SpinnerState, id: PlayerId) => Math.hypot(s.units[id].body.velocity.x, s.units[id].body.velocity.y);

describe('roster and configuration', () => {
  it('has six spinners with the specified stats and no one dominating another', () => {
    expect(SPINNER_CHARACTERS.map(c => c.id)).toEqual(['striker', 'guardian', 'cyclone', 'titan', 'phantom', 'balance']);
    expect(SPINNER_CHARACTERS.find(c => c.id === 'titan')!.stats).toEqual({ speed: 3, attack: 9, defense: 9, stamina: 4 });
    for (const a of SPINNER_CHARACTERS) for (const b of SPINNER_CHARACTERS) if (a !== b) expect(dominates(a.stats, b.stats)).toBe(false);
  });
  it('turns stats into distinct gameplay numbers', () => {
    const titan = specFor('titan'); const cyclone = specFor('cyclone'); const guardian = specFor('guardian');
    expect(cyclone.maxSpeed).toBeGreaterThan(titan.maxSpeed);
    expect(titan.mass).toBeGreaterThan(cyclone.mass);
    expect(titan.attackPower).toBeGreaterThan(guardian.attackPower);
    expect(guardian.resist).toBeGreaterThan(cyclone.resist);
    expect(guardian.baseDrain).toBeLessThan(titan.baseDrain);
    for (const c of SPINNER_CHARACTERS) { const sp = specFor(c.id); expect(sp.radius).toBeGreaterThan(10); expect(sp.mass).toBeGreaterThan(0); }
  });
  it('defaults and validation', () => {
    const d = resolveSpinnerSettings({ options: {}, timeLimitSec: undefined });
    expect(d).toMatchObject({ p1: 'balance', p2: 'balance', rounds: 3, seconds: null });
    expect(d.arena.id).toBe('classic');
    expect(validateSpinnerOptions({ p1Character: 'titan', arena: 'lava', bestOf: 7, timeLimit: 90, sensitivity: 'high' })).toBeNull();
    expect(validateSpinnerOptions({ p1Character: 'x' })).toMatch(/spinner/);
    expect(validateSpinnerOptions({ arena: 'x' })).toMatch(/arena/);
    expect(validateSpinnerOptions({ bestOf: 4 })).toMatch(/round count/);
    expect(validateSpinnerOptions({ timeLimit: 45 })).toMatch(/round time/);
    expect(spinnerBattleModule.validateConfig(config({ options: { arena: 'x' } }))).toBeTruthy();
  });
  it('the four arenas share one size and rules, and differ in surface only', () => {
    expect(SPINNER_ARENAS.map(a => a.id)).toEqual(['classic', 'neon', 'ice', 'lava']);
    const ice = SPINNER_ARENAS.find(a => a.id === 'ice')!;
    expect(ice.friction).toBeLessThan(0.5);
    for (const a of SPINNER_ARENAS) expect(a.physics.length).toBeGreaterThan(20);
  });
});

describe('movement and energy', () => {
  it('accelerates toward the stick, never above the top speed, and stops when released', () => {
    const { s, ctx } = fresh();
    s.units.p1.inX = 1; s.units.p1.inY = 0;
    let peak = 0;
    run(s, ctx, 2, () => { peak = Math.max(peak, speed(s, 'p1')); });
    expect(peak).toBeGreaterThan(80);
    expect(peak).toBeLessThanOrEqual(s.units.p1.spec.maxSpeed + 1);
    resetSpinnerRound(s);
    place(s, 'p1', CENTRE.x - 60, CENTRE.y + 20, 150, 0);
    s.units.p1.inX = 0;
    run(s, ctx, 2);
    expect(speed(s, 'p1')).toBeLessThan(5);
  });
  it('slides much further on ice than on the classic platform', () => {
    const slide = (arena: string) => {
      const { s, ctx } = fresh({ options: { arena } });
      place(s, 'p2', 5, 5);
      place(s, 'p1', CENTRE.x - 100, CENTRE.y + 20, 200, 0);
      run(s, ctx, 1.5);
      return s.units.p1.body.position.x - (CENTRE.x - 100);
    };
    expect(slide('ice')).toBeGreaterThan(slide('classic') * 1.6);
  });
  it('spin energy drains steadily and a spinner at zero energy has stopped', () => {
    const { s, ctx } = fresh();
    place(s, 'p1', CENTRE.x - 60, CENTRE.y + 20); place(s, 'p2', CENTRE.x + 60, CENTRE.y - 20);
    const e0 = s.units.p1.energy.value;
    run(s, ctx, 5);
    const e1 = s.units.p1.energy.value;
    expect(e1).toBeLessThan(e0);
    expect(e0 - e1).toBeCloseTo(s.units.p1.spec.baseDrain * 5, 0);
    s.units.p1.energy.value = 0.01;
    run(s, ctx, 0.3);
    expect(s.units.p1.stopped).toBe(true);
    expect(speed(s, 'p1')).toBeLessThan(40);
  });
  it('low energy reduces movement and warns once', () => {
    expect(energySpeedScale(100)).toBe(1);
    expect(energySpeedScale(5)).toBeLessThan(0.65);
    const { s, ctx } = fresh();
    place(s, 'p1', CENTRE.x - 60, CENTRE.y + 20); place(s, 'p2', CENTRE.x + 60, CENTRE.y - 20);
    s.units.p1.energy.value = SPINNER_BALANCE.lowEnergy - 1;
    run(s, ctx, 1);
    expect((ctx.sound as jest.Mock).mock.calls.filter(c => c[0] === 'spinLow')).toHaveLength(1);
  });
  it('controlVelocity limits acceleration per step', () => {
    const arena = SPINNER_ARENAS[0]; const spec = specFor('balance');
    const v = controlVelocity(spec, arena, 0, 0, 1, 0, 100, 1, DT);
    expect(v.x).toBeLessThanOrEqual(spec.accel * DT + 1e-9);
    expect(controlVelocity(spec, arena, 0, 0, NaN as never, 0, 100, 1, DT).x).not.toBeNaN();
  });
});

describe('collisions and momentum', () => {
  const hit = (attackerSpeed: number, a = 'balance', b = 'balance') => {
    const { s, ctx } = fresh({ options: { p1Character: a, p2Character: b } });
    place(s, 'p1', CENTRE.x - 60, CENTRE.y, attackerSpeed, 0);
    s.units.p1.inX = Math.min(1, attackerSpeed / s.units.p1.spec.maxSpeed); // keep driving at that speed
    place(s, 'p2', CENTRE.x - 60 + s.units.p1.spec.radius + s.units.p2.spec.radius + 25, CENTRE.y, 0, 0);
    s.units.p1.energy.fill();
    let vx = 0;
    run(s, ctx, 0.6, () => { vx = Math.max(vx, s.units.p2.body.velocity.x); });
    return { s, ctx, victimSpeed: speed(s, 'p2'), vx };
  };
  it('a faster spinner knocks its opponent back harder', () => {
    const slow = hit(120); const fast = hit(300);
    expect(fast.vx).toBeGreaterThan(slow.vx * 1.8);
    expect(slow.vx).toBeGreaterThan(0);
  });
  it('heavier and better-defended spinners are knocked back less; stronger attackers hit harder', () => {
    const vsTitan = hit(260, 'balance', 'titan').vx;
    const vsCyclone = hit(260, 'balance', 'cyclone').vx;
    expect(vsCyclone).toBeGreaterThan(vsTitan * 1.4);
    expect(hit(260, 'titan', 'balance').vx).toBeGreaterThan(hit(260, 'phantom', 'balance').vx);
  });
  it('costs both spinners spin energy, the struck one more, and is counted at most once per cooldown', () => {
    const { s } = hit(300);
    expect(s.stats.collisions).toBeGreaterThanOrEqual(1);
    expect(s.stats.collisions).toBeLessThanOrEqual(Math.ceil(0.6 / SPINNER_BALANCE.hitCooldown));
    const lost1 = 100 - s.units.p1.energy.value - s.units.p1.spec.baseDrain * 0.6;
    const lost2 = 100 - s.units.p2.energy.value - s.units.p2.spec.baseDrain * 0.6;
    expect(lost2).toBeGreaterThan(lost1);
    expect(lost1).toBeGreaterThan(0);
  });
  it('never produces more energy or unlimited speed from repeated impacts (randomised)', () => {
    const rng = new SeededRandom(9);
    for (let t = 0; t < 40; t++) {
      const { s, ctx } = fresh({ options: { p1Character: SPINNER_CHARACTERS[t % 6].id, p2Character: SPINNER_CHARACTERS[(t + 2) % 6].id } });
      place(s, 'p1', CENTRE.x - 30, CENTRE.y + rng.range(-20, 20), rng.range(100, 600), rng.range(-100, 100));
      place(s, 'p2', CENTRE.x + 30, CENTRE.y + rng.range(-20, 20), rng.range(-600, -100), rng.range(-100, 100));
      let last1 = 100; let last2 = 100;
      for (let i = 0; i < 240; i++) {
        stepSpinnerBattle(s, DT, ctx);
        for (const id of ['p1', 'p2'] as const) {
          const u = s.units[id];
          expect(Number.isFinite(u.body.position.x + u.body.position.y + u.body.velocity.x + u.body.velocity.y)).toBe(true);
          expect(speed(s, id)).toBeLessThanOrEqual(u.spec.maxSpeed * SPINNER_BALANCE.boostMaxSpeedFactor * 1.06 + 1);
        }
        expect(s.units.p1.energy.value).toBeLessThanOrEqual(last1 + 1e-9);
        expect(s.units.p2.energy.value).toBeLessThanOrEqual(last2 + 1e-9);
        last1 = s.units.p1.energy.value; last2 = s.units.p2.energy.value;
        const d = Math.hypot(s.units.p1.body.position.x - s.units.p2.body.position.x, s.units.p1.body.position.y - s.units.p2.body.position.y);
        if (!s.units.p1.falling && !s.units.p2.falling) expect(d).toBeGreaterThanOrEqual(s.units.p1.spec.radius + s.units.p2.spec.radius - 4);
        if (s.resolution) break;
      }
    }
  });
  it('high-speed spinners cannot pass through each other', () => {
    for (let i = 0; i < 20; i++) {
      const { s, ctx } = fresh();
      place(s, 'p1', CENTRE.x - 100, CENTRE.y, 640, 0);
      place(s, 'p2', CENTRE.x + 100, CENTRE.y, -640, 0);
      let crossed = false;
      for (let k = 0; k < 40; k++) { stepSpinnerBattle(s, DT, ctx); if (s.units.p1.body.position.x > s.units.p2.body.position.x) crossed = true; }
      expect(crossed).toBe(false);
    }
  });
  it('does not repeat a collision while the same pair stays in contact', () => {
    const { s, ctx } = fresh();
    place(s, 'p1', CENTRE.x - 20, CENTRE.y); place(s, 'p2', CENTRE.x + 20, CENTRE.y);
    run(s, ctx, 0.05);
    expect(s.stats.collisions).toBeLessThanOrEqual(1);
  });
});

describe('boost', () => {
  it('moves the spinner, costs energy, then needs its cooldown', () => {
    const { s, ctx } = fresh();
    const u = s.units.p1;
    place(s, 'p1', CENTRE.x, CENTRE.y + 90); place(s, 'p2', CENTRE.x, CENTRE.y - 90);
    u.inX = 1;
    const e0 = u.energy.value;
    applySpinnerInput(s, { type: 'button', player: 'p1', id: 'boost', pressed: true }, true);
    stepSpinnerBattle(s, DT, ctx);
    expect(speed(s, 'p1')).toBeGreaterThan(u.spec.maxSpeed * 0.9);
    expect(e0 - u.energy.value).toBeGreaterThanOrEqual(u.spec.boostCost - 0.01);
    expect(u.boostCd.ready).toBe(false);
    // A second press during the cooldown does nothing.
    const e1 = u.energy.value;
    applySpinnerInput(s, { type: 'button', player: 'p1', id: 'boost', pressed: false }, true);
    applySpinnerInput(s, { type: 'button', player: 'p1', id: 'boost', pressed: true }, true);
    stepSpinnerBattle(s, DT, ctx);
    expect(e1 - u.energy.value).toBeLessThan(u.spec.boostCost * 0.5);
    run(s, ctx, u.spec.boostCooldown + 0.1);
    expect(u.boostCd.ready).toBe(true);
  });
  it('is refused without enough energy', () => {
    const { s, ctx } = fresh();
    place(s, 'p2', CENTRE.x, CENTRE.y - 90);
    s.units.p1.energy.value = 5;
    applySpinnerInput(s, { type: 'button', player: 'p1', id: 'boost', pressed: true }, true);
    stepSpinnerBattle(s, DT, ctx);
    expect(s.units.p1.boostCd.ready).toBe(true);
  });
  it('a tap that begins and ends between two steps still fires once', () => {
    const { s, ctx } = fresh();
    place(s, 'p2', CENTRE.x, CENTRE.y - 90);
    applySpinnerInput(s, { type: 'button', player: 'p1', id: 'boost', pressed: true }, true);
    applySpinnerInput(s, { type: 'button', player: 'p1', id: 'boost', pressed: false }, true);
    stepSpinnerBattle(s, DT, ctx);
    expect(s.units.p1.boostCd.ready).toBe(false);
  });
  it('boostVelocity is capped', () => {
    const spec = specFor('cyclone');
    const v = boostVelocity(spec, spec.maxSpeed * 1.8, 0, 1, 0);
    expect(Math.hypot(v.x, v.y)).toBeLessThanOrEqual(spec.maxSpeed * SPINNER_BALANCE.boostMaxSpeedFactor + 1e-9);
  });
  it('a boosted hit is credited as a successful boost exactly once', () => {
    const { s, ctx } = fresh();
    const a = s.units.p1;
    place(s, 'p1', CENTRE.x - 80, CENTRE.y); place(s, 'p2', CENTRE.x - 10, CENTRE.y);
    a.inX = 1;
    applySpinnerInput(s, { type: 'button', player: 'p1', id: 'boost', pressed: true }, true);
    run(s, ctx, 0.5);
    expect(s.stats.p1Boosts).toBe(1);
    expect(s.stats.p2Boosts).toBe(0);
  });
});

describe('input', () => {
  it('turns player 2 stick input from their own point of view into world directions in two-player mode only', () => {
    const { s } = fresh();
    applySpinnerInput(s, { type: 'axis', player: 'p2', x: 1, y: 0.5 }, true);
    expect([s.units.p2.inX, s.units.p2.inY]).toEqual([-1, -0.5].map(v => expect.closeTo(v / Math.max(1, Math.hypot(1, 0.5)), 5)));
    applySpinnerInput(s, { type: 'axis', player: 'p2', x: 0.4, y: 0.2 }, false);
    expect([s.units.p2.inX, s.units.p2.inY]).toEqual([0.4, 0.2]);
    applySpinnerInput(s, { type: 'axis', player: 'p1', x: 9, y: 9 }, true);
    expect(Math.hypot(s.units.p1.inX, s.units.p1.inY)).toBeCloseTo(1, 5);
    applySpinnerInput(s, { type: 'axis', player: 'p1', x: NaN, y: 0 }, true);
    expect(s.units.p1.inX).toBe(0);
  });
});

describe('arena boundary, ring-out and round decisions', () => {
  it('a spinner whose centre crosses the edge falls and loses after the animation, exactly once', () => {
    const { s, ctx, ends } = fresh();
    place(s, 'p2', CENTRE.x, CENTRE.y - 60);
    place(s, 'p1', CENTRE.x + SPINNER_BALANCE.arenaRadius - 4, CENTRE.y, 120, 0);
    run(s, ctx, 0.2);
    expect(s.units.p1.falling).toBe(true);
    expect(ends).toHaveLength(0);
    run(s, ctx, 2);
    expect(ends).toEqual([{ winner: 'p2', reason: 'ringOut' }]);
    expect(s.stats.p2RingOuts).toBe(1);
    expect(ctx.score).toHaveBeenCalledTimes(1);
  });
  it('a spinner just inside the edge is not out', () => {
    const { s, ctx } = fresh();
    place(s, 'p1', CENTRE.x + SPINNER_BALANCE.arenaRadius - 6, CENTRE.y); place(s, 'p2', CENTRE.x, CENTRE.y - 60);
    run(s, ctx, 0.1);
    expect(s.units.p1.falling).toBe(false);
  });
  it('two simultaneous ring-outs are replayed in place, not scored', () => {
    const { s, ctx, ends } = fresh();
    place(s, 'p1', CENTRE.x - SPINNER_BALANCE.arenaRadius + 1, CENTRE.y, -200, 0);
    place(s, 'p2', CENTRE.x + SPINNER_BALANCE.arenaRadius - 1, CENTRE.y, 200, 0);
    run(s, ctx, 3);
    expect(ends).toHaveLength(0);
    expect(ctx.score).not.toHaveBeenCalled();
    expect(s.units.p1.falling).toBe(false);
    expect(Math.hypot(s.units.p1.body.position.x - CENTRE.x, s.units.p1.body.position.y - CENTRE.y)).toBeLessThan(SPINNER_BALANCE.arenaRadius);
  });
  it('a spinner that runs out of spin loses; both stopping in the same step is a drawn round', () => {
    const a = fresh();
    place(a.s, 'p1', CENTRE.x - 60, CENTRE.y + 20); place(a.s, 'p2', CENTRE.x + 60, CENTRE.y - 20);
    a.s.units.p1.energy.value = 0.001;
    run(a.s, a.ctx, 2);
    expect(a.ends).toEqual([{ winner: 'p2', reason: 'spinOut' }]);
    const b = fresh();
    place(b.s, 'p1', CENTRE.x - 60, CENTRE.y + 20); place(b.s, 'p2', CENTRE.x + 60, CENTRE.y - 20);
    b.s.units.p1.energy.value = 0.001; b.s.units.p2.energy.value = 0.001;
    run(b.s, b.ctx, 2);
    expect(b.ends).toEqual([{ winner: 'draw', reason: 'simultaneous' }]);
  });
  it('a timed round is decided by remaining energy; a level round is left to sudden death', () => {
    const a = fresh({ timeLimitSec: 3 });
    place(a.s, 'p1', CENTRE.x - 60, CENTRE.y + 20); place(a.s, 'p2', CENTRE.x + 60, CENTRE.y - 20);
    a.s.units.p2.energy.value = 40;
    run(a.s, a.ctx, 5);
    expect(a.ends).toEqual([{ winner: 'p1', reason: 'time' }]);
    const b = fresh({ timeLimitSec: 2 });
    place(b.s, 'p1', CENTRE.x - 60, CENTRE.y + 20); place(b.s, 'p2', CENTRE.x + 60, CENTRE.y - 20);
    run(b.s, b.ctx, 2.5);
    expect(b.ends).toHaveLength(0);
    expect(b.s.levelAtTime).toBe(true);
  });
  it('sudden death shrinks the platform down to a minimum', () => {
    const { s, ctx } = fresh({ timeLimitSec: 1 });
    place(s, 'p1', CENTRE.x - 30, CENTRE.y + 10); place(s, 'p2', CENTRE.x + 30, CENTRE.y - 10);
    run(s, ctx, 1.2);
    s.suddenDeath = true;
    const before = s.radius;
    run(s, ctx, 5);
    expect(s.radius).toBeLessThan(before);
    expect(s.radius).toBeGreaterThanOrEqual(SPINNER_BALANCE.suddenDeathMinRadius);
  });
  it('resetRound restores energies, positions and flags', () => {
    const { s, ctx } = fresh();
    run(s, ctx, 3);
    s.units.p1.falling = true; s.units.p1.stopped = true;
    resetSpinnerRound(s);
    expect(s.units.p1.falling).toBe(false);
    expect(s.units.p1.stopped).toBe(false);
    expect(s.units.p1.energy.value).toBe(100);
    expect(s.units.p1.body.position.y).toBeGreaterThan(CENTRE.y);
    expect(s.resolution).toBeNull();
  });
});

describe('AI', () => {
  const make = (d: 'easy' | 'medium' | 'hard', seed = 1, opts: Record<string, string> = {}) => {
    const f = fresh({ mode: 'ai', difficulty: d, players: players(true), seed, options: opts });
    return { ...f, ai: new SpinnerBattleAI('p2', d, new SeededRandom(seed)) };
  };
  it('obeys the same speed, energy and boost limits as a person', () => {
    for (const d of ['easy', 'medium', 'hard'] as const) {
      const { s, ctx, ai } = make(d);
      let boosts = 0; let lastReady = true;
      for (let i = 0; i < 60 * 25 && !s.resolution; i++) {
        for (const inp of ai.update(s, DT)) spinnerBattleModule.handleInput(s, inp, ctx as never);
        stepSpinnerBattle(s, DT, ctx);
        const u = s.units.p2;
        expect(speed(s, 'p2')).toBeLessThanOrEqual(u.spec.maxSpeed * SPINNER_BALANCE.boostMaxSpeedFactor * 1.06 + 1);
        expect(u.energy.value).toBeGreaterThanOrEqual(0);
        if (lastReady && !u.boostCd.ready) boosts++;
        lastReady = u.boostCd.ready;
        expect(Math.hypot(u.inX, u.inY)).toBeLessThanOrEqual(1.0001);
      }
      expect(boosts * s.units.p2.spec.boostCooldown).toBeLessThanOrEqual(25 + 0.1);
    }
  });
  it('is deterministic for a seed and only emits stick and boost inputs', () => {
    const trace = (seed: number) => {
      const { s, ctx, ai } = make('hard', seed);
      const out: number[] = [];
      for (let i = 0; i < 400; i++) {
        for (const inp of ai.update(s, DT)) { expect(['axis', 'button']).toContain(inp.type); spinnerBattleModule.handleInput(s, inp, ctx as never); }
        stepSpinnerBattle(s, DT, ctx);
        out.push(Math.round(s.units.p2.body.position.x));
      }
      return out;
    };
    expect(trace(3)).toEqual(trace(3));
  });
  it('steers away from the edge when it is close', () => {
    const { s, ai } = make('medium');
    place(s, 'p2', CENTRE.x + SPINNER_BALANCE.arenaRadius * 0.9, CENTRE.y, 100, 0);
    place(s, 'p1', CENTRE.x + 20, CENTRE.y + 60);
    let x = 0;
    for (let i = 0; i < 30; i++) for (const inp of ai.update(s, DT)) if (inp.type === 'axis') x = inp.x;
    expect(x).toBeLessThan(-0.3);
  });
  it('styles get smarter with difficulty', () => {
    expect(SPINNER_AI_STYLE.hard.aimNoise).toBeLessThan(SPINNER_AI_STYLE.easy.aimNoise);
    expect(SPINNER_AI_STYLE.hard.edgeCaution).toBeLessThan(SPINNER_AI_STYLE.easy.edgeCaution);
    expect(SPINNER_AI_STYLE.hard.pushOutward && !SPINNER_AI_STYLE.easy.pushOutward).toBe(true);
  });
  it('hard beats easy more often than not over seeded rounds', () => {
    let hardWins = 0; let games = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const f = fresh({ mode: 'ai', difficulty: 'hard', players: players(true), seed });
      const hard = new SpinnerBattleAI('p2', 'hard', new SeededRandom(seed));
      const easy = new SpinnerBattleAI('p1', 'easy', new SeededRandom(seed + 50));
      f.s.units.p2.speedScale = 1; f.s.units.p1.speedScale = 0.6;
      for (let i = 0; i < 60 * 70 && f.ends.length === 0; i++) {
        for (const inp of easy.update(f.s, DT)) spinnerBattleModule.handleInput(f.s, inp, f.ctx as never);
        for (const inp of hard.update(f.s, DT)) spinnerBattleModule.handleInput(f.s, inp, f.ctx as never);
        stepSpinnerBattle(f.s, DT, f.ctx);
      }
      if (f.ends.length) { games++; if (f.ends[0].winner === 'p2') hardWins++; }
    }
    expect(games).toBeGreaterThan(5);
    expect(hardWins / games).toBeGreaterThanOrEqual(0.6);
  });
});

describe('matches through the session', () => {
  function play(cfg: GameConfiguration, seconds: number) {
    const fake = fakeScheduler();
    let clock = 0;
    const session = new GameSession({ module: spinnerBattleModule, config: cfg, scheduler: fake.scheduler, now: () => clock });
    const finished = jest.fn();
    session.events.on('finished', finished);
    session.load(); session.start(); fake.fire(0);
    const a = new SpinnerBattleAI('p1', 'medium', new SeededRandom(2));
    let t = 0;
    for (let i = 0; i < Math.round(seconds * 60); i++) {
      t = runFrames(fake, t, DT); clock = t;
      const st = session.state as SpinnerState | null;
      if (st && session.status === 'playing') for (const inp of a.update(st, DT)) session.dispatchInput(inp);
      if (session.status === 'finished' || session.status === 'error') break;
    }
    return { session, finished };
  }
  it('AI vs AI completes a best-of-3 with consistent statistics', () => {
    const { session, finished } = play(config({ mode: 'ai', difficulty: 'hard', players: players(true), format: { bestOf: 3, suddenDeath: false }, timeLimitSec: 40, options: { bestOf: 3 } }), 1500);
    expect(session.status).toBe('finished');
    expect(finished).toHaveBeenCalledTimes(1);
    const r = finished.mock.calls[0][0];
    expect(Math.max(...r.roundsWon)).toBeGreaterThanOrEqual(2);
    expect(r.stats.collisions).toBeGreaterThan(0);
    expect(r.stats.p1RingOuts + r.stats.p2RingOuts).toBeLessThanOrEqual(r.rounds.length);
  });
  it('restart builds a fresh match; dispose stops the loop', () => {
    const { session } = play(config({ mode: 'ai', players: players(true) }), 5);
    const old = session.state;
    session.restart();
    expect(session.state).not.toBe(old);
    expect((session.state as SpinnerState).stats.collisions).toBe(0);
    session.dispose();
    expect(session.isRunning).toBe(false);
  });
  it('the hum loop starts during play and is stopped by the session when the round ends', () => {
    const loops: Array<[string, boolean]> = [];
    const fake = fakeScheduler();
    let clock = 0;
    const feedback = { sound: jest.fn(), haptic: jest.fn(), emit: jest.fn(), suspendAudio: jest.fn(), resumeAudio: jest.fn(), dispose: jest.fn(), loop: (id: string, on: boolean) => { loops.push([id, on]); } };
    const session = new GameSession({ module: spinnerBattleModule, config: config(), scheduler: fake.scheduler, now: () => clock, feedback: feedback as never });
    session.load(); session.start(); fake.fire(0);
    let t = 0;
    for (let i = 0; i < 200; i++) { t = runFrames(fake, t, DT); clock = t; }
    expect(loops.some(l => l[0] === 'spinHum' && l[1])).toBe(true);
    session.pause();
    expect(feedback.suspendAudio).toHaveBeenCalled();
    session.dispose();
  });
});

describe('balance (informational round robin with the medium AI, seeded)', () => {
  it('no spinner wins or loses every pairing', () => {
    const wins: Record<string, number> = Object.fromEntries(SPINNER_CHARACTERS.map(c => [c.id, 0]));
    const games: Record<string, number> = { ...wins };
    for (const a of SPINNER_CHARACTERS) for (const b of SPINNER_CHARACTERS) {
      if (a.id >= b.id) continue;
      for (const seed of [1, 2]) {
        const f = fresh({ mode: 'ai', difficulty: 'medium', players: players(true), seed, timeLimitSec: 30, options: { p1Character: a.id, p2Character: b.id } });
        const ai1 = new SpinnerBattleAI('p1', 'medium', new SeededRandom(seed));
        const ai2 = new SpinnerBattleAI('p2', 'medium', new SeededRandom(seed + 9));
        f.s.units.p2.speedScale = 1;
        for (let i = 0; i < 60 * 45 && f.ends.length === 0; i++) {
          for (const inp of ai1.update(f.s, DT)) spinnerBattleModule.handleInput(f.s, inp, f.ctx as never);
          for (const inp of ai2.update(f.s, DT)) spinnerBattleModule.handleInput(f.s, inp, f.ctx as never);
          stepSpinnerBattle(f.s, DT, f.ctx);
        }
        if (f.ends.length && f.ends[0].winner !== 'draw') { games[a.id]++; games[b.id]++; wins[f.ends[0].winner === 'p1' ? a.id : b.id]++; }
      }
    }
    const rates = SPINNER_CHARACTERS.map(c => ({ id: c.id, rate: games[c.id] ? wins[c.id] / games[c.id] : 0.5, games: games[c.id] }));
    for (const r of rates) { expect(r.rate).toBeGreaterThan(0.05); expect(r.rate).toBeLessThan(0.95); }
  });
});
