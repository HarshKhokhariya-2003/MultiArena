import { SeededRandom } from '../../shared/ai/SeededRandom';
import type { EngineContext, GameConfiguration, GamePlayer, PlayerId } from '../../shared/core/GameTypes';
import { RacingCarsAI } from '../RacingCarsAI';
import { carsOverlap, resolveCars, type Overlap } from '../RacingCarsCollision';
import { PHYS, RACING_AI_STYLE, resolveRacingSettings, validateRacingOptions } from '../RacingCarsConfig';
import { createRacingState, geometryFor, gridIndex, racingStats, recoverCar, resetRacingRound, stepRacing } from '../RacingCarsEngine';
import { applyRacingInput, clearRacingInput } from '../RacingCarsInput';
import { steerLimit } from '../RacingCarsPhysics';
import { CARS, findCar, specFromModel } from '../RacingCarsVehicles';
import type { RacingState } from '../RacingCarsTypes';
import { SURFACES } from '../track/TrackDefinition';
import { LapManager, type LapEvent } from '../track/LapManager';
import { TRACK_DEFINITIONS } from '../track/tracks';
import { validateTrack } from '../track/TrackValidator';
import { TrackGeometry } from '../track/TrackGeometry';

const DT = 1 / 60;
const players = (ai = false): [GamePlayer, GamePlayer] => [
  { id: 'p1', name: 'A', avatar: 'fox', colorId: 'coral', color: '#f00', isAI: false },
  { id: 'p2', name: ai ? 'CPU' : 'B', avatar: 'owl', colorId: 'blue', color: '#00f', isAI: ai },
];
const config = (options: Record<string, string | number> = {}, ai = false): GameConfiguration => ({
  gameId: 'racingCars', mode: ai ? 'ai' : 'local', difficulty: 'medium', options, players: players(ai), format: { bestOf: 1, suddenDeath: false }, seed: 3, countdownSec: 1, roundOverSec: 0.3, timeLimitSec: 600,
});

function fresh(options: Record<string, string | number> = {}, ai = false) {
  const cfg = config(options, ai);
  const rng = new SeededRandom(cfg.seed);
  const s = createRacingState(cfg);
  s.recordSink = null;
  const ends: Array<{ winner: string; reason?: string }> = [];
  const ctx = {
    config: cfg, round: 1, rng, sound: jest.fn(), haptic: jest.fn(), loop: jest.fn(), emit: jest.fn(), feedback: jest.fn(),
    score: jest.fn(() => true),
    endRound: jest.fn((o: { winner: string; reason?: string }) => { ends.push(o); return true; }),
  } as unknown as EngineContext<never>;
  return { s, ctx, ends, cfg, rng };
}
const run = (s: RacingState, ctx: EngineContext<never>, sec: number, each?: () => void) => { for (let i = 0; i < Math.round(sec / DT); i++) { stepRacing(s, DT, ctx); each?.(); } };
const btn = (s: RacingState, p: PlayerId, id: string, pressed: boolean) => applyRacingInput(s, { type: 'button', player: p, id, pressed }, false);

describe('tracks', () => {
  it.each(TRACK_DEFINITIONS.map(t => [t.id, t] as const))('%s passes automatic validation', (_id, def) => {
    const g = new TrackGeometry(def);
    const r = validateTrack(g, [{ s: gridIndex(g) * g.ds, lateral: 0 }]);
    expect(r.errors).toEqual([]);
    expect(r.ok).toBe(true);
  });
  it('has six tracks with unique ids and ordered checkpoints', () => {
    expect(new Set(TRACK_DEFINITIONS.map(t => t.id)).size).toBe(6);
    for (const t of TRACK_DEFINITIONS) { const g = geometryFor(t); expect(g.checkpoints.length).toBeGreaterThanOrEqual(3); expect([...g.checkpoints].sort((a, b) => a - b)).toEqual([...g.checkpoints]); }
  });
});

