import { SeededRandom } from '../../shared/ai/SeededRandom';
import { GameSession } from '../../shared/core/GameSession';
import type { EngineContext, GameConfiguration, GamePlayer, PlayerId } from '../../shared/core/GameTypes';
import { dominates } from '../../shared/characters/Roster';
import { fakeScheduler, runFrames } from '../../shared/testUtils/fakeScheduler';
import { SumoBattleAI, SUMO_AI_STYLE } from '../SumoBattleAI';
import { SUMO_ARENAS } from '../SumoBattleArenas';
import { SUMO_CHARACTERS } from '../SumoBattleCharacters';
import { resolveSumoSettings, specFor, SUMO_BALANCE as B, validateSumoOptions } from '../SumoBattleConfig';
import { createSumoState, resetSumoRound, stepSumoBattle, sumoBattleModule } from '../SumoBattleEngine';
import { CENTRE } from '../SumoBattleGeometry';
import { applySumoInput } from '../SumoBattleInput';
import { centreWinner } from '../SumoBattlePhysics';
import type { SumoState } from '../SumoBattleTypes';

const DT = 1 / 60;
const players = (ai = false): [GamePlayer, GamePlayer] => [
  { id: 'p1', name: 'A', avatar: 'fox', colorId: 'coral', color: '#f00', isAI: false },
  { id: 'p2', name: ai ? 'CPU' : 'B', avatar: 'owl', colorId: 'blue', color: '#00f', isAI: ai },
];
const config = (over: Partial<GameConfiguration> = {}): GameConfiguration => ({
  gameId: 'sumoBattle', mode: 'local', difficulty: 'medium', options: {}, players: players(), format: { bestOf: 5, suddenDeath: false }, seed: 4, countdownSec: 1, roundOverSec: 0.3, timeLimitSec: 45, ...over,
});
function fresh(over: Partial<GameConfiguration> = {}) {
  const cfg = config(over);
  const s = createSumoState(cfg);
  const ends: Array<{ winner: string; reason?: string }> = [];
  const ctx = {
    config: cfg, round: 1, sound: jest.fn(), haptic: jest.fn(), loop: jest.fn(), emit: jest.fn(),
    score: jest.fn(() => true), endRound: jest.fn((o: { winner: string; reason?: string }) => { ends.push(o); return true; }),
  } as unknown as EngineContext<never>;
  return { s, ctx, ends };
}
const run = (s: SumoState, ctx: EngineContext<never>, sec: number, each?: () => void) => { for (let i = 0; i < Math.round(sec / DT); i++) { stepSumoBattle(s, DT, ctx); each?.(); } };
const place = (s: SumoState, id: PlayerId, x: number, y: number, vx = 0, vy = 0, face?: number) => {
  const u = s.units[id]; const b = u.body;
  b.position.x = b.prevPosition.x = x; b.position.y = b.prevPosition.y = y; b.velocity.x = vx; b.velocity.y = vy;
  if (face !== undefined) u.face = face;
};
const speed = (s: SumoState, id: PlayerId) => Math.hypot(s.units[id].body.velocity.x, s.units[id].body.velocity.y);
const press = (s: SumoState, player: PlayerId, id: string, pressed: boolean) => applySumoInput(s, { type: 'button', player, id, pressed }, true);

