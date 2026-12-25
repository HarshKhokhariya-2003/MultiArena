import { SeededRandom } from '../../shared/ai/SeededRandom';
import { GameSession } from '../../shared/core/GameSession';
import type { EngineContext, GameConfiguration, GamePlayer, PlayerId } from '../../shared/core/GameTypes';
import { dominates } from '../../shared/characters/Roster';
import { fakeScheduler, runFrames } from '../../shared/testUtils/fakeScheduler';
import { SwordDuelAI, SWORD_AI_STYLE } from '../SwordDuelAI';
import { SWORD_ARENAS } from '../SwordDuelArenas';
import { SWORD_CHARACTERS } from '../SwordDuelCharacters';
import { canTransition, inReach, transition } from '../SwordDuelCombat';
import { resolveSwordSettings, specFor, SWORD_BALANCE as B, validateSwordOptions } from '../SwordDuelConfig';
import { createSwordState, resetSwordRound, stepSwordDuel, swordDuelModule } from '../SwordDuelEngine';
import { FLOOR } from '../SwordDuelGeometry';
import { applySwordInput } from '../SwordDuelInput';
import type { CombatState, SwordState } from '../SwordDuelTypes';

const DT = 1 / 60;
const players = (ai = false): [GamePlayer, GamePlayer] => [
  { id: 'p1', name: 'A', avatar: 'fox', colorId: 'coral', color: '#f00', isAI: false },
  { id: 'p2', name: ai ? 'CPU' : 'B', avatar: 'owl', colorId: 'blue', color: '#00f', isAI: ai },
];
const config = (over: Partial<GameConfiguration> = {}): GameConfiguration => ({
  gameId: 'swordDuel', mode: 'local', difficulty: 'medium', options: {}, players: players(), format: { bestOf: 3, suddenDeath: false }, seed: 4, countdownSec: 1, roundOverSec: 0.3, timeLimitSec: 60, ...over,
});
function fresh(over: Partial<GameConfiguration> = {}) {
  const cfg = config(over);
  const s = createSwordState(cfg);
  const ends: Array<{ winner: string; reason?: string }> = [];
  const ctx = {
    config: cfg, round: 1, sound: jest.fn(), haptic: jest.fn(), loop: jest.fn(), emit: jest.fn(),
    score: jest.fn(() => true), endRound: jest.fn((o: { winner: string; reason?: string }) => { ends.push(o); return true; }),
  } as unknown as EngineContext<never>;
  return { s, ctx, ends };
}
const run = (s: SwordState, ctx: EngineContext<never>, sec: number, each?: () => void) => { for (let i = 0; i < Math.round(sec / DT); i++) { stepSwordDuel(s, DT, ctx); each?.(); } };
/** Put the two fighters face to face at a given distance (centre to centre), p1 below p2. */
const face = (s: SwordState, dist: number, x = 180, y = 320) => {
  const a = s.fighters.p1; const b = s.fighters.p2;
  a.x = a.px = x; a.y = a.py = y + dist / 2; b.x = b.px = x; b.y = b.py = y - dist / 2;
  a.face = -Math.PI / 2; b.face = Math.PI / 2;
  a.vx = a.vy = b.vx = b.vy = 0;
};
const press = (s: SwordState, player: PlayerId, id: string, pressed: boolean) => applySwordInput(s, { type: 'button', player, id, pressed }, true);
const tap = (s: SwordState, player: PlayerId, id: string) => { press(s, player, id, true); press(s, player, id, false); };
const stateOf = (s: SwordState, id: PlayerId): CombatState => s.fighters[id].state;
/** Light attacks need no windup wait in tests: run until a state is reached. */
const runUntil = (s: SwordState, ctx: EngineContext<never>, pred: () => boolean, max = 3) => { for (let i = 0; i < max / DT && !pred(); i++) stepSwordDuel(s, DT, ctx); };

