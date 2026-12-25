import { SeededRandom } from '../../shared/ai/SeededRandom';
import { GameSession } from '../../shared/core/GameSession';
import type { EngineContext, GameConfiguration, GamePlayer, PlayerId } from '../../shared/core/GameTypes';
import { fakeScheduler, runFrames } from '../../shared/testUtils/fakeScheduler';
import { AIR_HOCKEY_AI_STYLE, AirHockeyAI, MODE_TIMEOUT } from '../AirHockeyAI';
import { DEFAULT_AIR_HOCKEY_PHYSICS, resolveAirHockeySettings, validateAirHockeyOptions } from '../AirHockeyConfig';
import { airHockeyModule, createAirHockeyState, placePuckForServe, stepAirHockey } from '../AirHockeyEngine';
import { ARENA, BOTTOM_Y, CENTER_X, CORNER, MID_Y, TOP_Y } from '../AirHockeyGeometry';
import { applyStrikerInput } from '../AirHockeyInput';
import { clampStriker, detectGoal, leftTableIllegally, postsFor, strikerPuckResponse, unstickPuck } from '../AirHockeyPhysics';
import { AIR_HOCKEY_THEMES, contrastRatio } from '../AirHockeyThemes';
import type { AirHockeyState } from '../AirHockeyTypes';

const P = DEFAULT_AIR_HOCKEY_PHYSICS;
const DT = 1 / 60;
const players = (ai: boolean): [GamePlayer, GamePlayer] => [
  { id: 'p1', name: 'A', avatar: 'fox', colorId: 'coral', color: '#f00', isAI: false },
  { id: 'p2', name: ai ? 'Computer' : 'B', avatar: 'owl', colorId: 'blue', color: '#00f', isAI: ai },
];
const config = (over: Partial<GameConfiguration> = {}): GameConfiguration => ({
  gameId: 'airHockey', mode: 'local', difficulty: 'medium', options: {}, players: players(false), format: { bestOf: 1, suddenDeath: false }, seed: 21, countdownSec: 1, roundOverSec: 0.3, ...over,
});

function makeCtx(cfg: GameConfiguration, rng: SeededRandom) {
  const scores: Record<string, number> = {};
  const ids = new Set<string>();
  const ctx = {
    config: cfg, rng, input: undefined as never, time: 0, round: 1, emit: jest.fn(), endRound: jest.fn(), feedback: jest.fn(), sound: jest.fn(), haptic: jest.fn(),
    score: jest.fn((p: PlayerId, n = 1, id?: string) => { if (id) { if (ids.has(id)) return false; ids.add(id); } scores[p] = (scores[p] ?? 0) + n; return true; }),
  } as unknown as EngineContext<never>;
  return { ctx, scores };
}

function fresh(over: Partial<GameConfiguration> = {}) {
  const cfg = config(over);
  const rng = new SeededRandom(cfg.seed);
  const s = createAirHockeyState(cfg, rng);
  return { s, rng, ...makeCtx(cfg, rng) };
}

/** Put the puck in play. */
function putPuck(s: AirHockeyState, x: number, y: number, vx = 0, vy = 0) {
  s.phase = 'live';
  s.puck.enabled = true;
  s.puck.position.x = s.puck.prevPosition.x = x;
  s.puck.position.y = s.puck.prevPosition.y = y;
  s.puck.velocity.x = vx;
  s.puck.velocity.y = vy;
}
const run = (s: AirHockeyState, ctx: EngineContext<never>, seconds: number, each?: () => void) => {
  for (let i = 0; i < Math.round(seconds / DT); i++) { stepAirHockey(s, DT, ctx); each?.(); }
};
const speed = (s: AirHockeyState) => Math.hypot(s.puck.velocity.x, s.puck.velocity.y);
const setStriker = (s: AirHockeyState, id: PlayerId, x: number, y: number) => {
  const st = s.strikers[id];
  st.body.position.x = st.body.prevPosition.x = st.targetX = x;
  st.body.position.y = st.body.prevPosition.y = st.targetY = y;
  st.body.velocity.x = 0; st.body.velocity.y = 0;
};
const inTable = (s: AirHockeyState, slack = 0.5) => s.puck.position.x >= ARENA.x + P.puckRadius - slack && s.puck.position.x <= ARENA.x + ARENA.width - P.puckRadius + slack
  && s.puck.position.y >= TOP_Y + P.puckRadius - slack && s.puck.position.y <= BOTTOM_Y - P.puckRadius + slack;