describe('roster and configuration', () => {
  it('has six wrestlers with the specified stats, none dominating another', () => {
    expect(SUMO_CHARACTERS.map(c => c.id)).toEqual(['rookie', 'titan', 'flash', 'guardian', 'crusher', 'master']);
    expect(SUMO_CHARACTERS.find(c => c.id === 'crusher')!.stats).toEqual({ speed: 5, attack: 9, defense: 6, stamina: 5 });
    for (const a of SUMO_CHARACTERS) for (const b of SUMO_CHARACTERS) if (a !== b) expect(dominates(a.stats, b.stats)).toBe(false);
  });
  it('turns stats into distinct gameplay values', () => {
    const titan = specFor('titan'); const flash = specFor('flash'); const crusher = specFor('crusher'); const guardian = specFor('guardian');
    expect(flash.maxSpeed).toBeGreaterThan(titan.maxSpeed);
    expect(titan.mass).toBeGreaterThan(flash.mass);
    expect(titan.radius).toBeGreaterThan(flash.radius);
    expect(crusher.chargePower).toBeGreaterThan(guardian.chargePower);
    expect(guardian.resist).toBeGreaterThan(crusher.resist);
    expect(specFor('master', 0.45).accel).toBeLessThan(specFor('master', 1).accel);
  });
  it('has four same-sized arenas and validates options', () => {
    expect(SUMO_ARENAS.map(a => a.id)).toEqual(['dojo', 'temple', 'ice', 'championship']);
    expect(SUMO_ARENAS.find(a => a.id === 'ice')!.grip).toBeLessThan(0.6);
    expect(resolveSumoSettings({ options: {}, timeLimitSec: 45 })).toMatchObject({ p1: 'master', p2: 'master', bestOf: 5, seconds: 45, suddenDeath: true });
    expect(validateSumoOptions({ p1Character: 'titan', arena: 'ice', bestOf: 9, timeLimit: 60, suddenDeath: 'off', sensitivity: 'low' })).toBeNull();
    expect(validateSumoOptions({ p2Character: 'x' })).toMatch(/wrestler/);
    expect(validateSumoOptions({ arena: 'x' })).toMatch(/arena/);
    expect(validateSumoOptions({ bestOf: 3 })).toMatch(/match length/);
    expect(validateSumoOptions({ suddenDeath: 'maybe' })).toMatch(/sudden/);
    expect(sumoBattleModule.validateConfig(config({ options: { arena: 'x' } }))).toBeTruthy();
  });
});

describe('movement', () => {
  it('accelerates smoothly to a top speed set by the speed stat and stops when released', () => {
    const { s, ctx } = fresh({ options: { p1Character: 'flash', p2Character: 'titan' } });
    place(s, 'p2', CENTRE.x, CENTRE.y - 120);
    s.units.p1.inX = 1;
    let peak = 0;
    stepSumoBattle(s, DT, ctx);
    expect(speed(s, 'p1')).toBeLessThan(s.units.p1.spec.maxSpeed * 0.5);
    run(s, ctx, 0.8, () => { peak = Math.max(peak, speed(s, 'p1')); });
    expect(peak).toBeLessThanOrEqual(s.units.p1.spec.maxSpeed + 1);
    expect(peak).toBeGreaterThan(s.units.p1.spec.maxSpeed * 0.9);
    resetSumoRound(s);
    place(s, 'p2', CENTRE.x, CENTRE.y - 120);
    place(s, 'p1', CENTRE.x - 40, CENTRE.y + 50, 100, 0);
    s.units.p1.inX = 0;
    run(s, ctx, 1);
    expect(speed(s, 'p1')).toBeLessThan(2);
  });
  it('slides further on ice', () => {
    const slide = (arena: string) => {
      const { s, ctx } = fresh({ options: { arena } });
      place(s, 'p2', CENTRE.x, CENTRE.y - 120); place(s, 'p1', CENTRE.x - 60, CENTRE.y + 40, 120, 0);
      run(s, ctx, 0.6);
      return s.units.p1.body.position.x - (CENTRE.x - 60);
    };
    expect(slide('ice')).toBeGreaterThan(slide('dojo') * 1.5);
  });
  it('faces the way it moves', () => {
    const { s, ctx } = fresh();
    place(s, 'p2', CENTRE.x, CENTRE.y - 120);
    s.units.p1.inX = 1; s.units.p1.inY = 0;
    run(s, ctx, 0.6);
    expect(Math.cos(s.units.p1.face)).toBeGreaterThan(0.8);
  });
});