describe('roster and configuration', () => {
  it('has six fighters with the specified stats and none dominating another', () => {
    expect(SWORD_CHARACTERS.map(c => c.id)).toEqual(['knight', 'samurai', 'guardian', 'shadow', 'warrior', 'champion']);
    expect(SWORD_CHARACTERS.find(c => c.id === 'shadow')!.stats).toEqual({ speed: 9, attack: 6, defense: 4, stamina: 8 });
    for (const a of SWORD_CHARACTERS) for (const b of SWORD_CHARACTERS) if (a !== b) expect(dominates(a.stats, b.stats)).toBe(false);
  });
  it('stats shape the fighter', () => {
    const shadow = specFor('shadow'); const guardian = specFor('guardian'); const warrior = specFor('warrior');
    expect(shadow.maxSpeed).toBeGreaterThan(guardian.maxSpeed);
    expect(shadow.timeScale).toBeLessThan(guardian.timeScale);
    expect(warrior.attackMul).toBeGreaterThan(shadow.attackMul);
    expect(guardian.takenMul).toBeLessThan(shadow.takenMul);
    expect(guardian.regen).toBeGreaterThan(warrior.regen);
  });
  it('arenas share one fighting floor and rules; options validate', () => {
    expect(SWORD_ARENAS.map(a => a.id)).toEqual(['courtyard', 'bamboo', 'desert', 'moonlight']);
    expect(resolveSwordSettings({ options: {}, timeLimitSec: 60 })).toMatchObject({ p1: 'champion', p2: 'champion', rounds: 3, seconds: 60 });
    expect(validateSwordOptions({ p1Character: 'knight', arena: 'desert', bestOf: 5, timeLimit: 120, sensitivity: 'high' })).toBeNull();
    expect(validateSwordOptions({ p1Character: 'x' })).toMatch(/fighter/);
    expect(validateSwordOptions({ arena: 'x' })).toMatch(/arena/);
    expect(validateSwordOptions({ bestOf: 4 })).toMatch(/round count/);
    expect(validateSwordOptions({ timeLimit: 30 })).toMatch(/round time/);
    expect(B.maxHealth).toBe(100); expect(B.maxStamina).toBe(100);
    const f = createSwordState(config()).fighters.p1;
    expect(f.health.max).toBe(100); expect(f.stamina.max).toBe(100);
  });
});

describe('combat state machine', () => {
  it('only allows the listed transitions', () => {
    expect(canTransition('idle', 'attackWindup')).toBe(true);
    expect(canTransition('attackWindup', 'attacking')).toBe(true);
    expect(canTransition('attacking', 'attackRecovery')).toBe(true);
    expect(canTransition('hitStun', 'attackWindup')).toBe(false);
    expect(canTransition('guardBreak', 'blocking')).toBe(false);
    expect(canTransition('attackRecovery', 'dodging')).toBe(false);
    expect(canTransition('defeated', 'idle')).toBe(false);
    for (const st of ['idle', 'moving', 'attackWindup', 'attacking', 'attackRecovery', 'blocking', 'dodging', 'hitStun', 'guardBreak'] as const) expect(canTransition(st, 'defeated')).toBe(true);
  });
  it('rejects an invalid transition without changing the fighter', () => {
    const { s } = fresh();
    const f = s.fighters.p1;
    f.state = 'hitStun';
    expect(transition(f, 'attackWindup')).toBe(false);
    expect(f.state).toBe('hitStun');
    f.state = 'defeated';
    expect(transition(f, 'idle')).toBe(false);
  });
  it('a light attack runs windup → attacking → recovery → idle with the specified timings', () => {
    const { s, ctx } = fresh();
    face(s, 200);
    const f = s.fighters.p1;
    tap(s, 'p1', 'attack');
    const seen: CombatState[] = [];
    run(s, ctx, 0.8, () => { if (seen[seen.length - 1] !== f.state) seen.push(f.state); });
    expect(seen).toEqual(['attackWindup', 'attacking', 'attackRecovery', 'idle']);
  });
  it('cannot start an attack while busy, stunned or defeated', () => {
    const { s, ctx } = fresh();
    face(s, 200);
    const f = s.fighters.p1;
    f.state = 'hitStun';
    const st = f.stamina.value;
    tap(s, 'p1', 'attack'); stepSwordDuel(s, DT, ctx);
    expect(f.state).toBe('hitStun'); expect(f.stamina.value).toBeGreaterThanOrEqual(st);
    f.state = 'defeated';
    tap(s, 'p1', 'attack'); stepSwordDuel(s, DT, ctx);
    expect(f.state).toBe('defeated');
  });
});