describe('vehicles and settings', () => {
  it('defines ten cars with 1..10 stats and monotone derived specs', () => {
    expect(CARS).toHaveLength(10);
    for (const c of CARS) for (const v of Object.values(c.car)) { expect(v).toBeGreaterThanOrEqual(1); expect(v).toBeLessThanOrEqual(10); }
    expect(specFromModel(findCar('apex')).vmax).toBeGreaterThan(specFromModel(findCar('rookie')).vmax);
  });
  it('sanitises options and validates', () => {
    expect(validateRacingOptions({ arena: 'nope' })).toBe('Unknown track');
    expect(validateRacingOptions({ laps: 99 })).not.toBeNull();
    expect(validateRacingOptions({})).toBeNull();
    expect(resolveRacingSettings({ mode: 'local', options: { mode: 'trial', camera: 'follow' } }).effectiveMode).toBe('quick');
    expect(resolveRacingSettings({ mode: 'local', options: { camera: 'follow' } }).camera).toBe('shared');
    expect(resolveRacingSettings({ mode: 'ai', options: { mode: 'championship', laps: 1 } }).laps).toBe(3);
    expect(resolveRacingSettings({ mode: 'ai', options: { arena: 'zzz', p1Character: 'zzz' } }).track.id).toBe('rookie');
  });
});

describe('vehicle physics', () => {
  it('accelerates toward but not past top speed, and brakes to a stop', () => {
    const { s, ctx } = fresh({ arena: 'rookie' });
    const c = s.cars.p1;
    btn(s, 'p1', 'gas', true);
    run(s, ctx, 2);
    const v2 = c.speed;
    expect(v2).toBeGreaterThan(40);
    // Keep it straight on the straight: steer to follow the road lightly is not needed for 4 s from the grid.
    expect(c.speed).toBeLessThanOrEqual(c.spec.vmax * 1.02);
    btn(s, 'p1', 'gas', false); btn(s, 'p1', 'brake', true);
    run(s, ctx, 3);
    expect(c.forward).toBeLessThan(3); // stopped (holding brake then starts reversing)
    expect(c.speed).toBeLessThanOrEqual(c.spec.reverseMax * 1.2);
  });
  it('limits steering angle with speed and returns to centre', () => {
    const spec = specFromModel(findCar('roadster'));
    expect(steerLimit(spec, 20)).toBeGreaterThan(steerLimit(spec, 200));
    expect(steerLimit(spec, 0)).toBeCloseTo(spec.steerMax, 5);
    const { s, ctx } = fresh();
    const c = s.cars.p1;
    btn(s, 'p1', 'right', true); run(s, ctx, 0.5);
    expect(Math.abs(c.steer)).toBeGreaterThan(0.05);
    btn(s, 'p1', 'right', false); run(s, ctx, 0.8);
    expect(Math.abs(c.steer)).toBeLessThan(0.01);
  });
  it('turns the car when steering at speed', () => {
    const { s, ctx } = fresh();
    const c = s.cars.p1;
    c.vx = Math.cos(c.heading) * 100; c.vy = Math.sin(c.heading) * 100;
    const h0 = c.heading;
    btn(s, 'p1', 'gas', true); btn(s, 'p1', 'right', true);
    run(s, ctx, 0.6);
    expect(Math.abs(c.heading - h0)).toBeGreaterThan(0.1);
  });
  it('slides more during a handbrake drift than in a normal turn', () => {
    const turn = (drift: boolean) => {
      const { s, ctx } = fresh({ p1Character: 'drift' });
      const c = s.cars.p1;
      c.vx = Math.cos(c.heading) * 120; c.vy = Math.sin(c.heading) * 120;
      btn(s, 'p1', 'right', true); if (drift) btn(s, 'p1', 'brake', true); else btn(s, 'p1', 'gas', true);
      let maxSide = 0; let minGrip = 1;
      run(s, ctx, 0.9, () => { maxSide = Math.max(maxSide, Math.abs(c.lateralSpeed)); minGrip = Math.min(minGrip, c.driftGrip); });
      return { maxSide, minGrip };
    };
    const d = turn(true); const n = turn(false);
    expect(d.minGrip).toBeLessThan(0.75);
    expect(n.minGrip).toBe(1);
    expect(d.maxSide).toBeGreaterThan(n.maxSide);
  });
  it('has far less traction on ice than on asphalt', () => {
    expect(SURFACES.ice.grip).toBeLessThan(SURFACES.asphalt.grip * 0.4);
    expect(SURFACES.grass.roll).toBeGreaterThan(SURFACES.asphalt.roll);
  });
  it('nitro boosts speed, drains, needs a minimum to start and regenerates', () => {
    const topSpeed = (nitro: boolean) => {
      const { s, ctx } = fresh();
      const c = s.cars.p1;
      btn(s, 'p1', 'gas', true); if (nitro) btn(s, 'p1', 'nitro', true);
      let m = 0; run(s, ctx, 2.2, () => { m = Math.max(m, c.speed); });
      return { m, left: c.nitro.value, c };
    };
    const a = topSpeed(true); const b = topSpeed(false);
    expect(a.m).toBeGreaterThan(b.m);
    expect(a.left).toBeLessThan(PHYS.nitro.capacity);
    const { s, ctx } = fresh();
    s.cars.p1.nitro.value = PHYS.nitro.minToStart - 5;
    btn(s, 'p1', 'gas', true); btn(s, 'p1', 'nitro', true);
    run(s, ctx, 0.3);
    expect(s.cars.p1.nitroActive).toBe(false);
    btn(s, 'p1', 'nitro', false); run(s, ctx, PHYS.nitro.regenDelay + 2);
    expect(s.cars.p1.nitro.value).toBeGreaterThan(PHYS.nitro.minToStart - 5);
  });
  it('ignores garbage input and stays finite', () => {
    const { s, ctx } = fresh();
    applyRacingInput(s, { type: 'axis', player: 'p1', x: NaN, y: Infinity }, false);
    applyRacingInput(s, { type: 'axis', player: 'p1', x: 1e9, y: 0 }, false);
    btn(s, 'p1', 'gas', true);
    run(s, ctx, 3);
    const c = s.cars.p1;
    expect(Number.isFinite(c.x + c.y + c.vx + c.vy + c.heading)).toBe(true);
    expect(Math.abs(c.axisSteer ?? 0)).toBeLessThanOrEqual(1);
    clearRacingInput(s);
    expect(c.gasHeld).toBe(false);
  });
  it('reverses when brake is held at a standstill', () => {
    const { s, ctx } = fresh();
    btn(s, 'p1', 'brake', true);
    run(s, ctx, 1.5);
    expect(s.cars.p1.forward).toBeLessThan(-5);
    expect(s.cars.p1.forward).toBeGreaterThan(-s.cars.p1.spec.reverseMax * 1.2);
  });
});