describe('configuration', () => {
  it('defaults: first to 7, single round, untimed, classic table', () => {
    expect(resolveAirHockeySettings({ options: {}, difficulty: 'medium' })).toMatchObject({ targetGoals: 7, rounds: 1, timeLimit: 0, theme: 'classic', controlMode: 'relative' });
  });
  it('validates every option', () => {
    expect(validateAirHockeyOptions({ pointsToWin: 10, timeLimit: 90, bestOf: 3, theme: 'galaxy', sensitivity: 'low', control: 'direct' })).toBeNull();
    expect(validateAirHockeyOptions({ pointsToWin: 4 })).toMatch(/goal target/);
    expect(validateAirHockeyOptions({ timeLimit: 45 })).toMatch(/match time/);
    expect(validateAirHockeyOptions({ bestOf: 4 })).toMatch(/round count/);
    expect(validateAirHockeyOptions({ theme: 'x' })).toMatch(/theme/);
    expect(validateAirHockeyOptions({ sensitivity: 'x' })).toMatch(/sensitivity/);
    expect(validateAirHockeyOptions({ control: 'x' })).toMatch(/control/);
    expect(airHockeyModule.validateConfig(config({ options: { pointsToWin: 2 } }))).toMatch(/goal target/);
  });
  it('all four themes keep the puck and strikers readable against the table', () => {
    for (const t of Object.values(AIR_HOCKEY_THEMES)) {
      expect(contrastRatio(t.puck, t.table)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(t.p1, t.table)).toBeGreaterThanOrEqual(1.8);
      expect(contrastRatio(t.p2, t.table)).toBeGreaterThanOrEqual(1.8);
      expect(t.p1).not.toBe(t.p2);
    }
  });
});

describe('striker/puck response', () => {
  const still = { x: 0, y: 0 };
  it('a fast striker hits harder than a slow one, and a slow one stays controllable', () => {
    const slow = strikerPuckResponse(P, still, { x: 0, y: -150 }, 0, -1);
    const fast = strikerPuckResponse(P, still, { x: 0, y: -900 }, 0, -1);
    expect(slow && fast).toBeTruthy();
    expect(Math.hypot(fast!.vx, fast!.vy)).toBeGreaterThan(Math.hypot(slow!.vx, slow!.vy) * 3);
    expect(Math.hypot(slow!.vx, slow!.vy)).toBeLessThan(400);
    expect(fast!.vy).toBeLessThan(0);
  });
  it('never exceeds the impulse limit or the maximum puck speed, however hard the striker moves', () => {
    for (const sp of [500, 1500, 5000, 1e6]) {
      const r = strikerPuckResponse(P, still, { x: 0, y: -sp }, 0, -1)!;
      expect(Math.hypot(r.vx, r.vy)).toBeLessThanOrEqual(P.maxPuckSpeed + 1e-6);
    }
    const head = strikerPuckResponse(P, { x: 0, y: 900 }, { x: 0, y: -1500 }, 0, -1)!;
    expect(Math.hypot(head.vx, head.vy)).toBeLessThanOrEqual(P.maxPuckSpeed + 1e-6);
  });
  it('returns null when the puck is already moving away, and effective mass matters', () => {
    expect(strikerPuckResponse(P, { x: 0, y: -300 }, still, 0, -1)).toBeNull();
    const heavy = strikerPuckResponse({ ...P, strikerMass: 10 }, still, { x: 0, y: -400 }, 0, -1)!;
    const light = strikerPuckResponse({ ...P, strikerMass: 0.2 }, still, { x: 0, y: -400 }, 0, -1)!;
    expect(Math.abs(heavy.vy)).toBeGreaterThan(Math.abs(light.vy) * 2);
  });
});