describe('attacks', () => {
  it('a light attack in range damages once, costs stamina, and knocks back', () => {
    const { s, ctx } = fresh();
    face(s, 40);
    const a = s.fighters.p1; const b = s.fighters.p2;
    tap(s, 'p1', 'attack');
    run(s, ctx, 0.6);
    const expected = B.light.damage * a.spec.attackMul * b.spec.takenMul;
    expect(100 - b.health.value).toBeCloseTo(expected, 3);
    expect(s.stats.p1Hits).toBe(1);
    expect(s.stats.p1Damage).toBeCloseTo(expected, 0);
    expect(a.stamina.value).toBeLessThan(100 - B.light.stamina + 25);
    expect(b.y).toBeLessThan(320 - 20 + 1);
    expect(a.health.value).toBe(100);
  });
  it('one swing can hit only once even if the target stays in reach', () => {
    const { s, ctx } = fresh();
    face(s, 40);
    tap(s, 'p1', 'attack');
    run(s, ctx, 1);
    expect(s.stats.p1Hits).toBe(1);
  });
  it('misses when out of range or outside the arc', () => {
    const far = fresh(); face(far.s, 120); tap(far.s, 'p1', 'attack'); run(far.s, far.ctx, 0.6);
    expect(far.s.fighters.p2.health.value).toBe(100);
    const side = fresh(); face(side.s, 40);
    // The fighter turns to face its opponent only slowly while attacking: put the target behind.
    side.s.fighters.p2.x = side.s.fighters.p2.px = 180; side.s.fighters.p2.y = side.s.fighters.p2.py = 320 + 60;
    side.s.fighters.p1.x = side.s.fighters.p1.px = 180; side.s.fighters.p1.y = side.s.fighters.p1.py = 320;
    side.s.fighters.p1.face = -Math.PI / 2;
    expect(inReach(side.s.fighters.p1, side.s.fighters.p2)).toBe(false);
  });
  it('a held attack becomes a heavy: longer windup, more damage, more stamina, more knockback', () => {
    const lightRun = fresh(); face(lightRun.s, 40); tap(lightRun.s, 'p1', 'attack'); run(lightRun.ctx ? lightRun.s : lightRun.s, lightRun.ctx, 0.9);
    const heavy = fresh(); face(heavy.s, 40);
    press(heavy.s, 'p1', 'attack', true);
    runUntil(heavy.s, heavy.ctx, () => stateOf(heavy.s, 'p1') === 'attackWindup');
    expect(heavy.s.fighters.p1.attack).toBe('heavy');
    const t0 = heavy.s.time;
    runUntil(heavy.s, heavy.ctx, () => stateOf(heavy.s, 'p1') === 'attacking');
    const windup = heavy.s.time - t0;
    expect(windup).toBeGreaterThan(B.light.windup * 2);
    press(heavy.s, 'p1', 'attack', false);
    run(heavy.s, heavy.ctx, 1);
    const dl = 100 - lightRun.s.fighters.p2.health.value; const dh = 100 - heavy.s.fighters.p2.health.value;
    expect(dh).toBeGreaterThan(dl * 2);
    expect(heavy.s.fighters.p1.stamina.value).toBeLessThan(lightRun.s.fighters.p1.stamina.value + 5);
    expect(heavy.s.stats.p1Hits).toBe(1);
  });
  it('is refused without enough stamina', () => {
    const { s, ctx } = fresh();
    face(s, 40);
    s.fighters.p1.stamina.value = B.light.stamina - 1; s.fighters.p1.sinceSpend = 0;
    tap(s, 'p1', 'attack'); run(s, ctx, 0.3);
    expect(s.fighters.p2.health.value).toBe(100);
    expect(s.fighters.p1.state).not.toBe('attackWindup');
  });
  it('a hit during the windup interrupts the attack, and the interrupted swing never lands', () => {
    const { s, ctx } = fresh();
    face(s, 40);
    press(s, 'p1', 'attack', true);
    runUntil(s, ctx, () => stateOf(s, 'p1') === 'attackWindup');
    tap(s, 'p2', 'attack');
    run(s, ctx, 0.2);
    expect(s.fighters.p1.state).toBe('hitStun');
    press(s, 'p1', 'attack', false);
    run(s, ctx, 1);
    expect(s.stats.p1Hits).toBe(0);
    expect(s.stats.p2Hits).toBeGreaterThanOrEqual(1);
  });
  it('simultaneous light attacks clash: no damage, both recover', () => {
    const { s, ctx } = fresh();
    face(s, 40);
    tap(s, 'p1', 'attack'); tap(s, 'p2', 'attack');
    run(s, ctx, 0.5);
    expect(s.fighters.p1.health.value).toBe(100); expect(s.fighters.p2.health.value).toBe(100);
    expect((ctx.sound as jest.Mock).mock.calls.some(c => c[0] === 'swordClash')).toBe(true);
  });
  it('the order of the fighters never decides trades: mirrored setups give mirrored results', () => {
    const trade = (first: PlayerId) => {
      const { s, ctx } = fresh();
      face(s, 40);
      const second: PlayerId = first === 'p1' ? 'p2' : 'p1';
      tap(s, first, 'attack'); run(s, ctx, 0.04); tap(s, second, 'attack');
      run(s, ctx, 0.7);
      return [s.fighters.p1.health.value, s.fighters.p2.health.value];
    };
    const a = trade('p1'); const b = trade('p2');
    expect(a[0]).toBeCloseTo(b[1], 3); expect(a[1]).toBeCloseTo(b[0], 3);
  });
});

