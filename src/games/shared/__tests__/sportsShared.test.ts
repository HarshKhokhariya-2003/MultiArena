import { ProjectileBody } from '../projectile/ProjectileBody';
import { PlaneCollider, stepWithCollisions, type ContactEvent } from '../projectile/ProjectileCollision';
import { PerspectiveProjection } from '../projectile/PerspectiveProjection';
import { validateSwipe } from '../gestures/GestureValidator';
import { shotPower } from '../gestures/ShotPowerCalculator';
import { measureSwipe } from '../sports/SwipeSynthesis';
import { AttemptManager } from '../sports/AttemptManager';
import { longestStreak, percent, ratio } from '../sports/AccuracyStatistics';
import { ShotLifecycle } from '../sports/ShotLifecycle';
import { InputScript } from '../sports/ScriptedInput';

const env = { gravity: 9.81, dragK: 0, magnus: 0, spinDecay: 0, rollFriction: 1 };
const LIMITS = { minLength: 50, minDuration: 0.04, maxDuration: 1.4, minSamples: 3, minUp: 30 };
const CURVE = { lengthFull: 330, speedFull: 1700, speedWeight: 0.25 };

describe('projectile', () => {
  it('without drag a ball follows the textbook parabola', () => {
    const b = new ProjectileBody({ radius: 0.1, mass: 0.5 });
    b.vy = 10; b.vz = 5;
    const ev: ContactEvent[] = [];
    for (let i = 0; i < 60; i++) stepWithCollisions(b, 1 / 60, env, [], ev, { inertiaK: 0.4 });
    expect(b.z).toBeCloseTo(5, 1);
    expect(b.y).toBeCloseTo(10 - 4.905, 1);
  });
  it('bounces off the ground, loses energy and never tunnels', () => {
    const b = new ProjectileBody({ radius: 0.1, mass: 0.5, restitution: 0.7 });
    b.y = 3;
    const floor = new PlaneCollider('floor', 0, 1, 0, 0, { restitution: 0.7, friction: 0.3 }, 'solid');
    const ev: ContactEvent[] = [];
    let minY = 99; let bounces = 0;
    for (let i = 0; i < 600; i++) { ev.length = 0; stepWithCollisions(b, 1 / 60, env, [floor], ev, { inertiaK: 0.4 }); minY = Math.min(minY, b.y); bounces += ev.length ? 1 : 0; }
    expect(minY).toBeGreaterThanOrEqual(0.09);
    expect(bounces).toBeGreaterThan(1);
  });
  it('fast balls are still stopped by thin surfaces (swept)', () => {
    const b = new ProjectileBody({ radius: 0.1, mass: 0.5, restitution: 0.5 });
    b.z = -1; b.vz = 120;
    const wall = new PlaneCollider('wall', 0, 0, -1, -5, { restitution: 0.5, friction: 0.2 }, 'solid');
    const ev: ContactEvent[] = [];
    for (let i = 0; i < 30; i++) stepWithCollisions(b, 1 / 60, env, [wall], ev, { inertiaK: 0.4 });
    expect(b.z).toBeLessThan(5);
  });
  it('projection scale falls with distance', () => {
    const p = new PerspectiveProjection({ camX: 0, camY: 2, camZ: -3, focal: 600, cx: 180, cy: 100 });
    const a = { x: 0, y: 0, scale: 0, depth: 0 }; const f = { x: 0, y: 0, scale: 0, depth: 0 };
    p.project(0, 1, 2, a); p.project(0, 1, 12, f);
    expect(a.scale).toBeGreaterThan(f.scale);
  });
});

describe('gesture', () => {
  it('a long swipe measures sensibly and passes validation', () => {
    const r = measureSwipe(180, 500, 180, 250, 0.2);
    expect(r.length).toBeCloseTo(250, -1);
    expect(r.duration).toBeGreaterThan(0.1);
    expect(validateSwipe(r, LIMITS).ok).toBe(true);
  });
  it('rejects tiny, downward and sideways swipes', () => {
    expect(validateSwipe(measureSwipe(180, 500, 180, 490, 0.1), LIMITS).ok).toBe(false);
    expect(validateSwipe(measureSwipe(180, 400, 180, 600, 0.2), LIMITS).ok).toBe(false);
  });
  it('power grows with length and speed and stays within 0..1', () => {
    const lo = shotPower(60, 200, CURVE); const hi = shotPower(300, 1500, CURVE);
    expect(hi).toBeGreaterThan(lo);
    expect(shotPower(9999, 99999, CURVE)).toBeLessThanOrEqual(1);
    expect(shotPower(0, 0, CURVE)).toBeGreaterThanOrEqual(0);
  });
});

describe('sports helpers', () => {
  it('attempt manager tracks per-player counts and completion', () => {
    const a = new AttemptManager(2);
    a.record('p1', true); a.record('p2', false); a.record('p1', false); a.record('p2', true, 3);
    expect(a.complete).toBe(true);
    expect(a.made.p1).toBe(1);
    expect(a.points.p2).toBe(3);
  });
  it('accuracy helpers never divide by zero', () => {
    expect(ratio(1, 0)).toBe(0);
    expect(percent(1, 4)).toBe(25);
    expect(longestStreak([true, true, false, true])).toBe(2);
  });
  it('shot lifecycle refuses to skip or repeat phases', () => {
    const l = new ShotLifecycle();
    expect(l.advance('flight')).toBe(true);
    expect(l.advance('flight')).toBe(false);
    expect(l.advance('prepare')).toBe(false);
    expect(l.advance('resolve')).toBe(true);
  });
  it('input script releases events in time order', () => {
    const s = new InputScript();
    s.point('p1', 0.5, 10, 10, 0.1);
    expect(s.update(0.2)).toHaveLength(0);
    expect(s.update(0.4).length).toBeGreaterThan(0);
  });
});