describe('puck movement', () => {
  it('slides, loses momentum steadily and eventually stops', () => {
    const { s, ctx } = fresh();
    putPuck(s, CENTER_X, MID_Y, 0, -300);
    let last = speed(s);
    for (let i = 0; i < 40; i++) {
      run(s, ctx, 0.1);
      if (s.phase !== 'live') break;
      expect(speed(s)).toBeLessThanOrEqual(last + 1e-6);
      last = speed(s);
    }
    putPuck(s, CENTER_X, MID_Y + 50, 120, 0);
    run(s, ctx, 30);
    expect(speed(s)).toBe(0);
    expect(inTable(s)).toBe(true);
  });
  it('friction does not depend on the frame rate', () => {
    const dist = (dt: number) => {
      const { s, ctx } = fresh();
      putPuck(s, CENTER_X, MID_Y + 100, 0, -400);
      for (let i = 0; i < Math.round(1 / dt); i++) stepAirHockey(s, dt, ctx);
      return MID_Y + 100 - s.puck.position.y;
    };
    expect(Math.abs(dist(1 / 60) - dist(1 / 30))).toBeLessThan(5);
  });
  it('bounces off the side walls with restitution', () => {
    const { s, ctx } = fresh();
    putPuck(s, ARENA.x + 40, MID_Y, -500, 0);
    run(s, ctx, 0.3);
    expect(s.puck.velocity.x).toBeGreaterThan(300);
    expect(s.puck.velocity.x).toBeLessThan(500);
    expect(ctx.sound).toHaveBeenCalledWith('hockeyWall', expect.any(Number));
  });
  it('bounces off the end wall away from the goal mouth', () => {
    const { s, ctx } = fresh();
    putPuck(s, ARENA.x + 50, TOP_Y + 60, 0, -600);
    run(s, ctx, 0.4);
    expect(s.puck.velocity.y).toBeGreaterThan(0);
    expect(s.puck.position.y).toBeGreaterThan(TOP_Y);
    expect(s.stats.p1Goals + s.stats.p2Goals).toBe(0);
  });
  it('bounces off a goal post', () => {
    const { s, ctx } = fresh();
    const post = postsFor('p2', P)[0];
    putPuck(s, post.x - 2, post.y + 70, 0, -500);
    run(s, ctx, 0.4);
    expect(ctx.sound).toHaveBeenCalledWith('hockeyPost', expect.any(Number));
    expect(s.phase).toBe('live');
    expect(s.puck.velocity.y).toBeGreaterThan(0);
  });
  it('never gets stuck in a corner, from any angle and speed', () => {
    for (const [cx, cy] of [[ARENA.x, TOP_Y], [ARENA.x + ARENA.width, TOP_Y], [ARENA.x, BOTTOM_Y], [ARENA.x + ARENA.width, BOTTOM_Y]]) {
      for (let a = 0; a < 12; a++) {
        const { s, ctx } = fresh();
        const ang = (a / 12) * Math.PI * 2;
        // Start near the corner moving into it at various angles.
        const sx = cx < CENTER_X ? 1 : -1;
        const sy = cy < MID_Y ? 1 : -1;
        putPuck(s, cx + sx * 60, cy + sy * 60, -sx * (200 + a * 60) * Math.abs(Math.cos(ang)) - sx * 100, -sy * (200 + a * 50) * Math.abs(Math.sin(ang)) - sy * 100);
        run(s, ctx, 6);
        if (s.phase !== 'live') continue; // it found the goal mouth: a legitimate goal, not a stuck puck
        if (Math.abs(s.puck.position.x - CENTER_X) < P.goalWidth / 2) continue; // resting inside the mouth, about to cross
        expect(inTable(s)).toBe(true);
        expect(Number.isFinite(s.puck.position.x + s.puck.position.y)).toBe(true);
        // It must have left the corner pocket (it either keeps moving or comes to rest well away from the corner).
        const away = Math.hypot(s.puck.position.x - cx, s.puck.position.y - cy);
        expect(away).toBeGreaterThan(CORNER + P.puckRadius * 0.6);
      }
    }
  });
});

describe('shot clock', () => {
  it('passes a puck that rests too long to the other half, so a passive player cannot stall the match', () => {
    const { s, ctx } = fresh();
    putPuck(s, 120, MID_Y + 150, 0, 0);
    run(s, ctx, P.restLimit - 1);
    expect(s.puck.position.y).toBeGreaterThan(MID_Y);
    run(s, ctx, 1.5);
    expect(s.puck.position.y).toBeLessThan(MID_Y);
    expect(inTable(s)).toBe(true);
    expect(s.stats.p1Goals + s.stats.p2Goals).toBe(0);
  });
  it('an idle human loses to the computer within a reasonable time (no stalled matches)', () => {
    const { s, ctx } = fresh({ mode: 'ai', players: players(true) });
    const ai = new AirHockeyAI('p2', 'medium', new SeededRandom(3));
    s.serveSide = 'p1'; placePuckForServe(s, 0.1);
    for (let i = 0; i < 60 * 150 && s.stats.p2Goals < 3; i++) {
      for (const inp of ai.update(s, DT)) airHockeyModule.handleInput(s, inp, ctx as never);
      stepAirHockey(s, DT, ctx);
    }
    expect(s.stats.p2Goals).toBeGreaterThanOrEqual(3);
  });
});