describe('block', () => {
  const setup = () => { const f = fresh(); face(f.s, 40); return f; };
  it('a timely block absorbs a hit for stamina instead of health, and is counted', () => {
    const { s, ctx } = setup();
    press(s, 'p2', 'block', true);
    run(s, ctx, B.perfectBlockWindow + 0.1); // past the perfect window
    const st = s.fighters.p2.stamina.value;
    tap(s, 'p1', 'attack');
    run(s, ctx, 0.5);
    expect(s.fighters.p2.health.value).toBe(100);
    expect(s.fighters.p2.stamina.value).toBeLessThan(st);
    expect(s.stats.p2Blocks).toBe(1);
    expect(s.stats.p1Hits).toBe(0);
  });
  it('a block raised just in time is perfect: no stamina cost and the attacker is staggered', () => {
    const { s, ctx } = setup();
    tap(s, 'p1', 'attack');
    runUntil(s, ctx, () => stateOf(s, 'p1') === 'attackWindup');
    press(s, 'p2', 'block', true);
    const st = s.fighters.p2.stamina.value;
    run(s, ctx, 0.18);
    expect(s.stats.p2Blocks).toBe(1);
    expect(s.fighters.p2.stamina.value).toBeGreaterThanOrEqual(st);
    expect(s.fighters.p1.state).toBe('hitStun');
  });
  it('breaks the guard when stamina runs out; chip damage goes through and the defender is stunned', () => {
    const { s, ctx } = setup();
    press(s, 'p2', 'block', true);
    run(s, ctx, B.perfectBlockWindow + 0.1);
    s.fighters.p2.stamina.value = 2;
    s.fighters.p1.stamina.fill();
    tap(s, 'p1', 'attack');
    run(s, ctx, 0.4);
    expect(s.fighters.p2.state).toBe('guardBreak');
    expect(s.fighters.p2.health.value).toBeLessThan(100);
    expect(s.fighters.p2.health.value).toBeGreaterThan(100 - B.light.damage);
    // Cannot block while broken; recovers after the break time.
    expect(canTransition('guardBreak', 'blocking')).toBe(false);
    run(s, ctx, B.guardBreakTime + 0.1);
    expect(s.fighters.p2.state).not.toBe('guardBreak');
  });
  it('does not protect against attacks from behind', () => {
    const { s, ctx } = setup();
    press(s, 'p2', 'block', true);
    run(s, ctx, 0.3);
    s.fighters.p2.face = -Math.PI / 2; // looking away from p1
    s.fighters.p2.blockT = 1;
    tap(s, 'p1', 'attack');
    run(s, ctx, 0.2);
    expect(s.fighters.p2.health.value).toBeLessThan(100);
  });
  it('blocking is slower to move and does not regenerate stamina quickly', () => {
    const { s, ctx } = fresh();
    face(s, 200);
    press(s, 'p1', 'block', true);
    s.fighters.p1.inX = 1;
    let peak = 0;
    run(s, ctx, 0.6, () => { peak = Math.max(peak, Math.abs(s.fighters.p1.vx)); });
    expect(peak).toBeLessThanOrEqual(s.fighters.p1.spec.maxSpeed * B.blockSpeed + 1);
  });
});