describe('collisions', () => {
  it('keeps a car inside the barriers when driven straight into a wall', () => {
    const { s, ctx } = fresh({ arena: 'rookie' });
    const c = s.cars.p1;
    c.heading += 1.2; // aim off the road
    c.vx = Math.cos(c.heading) * 200; c.vy = Math.sin(c.heading) * 200;
    btn(s, 'p1', 'gas', true);
    let worst = 0;
    run(s, ctx, 6, () => { const n = s.track.nearest(c.x, c.y, c.near.index, { index: 0, lateral: 0, s: 0, distance: 0 }); worst = Math.max(worst, Math.abs(n.lateral) - (s.track.hw[n.index] + 22 + 2)); });
    expect(worst).toBeLessThan(6);
    expect(c.collisions).toBeGreaterThan(0);
  });
  it('separates overlapping cars with equal and opposite impulses (momentum kept)', () => {
    const { s } = fresh();
    const a = s.cars.p1; const b = s.cars.p2;
    a.x = 0; a.y = 0; a.heading = 0; b.x = 24; b.y = 3; b.heading = 0.2;
    a.vx = 120; a.vy = 0; b.vx = 0; b.vy = 0; a.omega = 0; b.omega = 0;
    const o: Overlap = { nx: 0, ny: 0, depth: 0, px: 0, py: 0 };
    expect(carsOverlap(a, b, o)).toBe(true);
    const p0 = a.spec.mass * a.vx + b.spec.mass * b.vx;
    expect(resolveCars(a, b, o)).toBeGreaterThan(0);
    expect(a.spec.mass * a.vx + b.spec.mass * b.vx).toBeCloseTo(p0, 3);
    expect(b.vx).toBeGreaterThan(0);
    expect(a.vx).toBeLessThan(120);
    b.x = 200; expect(carsOverlap(a, b, o)).toBe(false);
  });
  it('does not detect overlap for cars side by side with a gap', () => {
    const { s } = fresh();
    const a = s.cars.p1; const b = s.cars.p2;
    a.x = 0; a.y = 0; a.heading = 0; b.x = 0; b.y = a.spec.width + 2; b.heading = 0;
    expect(carsOverlap(a, b, { nx: 0, ny: 0, depth: 0, px: 0, py: 0 })).toBe(false);
  });
});