describe('goals', () => {
  it('counts a goal when the puck crosses the line inside the mouth', () => {
    expect(detectGoal({ x: CENTER_X, y: TOP_Y + 3 }, { x: CENTER_X + 5, y: TOP_Y - 3 }, P)).toBe('p1');
    expect(detectGoal({ x: CENTER_X - 40, y: BOTTOM_Y - 3 }, { x: CENTER_X - 36, y: BOTTOM_Y + 3 }, P)).toBe('p2');
  });
  it('rejects crossings outside the mouth, non-crossings and moves away from the line', () => {
    expect(detectGoal({ x: CENTER_X + P.goalWidth, y: TOP_Y + 3 }, { x: CENTER_X + P.goalWidth, y: TOP_Y - 3 }, P)).toBeNull();
    expect(detectGoal({ x: CENTER_X, y: TOP_Y + 30 }, { x: CENTER_X, y: TOP_Y + 20 }, P)).toBeNull();
    expect(detectGoal({ x: CENTER_X, y: TOP_Y - 3 }, { x: CENTER_X, y: TOP_Y + 3 }, P)).toBeNull();
    // A diagonal path that is inside the mouth at the end points but crosses the line outside of it is not a goal.
    expect(detectGoal({ x: CENTER_X + 150, y: TOP_Y + 10 }, { x: CENTER_X - 10, y: TOP_Y - 10 }, P)).toBeNull();
  });
  it('leftTableIllegally flags exits that are not through a mouth', () => {
    expect(leftTableIllegally({ x: CENTER_X, y: TOP_Y - 20 }, P)).toBe(false);
    expect(leftTableIllegally({ x: CENTER_X + 150, y: TOP_Y - 20 }, P)).toBe(true);
    expect(leftTableIllegally({ x: ARENA.x - 5, y: MID_Y }, P)).toBe(true);
    expect(leftTableIllegally({ x: CENTER_X, y: MID_Y }, P)).toBe(false);
  });
  it('a shot into the goal scores exactly once for the right player and freezes the puck', () => {
    const { s, ctx, scores } = fresh();
    s.strikers.p2.targetX = 330; setStriker(s, 'p2', 330, TOP_Y + 60);
    putPuck(s, CENTER_X, TOP_Y + 120, 0, -700);
    run(s, ctx, 1.2);
    expect(scores.p1).toBe(1);
    expect(scores.p2).toBeUndefined();
    expect(s.stats.p1Goals).toBe(1);
    expect(s.phase === 'scored' || s.phase === 'serve').toBe(true);
    expect((ctx.score as jest.Mock).mock.calls).toHaveLength(1);
    expect(ctx.sound).toHaveBeenCalledWith('hockeyGoal', expect.any(Number));
    expect(s.serveSide).toBe('p2'); // the conceding player gets the puck
  });
  it('cannot score during the restart delay, and the puck is restored safely', () => {
    const { s, ctx, scores } = fresh();
    putPuck(s, CENTER_X, TOP_Y + 3, 0, -600);
    stepAirHockey(s, DT, ctx); // goal
    expect(scores.p1).toBe(1);
    run(s, ctx, P.goalDelay + 0.1);
    expect(s.phase).toBe('serve');
    expect(s.puck.enabled).toBe(false);
    // Teleport the frozen puck onto the goal line: nothing may score.
    s.puck.position.x = s.puck.prevPosition.x = CENTER_X; s.puck.position.y = TOP_Y - 5; s.puck.prevPosition.y = TOP_Y + 5;
    run(s, ctx, 0.2);
    expect(scores.p1).toBe(1);
    run(s, ctx, 2);
    expect(s.phase).toBe('live');
    expect(inTable(s)).toBe(true);
    expect(s.puck.position.y).toBeLessThan(MID_Y); // restored in the half of the player who conceded (p2, top)
  });
  it('does not count a puck that leaves the table away from the goal mouth', () => {
    const { s, ctx, scores } = fresh();
    putPuck(s, ARENA.x + 20, TOP_Y - 60, 0, -200);
    stepAirHockey(s, DT, ctx);
    expect(scores.p1).toBeUndefined();
    expect(inTable(s, 2)).toBe(true);
  });
});