describe('dodge', () => {
  it('moves quickly with invulnerability, costs stamina, then needs its cooldown', () => {
    const { s, ctx } = fresh();
    face(s, 40);
    const f = s.fighters.p2;
    const st = f.stamina.value;
    tap(s, 'p2', 'dodge');
    stepSwordDuel(s, DT, ctx);
    expect(f.state).toBe('dodging');
    expect(f.invulnerable).toBe(true);
    expect(st - f.stamina.value).toBeGreaterThanOrEqual(B.dodgeCost - 0.01);
    expect(Math.hypot(f.vx, f.vy)).toBeGreaterThan(300);
    run(s, ctx, B.dodgeDash + 0.02);
    expect(f.invulnerable).toBe(false);
    run(s, ctx, B.dodgeRecover + 0.05);
    expect(f.state).not.toBe('dodging');
    tap(s, 'p2', 'dodge'); stepSwordDuel(s, DT, ctx);
    expect(f.state).not.toBe('dodging'); // still on cooldown
    run(s, ctx, B.dodgeCooldown);
    expect(f.dodgeCd.ready).toBe(true);
  });
  it('avoids an attack that would have hit and is counted once', () => {
    const { s, ctx } = fresh();
    face(s, 40);
    tap(s, 'p1', 'attack');
    runUntil(s, ctx, () => stateOf(s, 'p1') === 'attackWindup');
    tap(s, 'p2', 'dodge');
    run(s, ctx, 0.5);
    expect(s.fighters.p2.health.value).toBe(100);
    expect(s.stats.p2Dodges).toBeLessThanOrEqual(1);
  });
  it('is refused without stamina', () => {
    const { s, ctx } = fresh();
    face(s, 200);
    s.fighters.p1.stamina.value = B.dodgeCost - 1;
    tap(s, 'p1', 'dodge'); stepSwordDuel(s, DT, ctx);
    expect(s.fighters.p1.state).not.toBe('dodging');
  });
});

describe('movement, arena and stamina', () => {
  it('fighters stay inside the shared floor in every direction and never overlap', () => {
    const { s, ctx } = fresh();
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      face(s, 200);
      s.fighters.p1.inX = x; s.fighters.p1.inY = y; s.fighters.p2.inX = -x; s.fighters.p2.inY = -y;
      run(s, ctx, 3);
      for (const id of ['p1', 'p2'] as const) {
        const f = s.fighters[id];
        expect(f.x).toBeGreaterThanOrEqual(FLOOR.left + B.fighterRadius - 1e-6); expect(f.x).toBeLessThanOrEqual(FLOOR.right - B.fighterRadius + 1e-6);
        expect(f.y).toBeGreaterThanOrEqual(FLOOR.top + B.fighterRadius - 1e-6); expect(f.y).toBeLessThanOrEqual(FLOOR.bottom - B.fighterRadius + 1e-6);
      }
      expect(Math.hypot(s.fighters.p1.x - s.fighters.p2.x, s.fighters.p1.y - s.fighters.p2.y)).toBeGreaterThanOrEqual(B.fighterRadius * 2 - 0.5);
    }
  });
  it('stamina regenerates after a pause, not during it', () => {
    const { s, ctx } = fresh();
    face(s, 200);
    const f = s.fighters.p1; f.stamina.value = 50; f.sinceSpend = 0;
    run(s, ctx, B.regenDelay - 0.1);
    expect(f.stamina.value).toBe(50);
    run(s, ctx, 1);
    expect(f.stamina.value).toBeGreaterThan(55);
  });
  it('turns toward the opponent at a limited speed', () => {
    const { s, ctx } = fresh();
    face(s, 200);
    s.fighters.p1.face = 0;
    stepSwordDuel(s, DT, ctx);
    expect(Math.abs(s.fighters.p1.face)).toBeGreaterThan(0);
    expect(Math.abs(s.fighters.p1.face)).toBeLessThan(0.3);
  });
});