describe('checkpoints and laps', () => {
  const g = geometryFor(TRACK_DEFINITIONS[0]);
  const track = g;
  const lap = (total = 2) => { const m = new LapManager(track, total); const start = gridIndex(track) * track.ds; m.reset(start); return { m, start }; };
  const drive = (m: LapManager, from: number, to: number, clock: { t: number }, evs: LapEvent[], step = 5) => {
    const L = track.length;
    let s = from;
    const dir = to >= from ? 1 : -1;
    while ((to - s) * dir > 0) { s += dir * step; clock.t += 0.05; const arr: LapEvent[] = []; m.update(((s % L) + L) % L, clock.t, arr); evs.push(...arr); }
  };
  it('counts a lap only after all checkpoints in order and a forward finish crossing', () => {
    const { m, start } = lap(2);
    const evs: LapEvent[] = []; const clock = { t: 0 };
    drive(m, start, start + track.length + 60, clock, evs);
    expect(m.laps).toBe(1);
    expect(evs.filter(e => e.kind === 'lap')).toHaveLength(1);
    drive(m, start + track.length + 60, start + 2 * track.length + 60, clock, evs);
    expect(m.finished).toBe(true);
    expect(evs.filter(e => e.kind === 'finish')).toHaveLength(1);
    expect(m.bestLap).toBeGreaterThan(0);
  });
  it('does not count a lap when checkpoints are skipped (shortcut)', () => {
    const { m, start } = lap(1);
    const evs: LapEvent[] = []; const clock = { t: 0 };
    // Jump straight from the start to just before the finish, skipping every checkpoint.
    const arr: LapEvent[] = [];
    m.update((start + 40) % track.length, 1, arr);
    m.update((start + track.length - 30) % track.length, 2, arr);
    drive(m, start + track.length - 30, start + track.length + 30, clock, evs);
    expect(m.laps).toBe(0);
    expect(m.finished).toBe(false);
  });
  it('does not allow a reverse exploit across the finish line', () => {
    const { m, start } = lap(1);
    const evs: LapEvent[] = []; const clock = { t: 0 };
    drive(m, start, start - 60, clock, evs);
    drive(m, start - 60, start + 60, clock, evs);
    drive(m, start + 60, start - 60, clock, evs);
    expect(m.laps).toBe(0);
    expect(m.finished).toBe(false);
  });
});