describe('strikers', () => {
  it('cannot cross the centre line, leave the table or enter the goal mouth (randomised)', () => {
    const rng = new SeededRandom(4);
    for (const id of ['p1', 'p2'] as const) {
      for (let i = 0; i < 400; i++) {
        const c = clampStriker(P, id, rng.range(-300, 700), rng.range(-300, 900));
        const r = P.strikerRadius;
        expect(c.x).toBeGreaterThanOrEqual(ARENA.x + r - 1e-6);
        expect(c.x).toBeLessThanOrEqual(ARENA.x + ARENA.width - r + 1e-6);
        if (id === 'p1') { expect(c.y).toBeGreaterThan(MID_Y + r); expect(c.y).toBeLessThanOrEqual(BOTTOM_Y - r + 1e-6); }
        else { expect(c.y).toBeLessThan(MID_Y - r); expect(c.y).toBeGreaterThanOrEqual(TOP_Y + r - 1e-6); }
        for (const post of postsFor(id, P)) expect(Math.hypot(c.x - post.x, c.y - post.y)).toBeGreaterThanOrEqual(r + P.postRadius - 1e-6);
        expect(clampStriker(P, id, c.x, c.y)).toEqual({ x: expect.closeTo(c.x, 6), y: expect.closeTo(c.y, 6) });
      }
    }
    expect(Number.isFinite(clampStriker(P, 'p1', NaN, Infinity).x)).toBe(true);
  });

  it('moves smoothly under speed and acceleration limits without teleporting', () => {
    const { s, ctx } = fresh();
    s.strikers.p1.targetX = 10000; s.strikers.p1.targetY = -10000;
    const b = s.strikers.p1.body;
    let prev = { x: b.position.x, y: b.position.y };
    let pv = 0;
    for (let i = 0; i < 90; i++) {
      stepAirHockey(s, DT, ctx);
      const v = Math.hypot(b.velocity.x, b.velocity.y);
      expect(v).toBeLessThanOrEqual(P.maxStrikerSpeed + 1e-6);
      expect(Math.hypot(b.position.x - prev.x, b.position.y - prev.y)).toBeLessThanOrEqual(P.maxStrikerSpeed * DT + 1e-6);
      expect(Math.abs(v - pv)).toBeLessThanOrEqual(P.strikerAccel * DT * 1.01 + 400); // allows the stop at a boundary
      prev = { x: b.position.x, y: b.position.y }; pv = v;
      expect(b.position.y).toBeGreaterThan(MID_Y);
    }
  });

  it('relative drags never jump the striker when a finger lands elsewhere; direct mode follows the finger', () => {
    const { s } = fresh();
    const st = s.strikers.p1;
    const t0 = { x: st.targetX, y: st.targetY };
    applyStrikerInput(s, { type: 'drag', player: 'p1', x: 40, y: 580, dx: 0, dy: 0, phase: 'start' });
    expect({ x: st.targetX, y: st.targetY }).toEqual(t0);
    applyStrikerInput(s, { type: 'drag', player: 'p1', x: 60, y: 560, dx: 20, dy: -20, phase: 'move' });
    expect(st.targetX).toBeCloseTo(t0.x + 20);
    expect(st.targetY).toBeCloseTo(t0.y - 20);
    applyStrikerInput(s, { type: 'drag', player: 'p1', x: 60, y: 560, dx: 0, dy: 0, phase: 'end' });
    expect(st.touching).toBe(false);
    const d = fresh({ options: { control: 'direct' } }).s;
    applyStrikerInput(d, { type: 'drag', player: 'p1', x: 120, y: 450, dx: 0, dy: 0, phase: 'start' });
    expect(d.strikers.p1.targetX).toBeCloseTo(120 > 0 ? Math.min(Math.max(120, d.strikers.p1.body.position.x - 90), d.strikers.p1.body.position.x + 90) : 0, 0);
  });

  it('a target in the opponent half is clamped to the own half', () => {
    const { s } = fresh();
    applyStrikerInput(s, { type: 'drag', player: 'p1', x: 180, y: 0, dx: 0, dy: 0, phase: 'start' });
    for (let i = 0; i < 30; i++) applyStrikerInput(s, { type: 'drag', player: 'p1', x: 180, y: 0, dx: 0, dy: -40, phase: 'move' });
    expect(s.strikers.p1.targetY).toBeGreaterThan(MID_Y);
  });

  it('striker velocity gives the puck a harder shot the faster it moves (through the engine)', () => {
    const hit = (strikerSpeed: number) => {
      const { s, ctx } = fresh();
      setStriker(s, 'p1', CENTER_X, MID_Y + 200);
      putPuck(s, CENTER_X, MID_Y + 200 - (P.strikerRadius + P.puckRadius) - 25, 0, 0);
      s.strikers.p1.targetX = CENTER_X;
      s.strikers.p1.targetY = MID_Y + 200 - 130; // pull toward the puck and beyond
      s.strikers.p1.speedScale = strikerSpeed;
      let peak = 0;
      for (let i = 0; i < 40; i++) { stepAirHockey(s, DT, ctx); peak = Math.max(peak, speed(s)); }
      return { peak, shots: s.stats.p1Shots };
    };
    const slow = hit(0.12);
    const fast = hit(1);
    expect(fast.peak).toBeGreaterThan(slow.peak);
    expect(fast.peak).toBeLessThanOrEqual(P.maxPuckSpeed + 1e-6);
    expect(fast.shots).toBe(1);
  });
});