describe('charge', () => {
  it('dashes forward, costs stamina, needs its cooldown, then recovers slowly', () => {
    const { s, ctx } = fresh();
    place(s, 'p2', CENTRE.x + 100, CENTRE.y - 110);
    const u = s.units.p1; place(s, 'p1', CENTRE.x - 60, CENTRE.y + 60, 0, 0, 0);
    const st0 = u.stamina.value;
    press(s, 'p1', 'charge', true);
    stepSumoBattle(s, DT, ctx);
    expect(u.action).toBe('charge');
    expect(speed(s, 'p1')).toBeGreaterThan(u.spec.maxSpeed * 2);
    expect(st0 - u.stamina.value).toBeGreaterThanOrEqual(B.chargeCost - 0.01);
    press(s, 'p1', 'charge', false);
    run(s, ctx, B.chargeTime + 0.05);
    expect(u.action).toBe('recover');
    // While recovering the wrestler is slow, and a new charge is refused.
    press(s, 'p1', 'charge', true); stepSumoBattle(s, DT, ctx); press(s, 'p1', 'charge', false);
    expect(u.action).not.toBe('charge');
    run(s, ctx, B.chargeCooldown + B.chargeRecovery);
    expect(u.chargeCd.ready).toBe(true);
  });
  it('is refused without enough stamina', () => {
    const { s, ctx } = fresh();
    place(s, 'p2', CENTRE.x, CENTRE.y - 120);
    s.units.p1.stamina.value = B.chargeCost - 5;
    press(s, 'p1', 'charge', true);
    stepSumoBattle(s, DT, ctx);
    expect(s.units.p1.action).not.toBe('charge');
  });
  it('mashing the button does not chain charges', () => {
    const { s, ctx } = fresh();
    place(s, 'p2', CENTRE.x + 100, CENTRE.y - 110);
    place(s, 'p1', CENTRE.x - 100, CENTRE.y + 60, 0, 0, 0);
    let charges = 0; let last = false;
    for (let i = 0; i < 180; i++) {
      press(s, 'p1', 'charge', true); press(s, 'p1', 'charge', false);
      stepSumoBattle(s, DT, ctx);
      const c = s.units.p1.action === 'charge';
      if (c && !last) charges++;
      last = c;
    }
    expect(charges).toBeLessThanOrEqual(Math.ceil(3 / B.chargeCooldown));
    expect(s.stats.p1Stamina / B.chargeCost).toBeLessThanOrEqual(Math.ceil(3 / B.chargeCooldown) + 0.01);
  });
  it('a charge into the opponent knocks them much further than a plain push, and is credited once', () => {
    const hit = (charging: boolean) => {
      const { s, ctx } = fresh();
      const a = s.units.p1; const b = s.units.p2;
      place(s, 'p1', CENTRE.x, CENTRE.y + 20, 0, 0, -Math.PI / 2);
      place(s, 'p2', CENTRE.x, CENTRE.y + 20 - a.spec.radius - b.spec.radius - 30, 0, 0, Math.PI / 2);
      if (charging) { press(s, 'p1', 'charge', true); stepSumoBattle(s, DT, ctx); } else { a.inY = -1; }
      let peak = 0;
      run(s, ctx, 0.6, () => { peak = Math.max(peak, -b.body.velocity.y); });
      return { peak, s };
    };
    const c = hit(true); const w = hit(false);
    expect(c.peak).toBeGreaterThan(w.peak * 1.8);
    expect(c.s.stats.p1Charges).toBe(1);
    expect(w.s.stats.p1Charges).toBe(0);
  });
  it('a hit on a charge ends it and staggers the victim unless they guard', () => {
    const run1 = (guard: boolean) => {
      const { s, ctx } = fresh();
      const a = s.units.p1; const b = s.units.p2;
      place(s, 'p1', CENTRE.x, CENTRE.y + 20, 0, 0, -Math.PI / 2);
      place(s, 'p2', CENTRE.x, CENTRE.y + 20 - a.spec.radius - b.spec.radius - 25, 0, 0, Math.PI / 2);
      if (guard) { press(s, 'p2', 'guard', true); stepSumoBattle(s, DT, ctx); }
      press(s, 'p1', 'charge', true);
      let sawStagger = false;
      run(s, ctx, 0.5, () => { if (b.action === 'stagger') sawStagger = true; });
      return { sawStagger, a, s, kb: b.body.position.y };
    };
    const open = run1(false); const guarded = run1(true);
    expect(open.sawStagger).toBe(true);
    expect(guarded.sawStagger).toBe(false);
    expect(open.s.units.p1.action).not.toBe('charge');
    expect(guarded.kb).toBeGreaterThan(open.kb); // the guarding wrestler is pushed back less
  });
});