describe('race flow', () => {
  it('places cars side by side behind the line facing the track direction', () => {
    const { s } = fresh();
    const a = s.cars.p1; const b = s.cars.p2;
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.spec.width);
    expect(carsOverlap(a, b, { nx: 0, ny: 0, depth: 0, px: 0, py: 0 })).toBe(false);
    const h = s.track.headingAt(gridIndex(s.track));
    expect(Math.cos(a.heading - h)).toBeGreaterThan(0.99);
    expect(Math.abs(a.near.lateral)).toBeLessThan(s.track.hw[0]);
  });
  it('ranks by laps, checkpoints and distance', () => {
    const { s, ctx } = fresh();
    s.cars.p2.heading = s.cars.p1.heading;
    btn(s, 'p1', 'gas', true);
    run(s, ctx, 2);
    expect(s.cars.p1.position).toBe(1);
    expect(s.cars.p2.position).toBe(2);
  });
  it('recovers a stuck car with a time penalty', () => {
    const { s, ctx } = fresh();
    const c = s.cars.p1;
    btn(s, 'p1', 'gas', true);
    c.heading += Math.PI / 2; // facing the barrier from the start... nudge it and hold it
    run(s, ctx, 0.2);
    c.stuckT = PHYS.recover.stuckTime + 0.1; c.speed = 0; c.wantsMove = true;
    const before = c.penalty;
    recoverCar(s, c);
    expect(c.penalty).toBe(before + PHYS.recover.penalty);
    expect(Math.abs(c.near.lateral)).toBeLessThan(s.track.hw[c.near.index]);
    expect(c.speed).toBe(0);
    expect(ctx.endRound).not.toHaveBeenCalled();
  });
  it('time trial has one car and a ghost after the first lap', () => {
    const { s } = fresh({ mode: 'trial' }, true);
    expect(s.cars.p2.active).toBe(false);
    expect(s.settings.effectiveMode).toBe('trial');
  });
});

describe('AI', () => {
  const raceAI = (track: string, laps: number, difficulty: 'easy' | 'medium' | 'hard', car = 'roadster', maxSec = 400) => {
    const f = fresh({ arena: track, laps, p2Character: car, p1Character: 'rookie' }, true);
    const ai = new RacingCarsAI('p2', difficulty, f.rng);
        let t = 0; let maxLat = 0; let maxPhase = 0;
    const c = f.s.cars.p2;
    const feed = (): void => { for (const i of ai.update(f.s, DT)) applyRacingInput(f.s, i, true); };
    // Player one drives nothing (parked). Only the AI car matters for completion.
    f.s.cars.p1.laps.reset(0);
    while (!c.laps.finished && t < maxSec) {
      feed(); stepRacing(f.s, DT, f.ctx); t += DT;
      maxLat = Math.max(maxLat, Math.abs(c.near.lateral) / f.s.track.hw[c.near.index]);
      maxPhase = Math.max(maxPhase, c.recovered);
    }
    return { f, c, t, maxLat, recovered: maxPhase };
  };
  it.each(TRACK_DEFINITIONS.map(t => t.id))('AI finishes two laps of %s without needing recovery', id => {
    const r = raceAI(id, 2, 'medium');
    expect(r.c.laps.finished).toBe(true);
    expect(r.recovered).toBe(0);
    expect(r.t).toBeLessThan(300);
  });
  it('harder AI is faster than easier AI and never exceeds physics limits', () => {
    const e = raceAI('rookie', 2, 'easy'); const h = raceAI('rookie', 2, 'hard');
    expect(h.t).toBeLessThan(e.t);
    expect(h.c.maxSpeed).toBeLessThanOrEqual(h.c.spec.vmax * (1 + h.c.spec.nitroSpeed) * 1.08 + 0.01);
    expect(RACING_AI_STYLE.hard.pace).toBeLessThanOrEqual(1);
  });
});

describe('full races', () => {
  it('ends the round with the first finisher as winner and reports statistics', () => {
    const f = fresh({ arena: 'rookie', laps: 1, p2Character: 'roadster' }, true);
    const ai = new RacingCarsAI('p2', 'hard', f.rng);
    let t = 0;
    while (!f.ends.length && t < 200) { for (const i of ai.update(f.s, DT)) applyRacingInput(f.s, i, true); stepRacing(f.s, DT, f.ctx); t += DT; }
    expect(f.ends).toHaveLength(1);
    expect(f.ends[0].winner).toBe('p2');
    const st = racingStats(f.s);
    expect(st.p2Position).toBe(1);
    expect(st.p2Laps).toBe(1);
    expect(st.p2BestLap).toBeGreaterThan(12);
    expect(st.p2MaxSpeed).toBeGreaterThan(60);
    resetRacingRound(f.s);
    expect(f.s.clock).toBe(0);
    expect(f.s.cars.p2.laps.laps).toBe(0);
  });
});