describe('collision reliability', () => {
  it('the puck never passes through a striker or a wall at maximum speed (randomised)', () => {
    const rng = new SeededRandom(8);
    for (let trial = 0; trial < 120; trial++) {
      const { s, ctx } = fresh();
      setStriker(s, 'p1', rng.range(90, 270), rng.range(MID_Y + 90, BOTTOM_Y - 60));
      const st = s.strikers.p1.body.position;
      const ang = rng.range(-0.8, 0.8);
      putPuck(s, st.x + Math.tan(ang) * -140, st.y - 140, Math.sin(ang) * P.maxPuckSpeed, Math.cos(ang) * P.maxPuckSpeed);
      s.puck.velocity.x = (st.x - s.puck.position.x) / 0.15; s.puck.velocity.y = (st.y - s.puck.position.y) / 0.15;
      const sp = speed(s); const k = Math.min(1, P.maxPuckSpeed / sp);
      s.puck.velocity.x *= k; s.puck.velocity.y *= k;
      for (let i = 0; i < 30; i++) {
        stepAirHockey(s, DT, ctx);
        if (s.phase !== 'live') break;
        const d = Math.hypot(s.puck.position.x - st.x, s.puck.position.y - st.y);
        expect(d).toBeGreaterThanOrEqual(P.strikerRadius + P.puckRadius - 3);
      }
      expect(Number.isFinite(speed(s))).toBe(true);
      expect(speed(s)).toBeLessThanOrEqual(P.maxPuckSpeed + 1e-6);
    }
  });

  it('a striker squeezing the puck against a wall cannot trap it', () => {
    for (const [px, py, sx, sy] of [
      [ARENA.x + P.puckRadius + 1, MID_Y + 150, ARENA.x + 120, MID_Y + 150],
      [CENTER_X - 100, BOTTOM_Y - P.puckRadius - 1, CENTER_X - 100, BOTTOM_Y - 150],
      [ARENA.x + ARENA.width - P.puckRadius - 1, BOTTOM_Y - 60, ARENA.x + ARENA.width - 130, BOTTOM_Y - 60],
    ]) {
      const { s, ctx } = fresh();
      setStriker(s, 'p1', sx, sy);
      putPuck(s, px, py, 0, 0);
      s.strikers.p1.targetX = px; s.strikers.p1.targetY = py; // drive the striker straight through the puck
      for (let i = 0; i < 180; i++) {
        s.strikers.p1.targetX = px; s.strikers.p1.targetY = py;
        stepAirHockey(s, DT, ctx);
        if (s.phase !== 'live' || Math.abs(s.puck.position.x - CENTER_X) < P.goalWidth / 2) break; // freed, and rolled into a goal
        const d = Math.hypot(s.puck.position.x - s.strikers.p1.body.position.x, s.puck.position.y - s.strikers.p1.body.position.y);
        expect(d).toBeGreaterThanOrEqual(P.strikerRadius + P.puckRadius - 1.5);
        expect(inTable(s, 1)).toBe(true);
      }
    }
  });

  it('unstickPuck frees an overlapped puck and gives it an escape speed away from the striker', () => {
    const pos = { x: ARENA.x + P.puckRadius, y: MID_Y + 100 };
    const vel = { x: 0, y: 0 };
    const striker = { x: ARENA.x + 20, y: MID_Y + 100 };
    expect(unstickPuck(P, pos, vel, striker)).toBe(true);
    expect(Math.hypot(pos.x - striker.x, pos.y - striker.y)).toBeGreaterThanOrEqual(P.strikerRadius + P.puckRadius - 0.6);
    expect(pos.x).toBeGreaterThanOrEqual(ARENA.x + P.puckRadius - 1e-6);
    expect(Math.hypot(vel.x, vel.y)).toBeGreaterThanOrEqual(259);
    expect(unstickPuck(P, { x: 200, y: 200 }, { x: 0, y: 0 }, { x: 300, y: 500 })).toBe(false);
  });

  it('survives invalid numbers', () => {
    const { s, ctx } = fresh();
    putPuck(s, CENTER_X, MID_Y, NaN, NaN);
    run(s, ctx, 0.5);
    expect(Number.isFinite(s.puck.position.x + s.puck.position.y + s.puck.velocity.x + s.puck.velocity.y)).toBe(true);
  });

  it('records saves and shots consistently (one hit counts once)', () => {
    const { s, ctx } = fresh();
    setStriker(s, 'p1', CENTER_X, BOTTOM_Y - 90);
    s.strikers.p1.targetX = CENTER_X; s.strikers.p1.targetY = BOTTOM_Y - 130;
    putPuck(s, CENTER_X, BOTTOM_Y - 90 - 80, 0, 500); // heading toward p1's goal
    run(s, ctx, 0.3);
    expect(s.stats.p1Saves).toBe(1);
    expect(s.stats.p1Shots).toBe(1);
    expect(s.stats.p2Saves + s.stats.p2Shots).toBe(0);
  });
});

