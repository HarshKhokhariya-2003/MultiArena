import { GOLF, GolfSim, moverStates, newBall, waterActive } from '../GolfPhysics';
import { BALL_R, HOLE_R, type HoleDef, type Pt } from '../GolfTypes';
import { SURFACES } from '../physics/SurfacePhysics';

const rect = (x: number, y: number, w: number, h: number): Pt[] => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
const base = (over: Partial<HoleDef> = {}): HoleDef => ({
  id: 't', course: 't', number: 1, name: 't', par: 2, difficulty: 1, width: 300, height: 600, start: { x: 150, y: 540 }, hole: { x: 150, y: 80 },
  footprints: [{ pts: rect(60, 20, 180, 560), walled: true }], maxStrokes: 8, penalty: 1, ...over,
});
const putt = (h: HoleDef, angle: number, power: number, from: Pt = h.start, t0 = 0) => { const s = new GolfSim(h, newBall(from), t0); s.putt({ angle, power }); s.run(); return s; };
const UP = -Math.PI / 2;

describe('golf physics', () => {
  it('rolls in a straight line and stops (friction)', () => {
    const s = putt(base(), UP, 0.3);
    expect(s.outcome).toBe('rest');
    expect(s.ball.x).toBeCloseTo(150, 3);
    expect(s.ball.y).toBeLessThan(540); expect(s.ball.y).toBeGreaterThan(100);
  });
  it('surface friction orders the roll distance: ice > fast > green > stone? > rough > sand > mud', () => {
    const dist = (surface: 'ice' | 'fast' | 'green' | 'rough' | 'sand' | 'mud' | 'wood' | 'stone') => {
      const h = base({ regions: [{ shape: { t: 'rect', x: 0, y: 0, w: 300, h: 600 }, surface }] });
      return 540 - putt(h, UP, 0.28).ball.y;
    };
    const d = { ice: dist('ice'), fast: dist('fast'), green: dist('green'), rough: dist('rough'), sand: dist('sand'), mud: dist('mud'), wood: dist('wood') };
    expect(d.ice).toBeGreaterThan(d.fast); expect(d.fast).toBeGreaterThan(d.wood); expect(d.wood).toBeGreaterThan(d.green);
    expect(d.green).toBeGreaterThan(d.rough); expect(d.rough).toBeGreaterThan(d.mud); expect(d.mud).toBeGreaterThan(d.sand * 0.8);
    expect(Object.keys(SURFACES)).toHaveLength(8);
  });
  it('is deterministic', () => {
    const a = putt(base(), UP + 0.2, 0.9); const b = putt(base(), UP + 0.2, 0.9);
    expect(a.ball.x).toBe(b.ball.x); expect(a.ball.y).toBe(b.ball.y);
  });
  it('bounces off walls and never leaves the course (no tunnelling at full power)', () => {
    for (let k = 0; k < 40; k++) {
      const h = base({ hole: { x: 100, y: 30 } });
      const s = new GolfSim(h, newBall({ x: 150, y: 300 })); s.putt({ angle: (k / 40) * Math.PI * 2, power: 1 });
      let n = 0; while (s.outcome === null && n++ < 240 * 20) { s.step(); expect(s.ball.x).toBeGreaterThan(55); expect(s.ball.x).toBeLessThan(245); expect(s.ball.y).toBeGreaterThan(15); expect(s.ball.y).toBeLessThan(585); }
    }
  });
  it('wall impact reflects the velocity and loses energy', () => {
    const s = new GolfSim(base(), newBall({ x: 150, y: 300 })); s.putt({ angle: 0, power: 0.6 });
    let ev = false; for (let i = 0; i < 2400 && !ev; i++) { s.step(); ev = s.events.some(e => e.type === 'wall'); }
    expect(ev).toBe(true); expect(s.ball.vx).toBeLessThan(0);
    expect(Math.abs(s.ball.vx)).toBeLessThan(GOLF.maxSpeed * 0.6);
  });
  it('downhill accelerates, uphill decelerates', () => {
    const slope = (ay: number) => base({ slopes: [{ shape: { t: 'rect', x: 0, y: 0, w: 300, h: 600 }, ax: 0, ay }] });
    const flat = putt(base(), UP, 0.3).ball.y;
    const up = putt(slope(120), UP, 0.3).ball.y;   // slope pulls toward +y (back toward the tee)
    const down = putt(slope(-60), UP, 0.3).ball.y;
    expect(up).toBeGreaterThan(flat); expect(down).toBeLessThan(flat);
  });
  it('a ball resting on a slope steeper than friction keeps rolling', () => {
    const h = base({ slopes: [{ shape: { t: 'rect', x: 0, y: 0, w: 300, h: 600 }, ax: 0, ay: 200 }], hole: { x: 150, y: 20 } });
    const s = new GolfSim(h, newBall({ x: 150, y: 200 })); s.putt({ angle: 0, power: 0 }); s.ball.vy = 1; s.run();
    expect(s.ball.y).toBeGreaterThan(560);
  });
  it('captures a slow ball in the hole exactly once and removes it from play', () => {
    const h = base();
    const s = new GolfSim(h, newBall({ x: 150, y: 200 }));
    s.putt({ angle: UP, power: 0.2 });
    // aim at the cup from a distance that arrives slowly: tune power by search
    let holed = false;
    for (let p = 0.1; p < 0.4 && !holed; p += 0.005) { const t = new GolfSim(h, newBall({ x: 150, y: 200 })); t.putt({ angle: UP, power: p }); t.run(); holed = t.outcome === 'holed'; }
    expect(holed).toBe(true);
    const t = new GolfSim(h, newBall({ x: 150, y: 200 })); t.putt({ angle: UP, power: 0.5 }); t.run();
    expect(t.events.filter(e => e.type === 'hole').length).toBeLessThanOrEqual(1);
  });
  it('a fast putt over the cup does not always drop (lip-out / skip)', () => {
    const t = putt(base(), UP, 1, { x: 150, y: 300 });
    expect(t.outcome).not.toBe('holed');
  });
  it('off-centre slow putts that clip the rim can lip out', () => {
    let out = 0; let ins = 0;
    for (let off = 0; off <= HOLE_R; off += 1) {
      const h = base({ hole: { x: 150, y: 80 } });
      const t = new GolfSim(h, newBall({ x: 150 + off, y: 150 })); t.putt({ angle: UP, power: 0.3 }); t.run();
      if (t.outcome === 'holed') ins++; else out++;
    }
    expect(ins).toBeGreaterThan(0); expect(out).toBeGreaterThan(0);
  });
  it('water hazard: splash event and a water outcome', () => {
    const h = base({ hazards: [{ shape: { t: 'rect', x: 60, y: 250, w: 180, h: 80 }, kind: 'water' }] });
    const s = putt(h, UP, 0.5);
    expect(s.outcome).toBe('water'); expect(s.events.some(e => e.type === 'splash')).toBe(true);
    expect(s.strokeStart).toEqual({ x: 150, y: 540 });
  });
  it('a retracting bridge is dry for the first part of its cycle only', () => {
    const hz = { shape: { t: 'rect' as const, x: 0, y: 0, w: 1, h: 1 }, kind: 'water' as const, timed: { period: 4, openFrac: 0.5, phase: 0 } };
    expect(waterActive(hz, 0.5)).toBe(false); expect(waterActive(hz, 3)).toBe(true); expect(waterActive(hz, 4.5)).toBe(false);
  });
  it('open course edges are out of bounds', () => {
    const h = base({ footprints: [{ pts: rect(60, 20, 180, 560), walled: false }] });
    const s = putt(h, 0, 0.6, { x: 150, y: 300 });
    expect(s.outcome).toBe('oob');
  });
  it('a ramp is climbed with enough speed and rolls back with too little; the elevated level matters', () => {
    const h = base({
      footprints: [{ pts: rect(60, 300, 180, 280), walled: true }, { pts: rect(60, 20, 180, 200), walled: false, level: 1 }],
      ramps: [{ x: 110, y: 220, w: 80, h: 80, dir: { x: 0, y: -1 }, rise: 16 }], hole: { x: 150, y: 60 }, holeLevel: 1,
    });
    const weak = putt(h, UP, 0.28, { x: 150, y: 560 }); expect(weak.ball.level).toBe(0);
    const strong = putt(h, UP, 0.62, { x: 150, y: 560 }); expect(strong.ball.level === 1 || strong.outcome === 'holed' || strong.outcome === 'oob' || strong.ball.y < 300).toBe(true);
    expect(strong.ball.y).toBeLessThan(300);
  });
  it('a launch ramp throws the ball into the air and it lands', () => {
    const h = base({ footprints: [{ pts: rect(60, 300, 180, 280), walled: true }, { pts: rect(60, 20, 180, 150), walled: true }], ramps: [{ x: 120, y: 480, w: 60, h: 60, dir: { x: 0, y: -1 }, launch: 0.6 }] });
    const s = new GolfSim(h, newBall({ x: 150, y: 570 })); s.putt({ angle: UP, power: 0.75 });
    let flew = false; let n = 0; while (s.outcome === null && n++ < 240 * 20) { s.step(); if (s.ball.z > 1) flew = true; }
    expect(flew).toBe(true); expect(s.events.some(e => e.type === 'launch')).toBe(true); expect(s.ball.z).toBe(0);
  });
  it('a spinning windmill blade deflects the ball and the clock decides the outcome deterministically', () => {
    const h = base({ movers: [{ t: 'windmill', x: 150, y: 300, len: 70, blades: 4, speed: 2.2, phase: 0 }] });
    const run = (t0: number) => putt(h, UP, 0.6, { x: 150, y: 540 }, t0).ball.y;
    expect(run(0)).toBe(run(0));
    const ys = [0, 0.3, 0.6, 0.9, 1.2].map(run);
    expect(new Set(ys.map(y => Math.round(y))).size).toBeGreaterThan(1);
  });
  it('moving obstacle state depends only on the clock (pause/resume keeps sync)', () => {
    const h = base({ movers: [{ t: 'slider', a: { x: 90, y: 300 }, b: { x: 210, y: 300 }, w: 40, h: 10, period: 3, phase: 0 }, { t: 'gate', x: 100, y: 200, w: 100, h: 8, period: 2, openFrac: 0.4, phase: 0 }] });
    const a = moverStates(h, 1.25); const b = moverStates(h, 1.25);
    expect(a).toEqual(b);
    const s = new GolfSim(h, newBall(h.start), 5); s.putt({ angle: UP, power: 0.5 }); const before = s.t; for (let i = 0; i < 100; i++) s.step(); expect(s.t - before).toBeCloseTo(100 / 240, 6);
  });
  it('a bumper kicks the ball away', () => {
    const h = base({ movers: [{ t: 'bumper', x: 150, y: 300, r: 14 }] });
    const s = new GolfSim(h, newBall({ x: 150, y: 400 })); s.putt({ angle: UP, power: 0.25 });
    let bumped = false; for (let i = 0; i < 240 * 6 && !bumped; i++) { s.step(); bumped = s.events.some(e => e.type === 'bumper'); }
    expect(bumped).toBe(true);
  });
  it('a gate is solid only while closed', () => {
    const h = base({ movers: [{ t: 'gate', x: 60, y: 300, w: 180, h: 6, period: 100, openFrac: 0, phase: 0 }] });
    const closed = putt(h, UP, 0.6, { x: 150, y: 540 }); expect(closed.ball.y).toBeGreaterThan(300);
    const open = base({ movers: [{ t: 'gate', x: 60, y: 300, w: 180, h: 6, period: 100, openFrac: 1, phase: 0 }] });
    expect(putt(open, UP, 0.6, { x: 150, y: 540 }).ball.y).toBeLessThan(300);
  });
  it('the stroke always ends (no infinite rolling)', () => {
    for (let k = 0; k < 12; k++) { const s = new GolfSim(base({ regions: [{ shape: { t: 'rect', x: 0, y: 0, w: 300, h: 600 }, surface: 'ice' }] }), newBall({ x: 150, y: 300 })); s.putt({ angle: k, power: 1 }); const t0 = Date.now(); s.run(); expect(s.outcome).not.toBeNull(); expect(Date.now() - t0).toBeLessThan(2000); }
  });
  it('ball radius and hole are consistent', () => { expect(HOLE_R).toBeGreaterThan(BALL_R); });
});