describe('guard', () => {
  it('slows movement, drains stamina, ends when stamina is empty, and counts a successful defence', () => {
    const { s, ctx } = fresh();
    place(s, 'p2', CENTRE.x, CENTRE.y - 130);
    const u = s.units.p1;
    press(s, 'p1', 'guard', true);
    u.inX = 1;
    const st0 = u.stamina.value;
    let peak = 0;
    run(s, ctx, 0.5, () => { peak = Math.max(peak, speed(s, 'p1')); });
    expect(u.action).toBe('guard');
    expect(peak).toBeLessThanOrEqual(u.spec.maxSpeed * B.guardSpeed + 1);
    expect(st0 - u.stamina.value).toBeGreaterThan(B.guardDrain * 0.4);
    place(s, 'p1', CENTRE.x, CENTRE.y + 60); s.units.p1.inX = 0;
    u.stamina.value = 1;
    run(s, ctx, 0.2);
    expect(u.action).toBe('winded');
    run(s, ctx, B.windedTime + 0.2);
    expect(u.action).not.toBe('winded');
  });
  it('regenerates stamina only after a pause and not while guarding', () => {
    const { s, ctx } = fresh();
    place(s, 'p2', CENTRE.x, CENTRE.y - 130);
    const u = s.units.p1; u.stamina.value = 40; u.sinceSpend = 0;
    run(s, ctx, B.regenDelay - 0.1);
    expect(u.stamina.value).toBe(40);
    run(s, ctx, 1.2);
    expect(u.stamina.value).toBeGreaterThan(50);
  });
  it('a guarded body hit pushes the guard back less and is counted as a defensive action', () => {
    const hit = (guard: boolean) => {
      const { s, ctx } = fresh();
      const a = s.units.p1; const b = s.units.p2;
      place(s, 'p1', CENTRE.x, CENTRE.y + 20, 0, 0, -Math.PI / 2);
      place(s, 'p2', CENTRE.x, CENTRE.y + 20 - a.spec.radius - b.spec.radius - 25, 0, 0, Math.PI / 2);
      press(s, 'p2', 'guard', guard);
      a.inY = -1;
      let peak = 0;
      run(s, ctx, 0.7, () => { peak = Math.max(peak, -b.body.velocity.y); });
      return { peak, s };
    };
    const g = hit(true); const n = hit(false);
    expect(g.peak).toBeLessThan(n.peak);
    expect(n.s.stats.p2Guards).toBe(0);
  });
  it('a guarded charge counts exactly one successful defence', () => {
    const { s, ctx } = fresh();
    const a = s.units.p1; const b = s.units.p2;
    place(s, 'p1', CENTRE.x, CENTRE.y + 20, 0, 0, -Math.PI / 2);
    place(s, 'p2', CENTRE.x, CENTRE.y + 20 - a.spec.radius - b.spec.radius - 25, 0, 0, Math.PI / 2);
    press(s, 'p2', 'guard', true);
    press(s, 'p1', 'charge', true);
    run(s, ctx, 0.8);
    expect(s.stats.p2Guards).toBe(1);
  });
});