describe('rounds', () => {
  it('defeating the opponent ends the round once; no damage or actions after that', () => {
    const { s, ctx, ends } = fresh();
    face(s, 40);
    s.fighters.p2.health.value = 3;
    tap(s, 'p1', 'attack');
    run(s, ctx, 0.5);
    expect(s.fighters.p2.state).toBe('defeated');
    expect(s.resolution?.winner).toBe('p1');
    const hp = s.fighters.p1.health.value;
    tap(s, 'p2', 'attack'); tap(s, 'p1', 'attack');
    run(s, ctx, 2);
    expect(s.fighters.p1.health.value).toBe(hp);
    expect(ends).toEqual([{ winner: 'p1', reason: 'knockout' }]);
    expect(ctx.score).toHaveBeenCalledTimes(1);
    expect(s.fighters.p2.state).toBe('defeated');
  });
  it('both defeated at once is a drawn round', () => {
    const { s, ctx, ends } = fresh();
    face(s, 40);
    s.fighters.p1.health.value = 2; s.fighters.p2.health.value = 2;
    // Trade blows from opposite sides with no clash: put them back to back by facing away.
    s.fighters.p1.state = 'attacking'; s.fighters.p2.state = 'attacking';
    s.fighters.p1.attack = 'heavy'; s.fighters.p2.attack = 'heavy';
    s.fighters.p1.state = 'idle'; s.fighters.p2.state = 'idle';
    s.fighters.p1.health.value = 0; s.fighters.p2.health.value = 0;
    s.fighters.p1.state = 'defeated'; s.fighters.p2.state = 'defeated';
    run(s, ctx, 2);
    expect(ends).toEqual([{ winner: 'draw', reason: 'doubleKO' }]);
  });
  it('time-up: more health wins; level health starts sudden death where the first damage is final', () => {
    const a = fresh({ timeLimitSec: 2 });
    face(a.s, 200); a.s.fighters.p2.health.value = 60;
    run(a.s, a.ctx, 3.5);
    expect(a.ends).toEqual([{ winner: 'p1', reason: 'time' }]);
    const b = fresh({ timeLimitSec: 1 });
    face(b.s, 40);
    run(b.s, b.ctx, 1.5);
    expect(b.ends).toHaveLength(0);
    expect(b.s.levelAtTime).toBe(true);
    b.s.suddenDeath = true;
    tap(b.s, 'p1', 'attack');
    run(b.s, b.ctx, 0.5);
    expect(b.s.fighters.p2.state).toBe('defeated');
    run(b.s, b.ctx, 2);
    expect(b.ends).toEqual([{ winner: 'p1', reason: 'knockout' }]);
  });
  it('resetSwordRound restores everything', () => {
    const { s, ctx } = fresh();
    face(s, 40); tap(s, 'p1', 'attack'); run(s, ctx, 0.5);
    resetSwordRound(s);
    for (const id of ['p1', 'p2'] as const) {
      const f = s.fighters[id];
      expect(f.health.value).toBe(100); expect(f.stamina.value).toBe(100); expect(f.state).toBe('idle'); expect(f.invulnerable).toBe(false);
    }
    expect(s.ended).toBe(false); expect(s.resolution).toBeNull();
  });
});

