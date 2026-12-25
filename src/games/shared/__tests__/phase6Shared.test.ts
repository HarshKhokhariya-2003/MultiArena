import { Camera2D, fitZoom, smoothingFactor } from '../camera/Camera2D';
import { GhostRecorder, sampleGhost } from '../replay/GhostRecorder';
import { PathTrail } from '../movement/PathTrail';
import { SpatialHash } from '../spatial/SpatialHash';

describe('PathTrail', () => {
  it('keeps constant spacing along a straight run and a curve, at any frame size', () => {
    for (const stepLen of [0.5, 1.3, 3, 7.9]) {
      const t = new PathTrail(2, 400);
      t.reset(0, 0, 1, 0, 40);
      let x = 0; let y = 0; let a = 0;
      for (let i = 0; i < 400; i++) { a += 0.02; x += Math.cos(a) * stepLen; y += Math.sin(a) * stepLen; t.advance(x, y); }
      const out = { x: 0, y: 0 };
      const pts: { x: number; y: number }[] = [];
      for (let d = 0; d <= 160; d += 8) { expect(t.sample(d, out)).toBe(true); pts.push({ ...out }); }
      for (let i = 1; i < pts.length; i++) {
        const gap = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
        expect(gap).toBeGreaterThan(7.2); // chord of an 8-unit arc on a gentle curve
        expect(gap).toBeLessThanOrEqual(8.0001);
      }
    }
  });
  it('follows the head exactly at distance 0 and refuses samples beyond its history', () => {
    const t = new PathTrail(2, 50);
    t.reset(10, 10, 0, 1, 20);
    t.advance(10, 13.3);
    const out = { x: 0, y: 0 };
    expect(t.sample(0, out)).toBe(true);
    expect(out).toEqual({ x: 10, y: 13.3 });
    expect(t.sample(1000, out)).toBe(false);
    expect(t.sample(-1, out)).toBe(false);
    expect(t.sample(NaN, out)).toBe(false);
  });
  it('is bounded: a long run never exceeds its capacity and ignores invalid positions', () => {
    const t = new PathTrail(2, 30);
    t.reset(0, 0, 1, 0, 10);
    for (let i = 1; i <= 2000; i++) t.advance(i, 0);
    expect(t.points).toBe(30);
    const before = t.reach;
    t.advance(NaN, 5);
    t.advance(1, Infinity);
    expect(t.reach).toBe(before);
    expect(Number.isFinite(t.hx)).toBe(true);
  });
  it('is frame-rate independent: the same path sampled by big or small steps gives the same body', () => {
    const fine = new PathTrail(2, 300); const coarse = new PathTrail(2, 300);
    fine.reset(0, 0, 1, 0, 30); coarse.reset(0, 0, 1, 0, 30);
    for (let i = 1; i <= 600; i++) fine.advance(i * 0.5, 0);
    for (let i = 1; i <= 50; i++) coarse.advance(i * 6, 0);
    const a = { x: 0, y: 0 }; const b = { x: 0, y: 0 };
    for (const d of [5, 17, 40, 77]) { fine.sample(d, a); coarse.sample(d, b); expect(a.x).toBeCloseTo(b.x, 3); expect(a.y).toBeCloseTo(b.y, 3); }
  });
});