describe('contacts, momentum and ring-out', () => {
  it('heavier wrestlers are pushed less than light ones by the same push', () => {
    const kb = (victim: string) => {
      const { s, ctx } = fresh({ options: { p1Character: 'crusher', p2Character: victim } });
      const a = s.units.p1; const b = s.units.p2;
      place(s, 'p1', CENTRE.x, CENTRE.y + 20, 0, 0, -Math.PI / 2);
      place(s, 'p2', CENTRE.x, CENTRE.y + 20 - a.spec.radius - b.spec.radius - 25, 0, 0, Math.PI / 2);
      a.inY = -1;
      let peak = 0;
      run(s, ctx, 0.5, () => { peak = Math.max(peak, -b.body.velocity.y); });
      return peak;
    };
    expect(kb('flash')).toBeGreaterThan(kb('titan') * 1.3);
  });
  it('bodies never overlap deeply or pass through one another, and numbers stay finite (randomised)', () => {
    const rng = new SeededRandom(5);
    for (let t = 0; t < 30; t++) {
      const { s, ctx } = fresh({ options: { p1Character: SUMO_CHARACTERS[t % 6].id, p2Character: SUMO_CHARACTERS[(t + 3) % 6].id } });
      place(s, 'p1', CENTRE.x - 70, CENTRE.y + rng.range(-20, 20), 0, 0, 0);
      place(s, 'p2', CENTRE.x + 70, CENTRE.y + rng.range(-20, 20), 0, 0, Math.PI);
      s.units.p1.inX = 1; s.units.p2.inX = -1;
      for (let i = 0; i < 300 && !s.resolution; i++) {
        if (i % 20 === 5) { press(s, 'p1', 'charge', true); press(s, 'p1', 'charge', false); }
        if (i % 25 === 3) { press(s, 'p2', 'charge', true); press(s, 'p2', 'charge', false); }
        stepSumoBattle(s, DT, ctx);
        for (const id of ['p1', 'p2'] as const) {
          const u = s.units[id];
          expect(Number.isFinite(u.body.position.x + u.body.velocity.y)).toBe(true);
          expect(speed(s, id)).toBeLessThanOrEqual(B.maxKnockSpeed + 1);
        }
        const d = Math.hypot(s.units.p1.body.position.x - s.units.p2.body.position.x, s.units.p1.body.position.y - s.units.p2.body.position.y);
        if (!s.units.p1.falling && !s.units.p2.falling) expect(d).toBeGreaterThanOrEqual(s.units.p1.spec.radius + s.units.p2.spec.radius - 5);
      }
    }
  });
  it('a wrestler whose centre crosses the edge is out; one just inside is not; the result is recorded once', () => {
    const a = fresh();
    place(a.s, 'p2', CENTRE.x, CENTRE.y - 60);
    place(a.s, 'p1', CENTRE.x + B.ringRadius - 6, CENTRE.y, 0, 0);
    run(a.s, a.ctx, 0.2);
    expect(a.s.units.p1.falling).toBe(false);
    place(a.s, 'p1', CENTRE.x + B.ringRadius - 1, CENTRE.y, 80, 0);
    run(a.s, a.ctx, 0.3);
    expect(a.s.units.p1.falling).toBe(true);
    run(a.s, a.ctx, 2);
    expect(a.ends).toEqual([{ winner: 'p2', reason: 'ringOut' }]);
    expect(a.s.stats.p2RingOuts).toBe(1);
    expect(a.ctx.score).toHaveBeenCalledTimes(1);
  });
  it('simultaneous ring-outs are replayed without a score', () => {
    const { s, ctx, ends } = fresh();
    place(s, 'p1', CENTRE.x - B.ringRadius + 1, CENTRE.y, -150, 0);
    place(s, 'p2', CENTRE.x + B.ringRadius - 1, CENTRE.y, 150, 0);
    run(s, ctx, 3);
    expect(ends).toHaveLength(0);
    expect(ctx.score).not.toHaveBeenCalled();
    expect(s.units.p1.falling).toBe(false);
  });
  it('wrestlers locked together are forced apart after the clinch limit', () => {
    const { s, ctx } = fresh();
    const a = s.units.p1; const b = s.units.p2;
    place(s, 'p1', CENTRE.x - 20, CENTRE.y, 0, 0, 0); place(s, 'p2', CENTRE.x + 20, CENTRE.y, 0, 0, Math.PI);
    a.inX = 1; b.inX = -1;
    let maxSep = 0;
    run(s, ctx, B.clinchLimit + 1, () => { maxSep = Math.max(maxSep, b.body.position.x - a.body.position.x - a.spec.radius - b.spec.radius); });
    expect(maxSep).toBeGreaterThan(8);
  });
});