describe('AI', () => {
  const make = (d: 'easy' | 'medium' | 'hard', seed = 1) => {
    const f = fresh({ mode: 'ai', difficulty: d, players: players(true), seed });
    return { ...f, ai: new AirHockeyAI('p2', d, new SeededRandom(seed)) };
  };

  it('respects speed, the centre line and the goal mouth, and never touches the puck directly', () => {
    for (const d of ['easy', 'medium', 'hard'] as const) {
      const { s, ctx, ai } = make(d);
      const scale = s.strikers.p2.speedScale;
      expect(scale).toBeLessThanOrEqual(1);
      putPuck(s, CENTER_X, MID_Y - 150, 40, -80);
      const b = s.strikers.p2.body;
      let prev = { x: b.position.x, y: b.position.y };
      for (let i = 0; i < 600; i++) {
        for (const inp of ai.update(s, DT)) airHockeyModule.handleInput(s, inp, ctx as never);
        stepAirHockey(s, DT, ctx);
        if (s.phase !== 'live') { s.phase = 'live'; s.puck.enabled = true; }
        expect(Math.hypot(b.position.x - prev.x, b.position.y - prev.y)).toBeLessThanOrEqual(P.maxStrikerSpeed * scale * DT + 1e-6);
        expect(b.position.y).toBeLessThan(MID_Y);
        for (const post of postsFor('p2', P)) expect(Math.hypot(b.position.x - post.x, b.position.y - post.y)).toBeGreaterThanOrEqual(P.strikerRadius + P.postRadius - 1e-6);
        prev = { x: b.position.x, y: b.position.y };
      }
    }
  });

  it('only emits target positions', () => {
    const { s, ai } = make('hard');
    putPuck(s, 100, 200, 0, -100);
    let n = 0;
    for (let i = 0; i < 90; i++) for (const inp of ai.update(s, DT)) { expect(inp.type).toBe('axis'); expect(inp.player).toBe('p2'); n++; }
    expect(n).toBeGreaterThan(0);
  });

  it('is deterministic for a seed', () => {
    const trace = (seed: number) => {
      const { s, ctx, ai } = make('hard', seed);
      putPuck(s, 120, MID_Y - 100, 30, 0);
      const out: number[] = [];
      for (let i = 0; i < 300; i++) {
        for (const inp of ai.update(s, DT)) airHockeyModule.handleInput(s, inp, ctx as never);
        stepAirHockey(s, DT, ctx);
        out.push(Math.round(s.strikers.p2.body.position.x));
      }
      return out;
    };
    expect(trace(2)).toEqual(trace(2));
  });

  it('is never stuck in a mode longer than its timeout, and uses several modes', () => {
    const { s, ctx, ai } = make('hard');
    putPuck(s, CENTER_X, MID_Y - 120, 0, 0);
    const modes = new Set<string>();
    let since = 0; let current = ai.mode;
    for (let i = 0; i < 60 * 40; i++) {
      for (const inp of ai.update(s, DT)) airHockeyModule.handleInput(s, inp, ctx as never);
      stepAirHockey(s, DT, ctx);
      if (s.phase !== 'live') { s.phase = 'live'; s.puck.enabled = true; }
      if (ai.mode !== current) { current = ai.mode; since = 0; modes.add(current); } else since += DT;
      if (current !== 'defend') expect(since).toBeLessThanOrEqual(MODE_TIMEOUT[current] + 0.6);
      // Keep the game going: if the puck stalls in the human half, feed it back.
      if (i % 240 === 239) putPuck(s, CENTER_X + (i % 2 ? 60 : -60), MID_Y - 100, 0, 0);
    }
    expect(modes.size).toBeGreaterThanOrEqual(2);
    expect(modes.has('attack') || modes.has('intercept')).toBe(true);
  });

  it('harder AI scores against an idle opponent more reliably than easy (seeded)', () => {
    const goals = (d: 'easy' | 'medium' | 'hard') => {
      let total = 0;
      for (let seed = 1; seed <= 6; seed++) {
        const { s, ctx, ai } = make(d, seed);
        s.serveSide = 'p2';
        placePuckForServe(s, 0.1);
        for (let i = 0; i < 60 * 25; i++) {
          for (const inp of ai.update(s, DT)) airHockeyModule.handleInput(s, inp, ctx as never);
          stepAirHockey(s, DT, ctx);
        }
        total += s.stats.p2Goals;
      }
      return total;
    };
    const easy = goals('easy');
    const hard = goals('hard');
    expect(hard).toBeGreaterThanOrEqual(easy);
    expect(hard).toBeGreaterThan(0);
  });

  it('styles are ordered by difficulty', () => {
    expect(AIR_HOCKEY_AI_STYLE.easy.aimNoise).toBeGreaterThan(AIR_HOCKEY_AI_STYLE.hard.aimNoise);
    expect(AIR_HOCKEY_AI_STYLE.hard.strikeReach).toBeGreaterThan(AIR_HOCKEY_AI_STYLE.easy.strikeReach);
  });
});