describe('SpatialHash', () => {
  it('finds exactly the items within a radius and nothing else', () => {
    const h = new SpatialHash(0, 0, 200, 200, 16, 500);
    const pts: [number, number][] = [];
    for (let i = 0; i < 300; i++) { const p: [number, number] = [(i * 37) % 200, (i * 91) % 200]; pts.push(p); h.insert(p[0], p[1], i); }
    for (const [qx, qy, r] of [[50, 50, 20], [0, 0, 30], [199, 199, 25], [100, 100, 5]] as const) {
      const found: number[] = [];
      h.queryCircle(qx, qy, r, t => { found.push(t); });
      const want = pts.map((p, i) => (Math.hypot(p[0] - qx, p[1] - qy) <= r ? i : -1)).filter(i => i >= 0);
      expect(found.sort((a, b) => a - b)).toEqual(want);
    }
  });
  it('clears, stops early, refuses overflow and non-finite points', () => {
    const h = new SpatialHash(0, 0, 100, 100, 10, 3);
    expect(h.insert(1, 1, 1)).toBe(true);
    expect(h.insert(NaN, 1, 2)).toBe(false);
    h.insert(2, 2, 3); h.insert(3, 3, 4);
    expect(h.insert(4, 4, 5)).toBe(false);
    let visits = 0;
    expect(h.queryCircle(2, 2, 10, () => { visits++; return true; })).toBe(true);
    expect(visits).toBe(1);
    h.clear();
    expect(h.count).toBe(0);
    expect(h.queryCircle(2, 2, 10, () => true)).toBe(false);
  });
});

describe('Camera2D', () => {
  it('eases toward its target without overshoot and never jumps after a huge dt', () => {
    const c = new Camera2D(5, 2);
    c.snap(0, 0, 1);
    c.follow(100, 0, 2, 1 / 60);
    expect(c.x).toBeGreaterThan(0); expect(c.x).toBeLessThan(100);
    c.follow(100, 0, 2, 50);
    expect(c.x).toBeLessThan(100); // 50 s of lag is clamped to 0.1 s
    for (let i = 0; i < 600; i++) c.follow(100, 0, 2, 1 / 60);
    expect(c.x).toBeCloseTo(100, 1); expect(c.zoom).toBeCloseTo(2, 1);
  });
  it('is frame-rate independent', () => {
    const a = new Camera2D(5); const b = new Camera2D(5);
    for (let i = 0; i < 60; i++) a.follow(100, 0, 1, 1 / 60);
    for (let i = 0; i < 30; i++) b.follow(100, 0, 1, 1 / 30);
    expect(a.x).toBeCloseTo(b.x, 0);
    expect(smoothingFactor(5, 0)).toBe(0);
  });
  it('round-trips world and screen coordinates and fits a box', () => {
    const c = new Camera2D(); c.snap(30, -20, 1.5);
    const s = { x: 0, y: 0 }; const w = { x: 0, y: 0 };
    c.worldToScreen(77, 12, 360, 640, s); c.screenToWorld(s.x, s.y, 360, 640, w);
    expect(w.x).toBeCloseTo(77, 6); expect(w.y).toBeCloseTo(12, 6);
    expect(fitZoom(1000, 500, 360, 640, 10)).toBeCloseTo(0.34, 2);
    expect(fitZoom(0, 0, 100, 100)).toBeGreaterThan(0);
    c.snap(0, 0, 1); c.clamp(-100, -100, 100, 100, 360, 640);
    expect(c.x).toBe(0);
  });
});

describe('GhostRecorder', () => {
  it('records at a bounded rate, interpolates position and heading, and is data only', () => {
    const g = new GhostRecorder(0.1, 100);
    for (let i = 0; i <= 100; i++) g.record(i / 60, i, 2 * i, i * 0.01);
    expect(g.length).toBeLessThan(20);
    const frames = g.export();
    const out = { x: 0, y: 0, heading: 0 };
    expect(sampleGhost(frames, frames[1].t + 0.02, out)).toBe(true);
    expect(out.x).toBeGreaterThan(frames[1].x);
    expect(sampleGhost(frames, -1, out)).toBe(false);
    expect(sampleGhost(frames, 99, out)).toBe(false);
    g.record(NaN, 0, 0, 0);
    g.clear();
    expect(g.length).toBe(0);
  });
  it('interpolates heading across the wrap-around', () => {
    const out = { x: 0, y: 0, heading: 0 };
    sampleGhost([{ t: 0, x: 0, y: 0, heading: 3.1 }, { t: 1, x: 1, y: 0, heading: -3.1 }], 0.5, out);
    expect(Math.abs(Math.abs(out.heading) - Math.PI)).toBeLessThan(0.05);
  });
});