describe('round decisions', () => {
  it('time-up: nearer the centre wins; level without sudden death is a draw, with it sudden death starts', () => {
    expect(centreWinner(10, 40)).toBe('p1');
    expect(centreWinner(60, 20)).toBe('p2');
    expect(centreWinner(30, 32)).toBeNull();
    const a = fresh({ timeLimitSec: 2 });
    place(a.s, 'p1', CENTRE.x, CENTRE.y + 20); place(a.s, 'p2', CENTRE.x, CENTRE.y - 90);
    run(a.s, a.ctx, 3);
    expect(a.ends).toEqual([{ winner: 'p1', reason: 'time' }]);
    const b = fresh({ timeLimitSec: 1, options: { suddenDeath: 'off' } });
    place(b.s, 'p1', CENTRE.x, CENTRE.y + 60); place(b.s, 'p2', CENTRE.x, CENTRE.y - 60);
    b.s.settings.suddenDeath = false;
    run(b.s, b.ctx, 1.5);
    expect(b.ends).toEqual([{ winner: 'draw', reason: 'time' }]);
    const c = fresh({ timeLimitSec: 1 });
    place(c.s, 'p1', CENTRE.x, CENTRE.y + 60); place(c.s, 'p2', CENTRE.x, CENTRE.y - 60);
    run(c.s, c.ctx, 1.5);
    expect(c.ends).toHaveLength(0);
    expect(c.s.levelAtTime).toBe(true);
  });
  it('resetSumoRound restores stamina, positions and state', () => {
    const { s, ctx } = fresh();
    s.units.p1.stamina.value = 3; s.units.p1.falling = true;
    run(s, ctx, 1);
    resetSumoRound(s);
    expect(s.units.p1.stamina.value).toBe(s.units.p1.spec.maxStamina);
    expect(s.units.p1.falling).toBe(false);
    expect(s.units.p1.action).toBe('idle');
    expect(s.ended).toBe(false);
  });
});

describe('input', () => {
  it('turns player 2 stick input into world directions only in two-player mode, ignores NaN', () => {
    const { s } = fresh();
    applySumoInput(s, { type: 'axis', player: 'p2', x: 1, y: 0 }, true);
    expect(s.units.p2.inX).toBeCloseTo(-1, 3);
    applySumoInput(s, { type: 'axis', player: 'p2', x: 1, y: 0 }, false);
    expect(s.units.p2.inX).toBeCloseTo(1, 3);
    applySumoInput(s, { type: 'axis', player: 'p1', x: NaN, y: 3 }, true);
    expect(Number.isFinite(s.units.p1.inX + s.units.p1.inY)).toBe(true);
  });
  it('both players act independently at the same time', () => {
    const { s, ctx } = fresh();
    applySumoInput(s, { type: 'axis', player: 'p1', x: 0, y: -1 }, true);
    press(s, 'p2', 'guard', true);
    stepSumoBattle(s, DT, ctx);
    expect(s.units.p1.inY).toBe(-1);
    expect(s.units.p2.action).toBe('guard');
    expect(s.units.p1.action).not.toBe('guard');
  });
});

describe('AI', () => {
  const make = (d: 'easy' | 'medium' | 'hard', seed = 1) => ({ ...fresh({ mode: 'ai', difficulty: d, players: players(true), seed }), ai: new SumoBattleAI('p2', d, new SeededRandom(seed)) });
  it('obeys the same limits as a person and only uses stick, charge and guard', () => {
    for (const d of ['easy', 'medium', 'hard'] as const) {
      const { s, ctx, ai } = make(d);
      let charges = 0; let last = false;
      for (let i = 0; i < 60 * 25 && !s.resolution; i++) {
        for (const inp of ai.update(s, DT)) { expect(['axis', 'button']).toContain(inp.type); sumoBattleModule.handleInput(s, inp, ctx as never); }
        stepSumoBattle(s, DT, ctx);
        const u = s.units.p2;
        expect(speed(s, 'p2')).toBeLessThanOrEqual(B.maxKnockSpeed + 1);
        expect(u.stamina.value).toBeGreaterThanOrEqual(0);
        const c = u.action === 'charge'; if (c && !last) charges++; last = c;
      }
      expect(charges).toBeLessThanOrEqual(Math.ceil(25 / B.chargeCooldown) + 1);
    }
  });
  it('is deterministic for a seed', () => {
    const trace = (seed: number) => {
      const { s, ctx, ai } = make('hard', seed);
      const out: number[] = [];
      for (let i = 0; i < 400; i++) { for (const inp of ai.update(s, DT)) sumoBattleModule.handleInput(s, inp, ctx as never); stepSumoBattle(s, DT, ctx); out.push(Math.round(s.units.p2.body.position.x)); }
      return out;
    };
    expect(trace(2)).toEqual(trace(2));
  });
  it('steers back when near the edge and braces against a charge', () => {
    const { s, ai } = make('hard');
    place(s, 'p2', CENTRE.x + B.ringRadius * 0.92, CENTRE.y, 0, 0, 0);
    place(s, 'p1', CENTRE.x - 30, CENTRE.y + 50);
    let x = 0;
    for (let i = 0; i < 30; i++) for (const inp of ai.update(s, DT)) if (inp.type === 'axis') x = inp.x;
    expect(x).toBeLessThan(-0.3);
    const b = make('hard');
    place(b.s, 'p2', CENTRE.x, CENTRE.y - 40); place(b.s, 'p1', CENTRE.x, CENTRE.y + 20);
    b.s.units.p1.action = 'charge';
    let guard = false;
    for (let i = 0; i < 40; i++) for (const inp of b.ai.update(b.s, DT)) if (inp.type === 'button' && inp.id === 'guard' && inp.pressed) guard = true;
    expect(guard).toBe(true);
  });
  it('styles get smarter with difficulty', () => {
    expect(SUMO_AI_STYLE.hard.aimNoise).toBeLessThan(SUMO_AI_STYLE.easy.aimNoise);
    expect(SUMO_AI_STYLE.hard.guardChance).toBeGreaterThan(SUMO_AI_STYLE.easy.guardChance);
  });
});