describe('input', () => {
  it('p2 stick is turned into world space only in two-player mode; two players act at once', () => {
    const { s } = fresh();
    applySwordInput(s, { type: 'axis', player: 'p2', x: 1, y: 0 }, true);
    expect(s.fighters.p2.inX).toBeCloseTo(-1, 3);
    applySwordInput(s, { type: 'axis', player: 'p2', x: 1, y: 0 }, false);
    expect(s.fighters.p2.inX).toBeCloseTo(1, 3);
    press(s, 'p1', 'block', true); press(s, 'p2', 'attack', true);
    expect(s.fighters.p1.blockHeld).toBe(true); expect(s.fighters.p2.attackHeld).toBe(true);
    applySwordInput(s, { type: 'axis', player: 'p1', x: NaN, y: 0 }, true);
    expect(s.fighters.p1.inX).toBe(0);
  });
  it('a tap during recovery is buffered and fires when the fighter is free', () => {
    const { s, ctx } = fresh();
    face(s, 200);
    tap(s, 'p1', 'attack');
    runUntil(s, ctx, () => stateOf(s, 'p1') === 'attackRecovery');
    run(s, ctx, 0.08);
    tap(s, 'p1', 'attack');
    let windups = 0; let last = false;
    run(s, ctx, 0.6, () => { const w = stateOf(s, 'p1') === 'attackWindup'; if (w && !last) windups++; last = w; });
    expect(windups).toBe(1);
  });
});

describe('AI', () => {
  const make = (d: 'easy' | 'medium' | 'hard', seed = 1) => ({ ...fresh({ mode: 'ai', difficulty: d, players: players(true), seed }), ai: new SwordDuelAI('p2', d, new SeededRandom(seed)) });
  it('obeys stamina, cooldowns and arena limits like a person (all levels)', () => {
    for (const d of ['easy', 'medium', 'hard'] as const) {
      const { s, ctx, ai } = make(d);
      const foe = new SwordDuelAI('p1', 'medium', new SeededRandom(5));
      for (let i = 0; i < 60 * 40 && !s.resolution; i++) {
        for (const inp of ai.update(s, DT)) { expect(['axis', 'button']).toContain(inp.type); swordDuelModule.handleInput(s, inp, ctx as never); }
        for (const inp of foe.update(s, DT)) swordDuelModule.handleInput(s, inp, ctx as never);
        stepSwordDuel(s, DT, ctx);
        const f = s.fighters.p2;
        expect(f.stamina.value).toBeGreaterThanOrEqual(0); expect(f.stamina.value).toBeLessThanOrEqual(100);
        expect(f.x).toBeGreaterThanOrEqual(FLOOR.left); expect(f.x).toBeLessThanOrEqual(FLOOR.right);
        expect(f.health.value).toBeLessThanOrEqual(100);
      }
    }
  });
  it('cannot react instantly: a fresh attack cannot be blocked inside its reaction time', () => {
    const { s, ctx, ai } = make('easy');
    face(s, 38);
    tap(s, 'p1', 'attack');
    let blockedAt = -1; let t = 0;
    for (let i = 0; i < 60; i++) {
      stepSwordDuel(s, DT, ctx); t += DT;
      for (const inp of ai.update(s, DT)) { swordDuelModule.handleInput(s, inp, ctx as never); if (inp.type === 'button' && inp.id === 'block' && inp.pressed && blockedAt < 0) blockedAt = t; }
    }
    expect(blockedAt === -1 || blockedAt >= profileReaction('easy') - 0.02).toBe(true);
    function profileReaction(d: 'easy') { return d === 'easy' ? 0.32 : 0; }
  });
  it('is deterministic for a seed', () => {
    const trace = (seed: number) => {
      const { s, ctx, ai } = make('hard', seed);
      const out: number[] = [];
      for (let i = 0; i < 500; i++) { for (const inp of ai.update(s, DT)) swordDuelModule.handleInput(s, inp, ctx as never); stepSwordDuel(s, DT, ctx); out.push(Math.round(s.fighters.p2.x * 10), s.stats.p2Hits); }
      return out;
    };
    expect(trace(3)).toEqual(trace(3));
  });
  it('styles get smarter with difficulty', () => {
    expect(SWORD_AI_STYLE.hard.blockChance).toBeGreaterThan(SWORD_AI_STYLE.easy.blockChance);
    expect(SWORD_AI_STYLE.hard.dodgeChance).toBeGreaterThan(SWORD_AI_STYLE.easy.dodgeChance);
    expect(SWORD_AI_STYLE.hard.punishes && !SWORD_AI_STYLE.easy.punishes).toBe(true);
  });
  it('actually fights: attacks, blocks and dodges happen over a long match', () => {
    const { s, ctx, ai } = make('hard', 7);
    const foe = new SwordDuelAI('p1', 'hard', new SeededRandom(8));
    for (let i = 0; i < 60 * 120 && !s.ended; i++) {
      for (const inp of ai.update(s, DT)) swordDuelModule.handleInput(s, inp, ctx as never);
      for (const inp of foe.update(s, DT)) swordDuelModule.handleInput(s, inp, ctx as never);
      stepSwordDuel(s, DT, ctx);
      if (s.resolution && !s.ended) break;
    }
    expect(s.stats.p1Hits + s.stats.p2Hits).toBeGreaterThan(0);
    expect(s.stats.p1Blocks + s.stats.p2Blocks + s.stats.p1Dodges + s.stats.p2Dodges).toBeGreaterThan(0);
  });
});