describe('matches through the session', () => {
  function play(cfg: GameConfiguration, seconds: number, drive = true) {
    const fake = fakeScheduler();
    let clock = 0;
    const session = new GameSession({ module: airHockeyModule, config: cfg, scheduler: fake.scheduler, now: () => clock });
    const finished = jest.fn();
    session.events.on('finished', finished);
    session.load(); session.start(); fake.fire(0);
    const p1ai = new AirHockeyAI('p1', 'medium', new SeededRandom(2));
    let t = 0;
    for (let i = 0; i < Math.round(seconds * 60); i++) {
      t = runFrames(fake, t, DT); clock = t;
      const s = session.state as AirHockeyState | null;
      if (drive && s && session.status === 'playing') for (const inp of p1ai.update(s, DT)) session.dispatchInput(inp);
      if (session.status === 'finished' || session.status === 'error') break;
    }
    return { session, finished, fake };
  }

  it('AI vs AI plays a first-to-3 match to completion with consistent statistics', () => {
    const { session, finished } = play(config({ mode: 'ai', difficulty: 'hard', players: players(true), options: { pointsToWin: 3 } }), 1500);
    expect(session.status).toBe('finished');
    expect(finished).toHaveBeenCalledTimes(1);
    const r = finished.mock.calls[0][0];
    expect(Math.max(...r.totalScores)).toBe(3);
    expect(r.stats.p1Goals + r.stats.p2Goals).toBe(r.totalScores[0] + r.totalScores[1]);
    expect(r.stats.p1Goals).toBe(r.totalScores[0]);
    expect(r.stats.maxSpeed).toBeLessThanOrEqual(P.maxPuckSpeed);
  });

  it('a timed match with a leader ends when time runs out', () => {
    const { session, finished } = play(config({ mode: 'ai', players: players(true), timeLimitSec: 12, options: { pointsToWin: 10 } }), 600);
    expect(session.status).toBe('finished');
    const r = finished.mock.calls[0][0];
    if (r.winner !== 'draw') expect(r.totalScores[r.winner === 'p1' ? 0 : 1]).toBeGreaterThan(r.totalScores[r.winner === 'p1' ? 1 : 0]);
  });

  it('a level timed match goes to sudden-death overtime and ends as a draw if nobody scores', () => {
    const fake = fakeScheduler();
    let clock = 0;
    const session = new GameSession({ module: airHockeyModule, config: config({ timeLimitSec: 3, options: { pointsToWin: 10 } }), scheduler: fake.scheduler, now: () => clock });
    const done = jest.fn();
    session.events.on('finished', done);
    session.load(); session.start(); fake.fire(0);
    expect(session.getSnapshot().overtime).toBe(false);
    let t = 0; let sawOvertime = false;
    for (let i = 0; i < 60 * 60 && session.status !== 'finished'; i++) { t = runFrames(fake, t, DT); clock = t; if (session.getSnapshot().overtime) sawOvertime = true; }
    expect(sawOvertime).toBe(true);
    expect(session.status).toBe('finished');
    expect(done.mock.calls[0][0].winner).toBe('draw');
    expect(done.mock.calls[0][0].reason).toBe('time');
  });

  it('the first goal in overtime wins the round', () => {
    const fake = fakeScheduler();
    let clock = 0;
    const session = new GameSession({ module: airHockeyModule, config: config({ timeLimitSec: 2, options: { pointsToWin: 10 } }), scheduler: fake.scheduler, now: () => clock });
    const done = jest.fn();
    session.events.on('finished', done);
    session.load(); session.start(); fake.fire(0);
    let t = 0;
    for (let i = 0; i < 60 * 12 && !session.getSnapshot().overtime; i++) { t = runFrames(fake, t, DT); clock = t; }
    expect(session.getSnapshot().overtime).toBe(true);
    const s = session.state as AirHockeyState;
    setStriker(s, 'p2', 330, TOP_Y + 60);
    putPuck(s, CENTER_X, TOP_Y + 40, 0, -700);
    for (let i = 0; i < 60 * 6 && session.status !== 'finished'; i++) { t = runFrames(fake, t, DT); clock = t; }
    expect(session.status).toBe('finished');
    expect(done.mock.calls[0][0].winner).toBe('p1');
  });

  it('restart resets the match and statistics', () => {
    const { session } = play(config({ mode: 'ai', players: players(true), options: { pointsToWin: 10 } }), 20);
    const old = session.state;
    session.restart();
    expect(session.state).not.toBe(old);
    expect((session.state as AirHockeyState).stats.p1Goals).toBe(0);
    expect(session.getSnapshot().scores).toEqual([0, 0]);
    session.dispose();
  });
});