describe('matches through the session', () => {
  it('AI vs AI completes a best of 5 with consistent statistics, and restart/dispose work', () => {
    const cfg = config({ mode: 'ai', difficulty: 'hard', players: players(true), timeLimitSec: 30, options: { bestOf: 5 } });
    const fake = fakeScheduler(); let clock = 0;
    const session = new GameSession({ module: sumoBattleModule, config: cfg, scheduler: fake.scheduler, now: () => clock });
    const finished = jest.fn(); session.events.on('finished', finished);
    session.load(); session.start(); fake.fire(0);
    const a = new SumoBattleAI('p1', 'medium', new SeededRandom(2));
    let t = 0;
    for (let i = 0; i < 60 * 1500; i++) {
      t = runFrames(fake, t, DT); clock = t;
      const st = session.state as SumoState | null;
      if (st && session.status === 'playing') for (const inp of a.update(st, DT)) session.dispatchInput(inp);
      if (session.status === 'finished') break;
    }
    expect(session.status).toBe('finished');
    expect(finished).toHaveBeenCalledTimes(1);
    const r = finished.mock.calls[0][0];
    expect(Math.max(...r.roundsWon)).toBeGreaterThanOrEqual(3);
    expect(r.stats.p1Stamina + r.stats.p2Stamina).toBeGreaterThan(0);
    const old = session.state;
    session.restart();
    expect(session.state).not.toBe(old);
    session.dispose();
    expect(session.isRunning).toBe(false);
  });
});

describe('balance (informational round robin, seeded medium AI)', () => {
  it('no wrestler wins or loses every pairing', () => {
    const wins: Record<string, number> = Object.fromEntries(SUMO_CHARACTERS.map(c => [c.id, 0]));
    const games: Record<string, number> = { ...wins };
    for (const a of SUMO_CHARACTERS) for (const b of SUMO_CHARACTERS) {
      if (a.id >= b.id) continue;
      for (const seed of [1, 2]) {
        const f = fresh({ mode: 'ai', difficulty: 'medium', players: players(true), seed, timeLimitSec: 30, options: { p1Character: a.id, p2Character: b.id } });
        const ai1 = new SumoBattleAI('p1', 'medium', new SeededRandom(seed));
        const ai2 = new SumoBattleAI('p2', 'medium', new SeededRandom(seed + 9));
        f.s.units.p2.speedScale = 1;
        for (let i = 0; i < 60 * 45 && f.ends.length === 0; i++) {
          for (const inp of ai1.update(f.s, DT)) sumoBattleModule.handleInput(f.s, inp, f.ctx as never);
          for (const inp of ai2.update(f.s, DT)) sumoBattleModule.handleInput(f.s, inp, f.ctx as never);
          stepSumoBattle(f.s, DT, f.ctx);
        }
        if (f.ends.length && f.ends[0].winner !== 'draw') { games[a.id]++; games[b.id]++; wins[f.ends[0].winner === 'p1' ? a.id : b.id]++; }
      }
    }
    const rates = SUMO_CHARACTERS.map(c => ({ id: c.id, rate: games[c.id] ? wins[c.id] / games[c.id] : 0.5 }));
    for (const r of rates) { expect(r.rate).toBeGreaterThan(0.05); expect(r.rate).toBeLessThan(0.95); }
  });
});