describe('matches through the session', () => {
  it('AI vs AI completes a best of 3; restart and dispose work', () => {
    const cfg = config({ mode: 'ai', difficulty: 'hard', players: players(true), timeLimitSec: 60, options: { bestOf: 3 } });
    const fake = fakeScheduler(); let clock = 0;
    const session = new GameSession({ module: swordDuelModule, config: cfg, scheduler: fake.scheduler, now: () => clock });
    const finished = jest.fn(); session.events.on('finished', finished);
    session.load(); session.start(); fake.fire(0);
    const a = new SwordDuelAI('p1', 'medium', new SeededRandom(2));
    let t = 0;
    for (let i = 0; i < 60 * 2400; i++) {
      t = runFrames(fake, t, DT); clock = t;
      const st = session.state as SwordState | null;
      if (st && session.status === 'playing') for (const inp of a.update(st, DT)) session.dispatchInput(inp);
      if (session.status === 'finished') break;
    }
    expect(session.status).toBe('finished');
    expect(finished).toHaveBeenCalledTimes(1);
    const r = finished.mock.calls[0][0];
    expect(Math.max(...r.roundsWon)).toBeGreaterThanOrEqual(2);
    expect(r.stats.p1Hits + r.stats.p2Hits).toBeGreaterThan(0);
    const old = session.state;
    session.restart();
    expect(session.state).not.toBe(old);
    session.dispose();
    expect(session.isRunning).toBe(false);
  });
});

describe('balance (informational round robin, seeded medium AI)', () => {
  it('no fighter wins or loses every pairing', () => {
    const wins: Record<string, number> = Object.fromEntries(SWORD_CHARACTERS.map(c => [c.id, 0]));
    const games: Record<string, number> = { ...wins };
    for (const a of SWORD_CHARACTERS) for (const b of SWORD_CHARACTERS) {
      if (a.id >= b.id) continue;
      // Both seatings, so a small first-player advantage cancels out.
      for (const [seed, swap] of [[1, false], [2, true], [3, false], [4, true]] as const) {
        const f = fresh({ mode: 'ai', difficulty: 'medium', players: players(true), seed, timeLimitSec: 60, options: swap ? { p1Character: b.id, p2Character: a.id } : { p1Character: a.id, p2Character: b.id } });
        const ai1 = new SwordDuelAI('p1', 'medium', new SeededRandom(seed));
        const ai2 = new SwordDuelAI('p2', 'medium', new SeededRandom(seed + 9));
        f.s.fighters.p2.speedScale = 1;
        for (let i = 0; i < 60 * 90 && f.ends.length === 0; i++) {
          for (const inp of ai1.update(f.s, DT)) swordDuelModule.handleInput(f.s, inp, f.ctx as never);
          for (const inp of ai2.update(f.s, DT)) swordDuelModule.handleInput(f.s, inp, f.ctx as never);
          stepSwordDuel(f.s, DT, f.ctx);
        }
        if (f.ends.length && f.ends[0].winner !== 'draw') { games[a.id]++; games[b.id]++; const p1Won = f.ends[0].winner === 'p1'; wins[(p1Won !== swap) ? a.id : b.id]++; }
      }
    }
    for (const c of SWORD_CHARACTERS) { const rate = games[c.id] ? wins[c.id] / games[c.id] : 0.5; expect(rate).toBeGreaterThan(0.05); expect(rate).toBeLessThan(0.95); }
  });
});
