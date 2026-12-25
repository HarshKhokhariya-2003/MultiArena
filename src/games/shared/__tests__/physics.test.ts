import { circleVsCircle, circleVsRect, circleVsSegment, createManifold, pointVsCircle, pointVsRect, rectVsRect } from '../physics/CollisionDetection';
import { shouldCollide } from '../physics/CollisionFilters';
import { applyForce, applyImpulse, createBody } from '../physics/PhysicsBody';
import { Category, DEFAULT_PHYSICS } from '../physics/PhysicsConstants';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { resolveCollision } from '../physics/CollisionResponse';
import * as V from '../physics/Vector2';

const kinetic = (bodies: ReturnType<typeof createBody>[]) => bodies.reduce((s, b) => s + 0.5 * b.mass * (b.velocity.x ** 2 + b.velocity.y ** 2), 0);

describe('Vector2', () => {
  it('does basic arithmetic', () => {
    expect(V.add(V.vec(1, 2), V.vec(3, 4))).toEqual({ x: 4, y: 6 });
    expect(V.sub(V.vec(5, 5), V.vec(2, 1))).toEqual({ x: 3, y: 4 });
    expect(V.scale(V.vec(2, -3), 2)).toEqual({ x: 4, y: -6 });
    expect(V.mag(V.vec(3, 4))).toBe(5);
    expect(V.dot(V.vec(1, 0), V.vec(0, 1))).toBe(0);
    expect(V.dist(V.vec(0, 0), V.vec(3, 4))).toBe(5);
  });

  it('normalizes a zero-length vector to zero instead of NaN', () => {
    expect(V.normalize(V.vec(0, 0))).toEqual({ x: 0, y: 0 });
    expect(V.normalize(V.vec(NaN, 1))).toEqual({ x: 0, y: 0 });
    const n = V.normalize(V.vec(0, -9));
    expect(n.x).toBeCloseTo(0);
    expect(n.y).toBeCloseTo(-1);
  });

  it('gives a zero direction between coincident points', () => {
    expect(V.direction(V.vec(2, 2), V.vec(2, 2))).toEqual({ x: 0, y: 0 });
  });

  it('rotates, lerps, clamps and reflects', () => {
    const r = V.rotate(V.vec(1, 0), Math.PI / 2);
    expect(r.x).toBeCloseTo(0);
    expect(r.y).toBeCloseTo(1);
    expect(V.lerp(V.vec(0, 0), V.vec(10, 20), 0.5)).toEqual({ x: 5, y: 10 });
    expect(V.mag(V.clampMag(V.vec(30, 40), 10))).toBeCloseTo(10);
    expect(V.clampMag(V.vec(1, 1), 10)).toEqual({ x: 1, y: 1 });
    expect(V.reflect(V.vec(3, -4), V.vec(0, 1))).toEqual({ x: 3, y: 4 });
    expect(V.radToDeg(V.degToRad(135))).toBeCloseTo(135);
  });

  it('reuses the output vector when given one', () => {
    const out = V.vec();
    expect(V.add(V.vec(1, 1), V.vec(1, 1), out)).toBe(out);
  });
});

describe('integration', () => {
  it('integrates velocity exactly for constant velocity', () => {
    const w = new PhysicsWorld();
    const b = w.add(createBody({ shape: { kind: 'circle', radius: 5 }, vx: 60, vy: -30 }));
    for (let i = 0; i < 60; i++) w.step(1 / 60);
    expect(b.position.x).toBeCloseTo(60, 6);
    expect(b.position.y).toBeCloseTo(-30, 6);
  });

  it('applies acceleration, forces and impulses', () => {
    const w = new PhysicsWorld();
    const b = w.add(createBody({ shape: { kind: 'circle', radius: 5 }, mass: 2 }));
    b.acceleration.x = 10;
    applyForce(b, 0, 20); // a = F/m = 10
    w.step(1);
    expect(b.velocity.x).toBeCloseTo(10);
    expect(b.velocity.y).toBeCloseTo(10);
    applyImpulse(b, 4, 0); // dv = J/m = 2
    expect(b.velocity.x).toBeCloseTo(12);
    w.step(1 / 60);
    expect(b.force).toEqual({ x: 0, y: 0 }); // forces do not persist between steps
  });

  it('ignores impulses on static and kinematic bodies', () => {
    const s = createBody({ type: 'static', shape: { kind: 'circle', radius: 1 } });
    const k = createBody({ type: 'kinematic', shape: { kind: 'circle', radius: 1 } });
    applyImpulse(s, 100, 100);
    applyImpulse(k, 100, 100);
    expect(s.velocity).toEqual({ x: 0, y: 0 });
    expect(k.velocity).toEqual({ x: 0, y: 0 });
  });

  it('applies gravity scaled per body', () => {
    const w = new PhysicsWorld({ gravity: { x: 0, y: 100 } });
    const a = w.add(createBody({ shape: { kind: 'circle', radius: 1 } }));
    const b = w.add(createBody({ shape: { kind: 'circle', radius: 1 }, gravityScale: 0 }));
    w.step(0.5);
    expect(a.velocity.y).toBeCloseTo(50);
    expect(b.velocity.y).toBe(0);
  });

  it('damps velocity exponentially and independent of step size', () => {
    const run = (dt: number) => {
      const w = new PhysicsWorld();
      const b = w.add(createBody({ shape: { kind: 'circle', radius: 1 }, vx: 100, linearDamping: 2 }));
      for (let i = 0; i < Math.round(1 / dt); i++) w.step(dt);
      return b.velocity.x;
    };
    expect(run(1 / 60)).toBeCloseTo(100 * Math.exp(-2), 4);
    expect(run(1 / 120)).toBeCloseTo(run(1 / 60), 4);
  });

  it('decelerates with ground friction and stops without reversing', () => {
    const w = new PhysicsWorld();
    const b = w.add(createBody({ shape: { kind: 'circle', radius: 1 }, vx: 30, groundFriction: 100 }));
    w.step(0.1);
    expect(b.velocity.x).toBeCloseTo(20);
    for (let i = 0; i < 30; i++) w.step(1 / 60);
    expect(b.velocity.x).toBe(0);
  });

  it('caps speed', () => {
    const w = new PhysicsWorld();
    const b = w.add(createBody({ shape: { kind: 'circle', radius: 1 }, vx: 5000, vy: 0, maxSpeed: 300 }));
    w.step(1 / 60);
    expect(Math.hypot(b.velocity.x, b.velocity.y)).toBeCloseTo(300);
    const c = w.add(createBody({ shape: { kind: 'circle', radius: 1 }, vx: 99999 }));
    w.step(1 / 60);
    expect(c.velocity.x).toBeLessThanOrEqual(DEFAULT_PHYSICS.maxSpeed + 1e-6);
  });

  it('moves kinematic bodies by velocity and never moves static bodies', () => {
    const w = new PhysicsWorld();
    const k = w.add(createBody({ type: 'kinematic', shape: { kind: 'rect', width: 10, height: 10 }, vx: 10 }));
    const s = w.add(createBody({ type: 'static', shape: { kind: 'rect', width: 10, height: 10 }, vx: 10, x: 5 }));
    w.step(1);
    expect(k.position.x).toBeCloseTo(10);
    expect(s.position.x).toBe(5);
  });

  it('integrates angular velocity with damping and a limit', () => {
    const w = new PhysicsWorld();
    const b = w.add(createBody({ shape: { kind: 'circle', radius: 1 }, angularDamping: 0 }));
    b.angularVelocity = 1000;
    w.step(1 / 60);
    expect(b.angularVelocity).toBe(b.maxAngularSpeed);
    expect(b.rotation).toBeGreaterThan(0);
  });

  it('is frame-rate independent for ballistic motion', () => {
    const sim = (dt: number) => {
      const w = new PhysicsWorld({ gravity: { x: 0, y: 200 } });
      const b = w.add(createBody({ shape: { kind: 'circle', radius: 1 }, vx: 50, vy: -100 }));
      for (let i = 0; i < Math.round(1 / dt); i++) w.step(dt);
      return b.position;
    };
    const a = sim(1 / 60);
    const c = sim(1 / 240);
    expect(a.x).toBeCloseTo(c.x, 6);
    expect(Math.abs(a.y - c.y)).toBeLessThan(1.5); // semi-implicit Euler error shrinks with dt
  });

  it('ignores non-positive and non-finite steps', () => {
    const w = new PhysicsWorld();
    const b = w.add(createBody({ shape: { kind: 'circle', radius: 1 }, vx: 10 }));
    w.step(0); w.step(-1); w.step(NaN); w.step(Infinity);
    expect(b.position.x).toBe(0);
  });

  it('recovers from invalid numbers instead of propagating them', () => {
    const w = new PhysicsWorld();
    const b = w.add(createBody({ shape: { kind: 'circle', radius: 1 }, x: 5, y: 5 }));
    b.velocity.x = NaN;
    w.step(1 / 60);
    expect(Number.isFinite(b.position.x) && Number.isFinite(b.velocity.x)).toBe(true);
    b.position.y = Infinity;
    w.step(1 / 60);
    expect(Number.isFinite(b.position.y)).toBe(true);
  });
});

describe('collision detection', () => {
  const m = createManifold();

  it('circle vs circle gives normal and depth', () => {
    expect(circleVsCircle(0, 0, 5, 8, 0, 5, m)).toBe(true);
    expect(m.nx).toBe(1);
    expect(m.depth).toBeCloseTo(2);
    expect(circleVsCircle(0, 0, 5, 10, 0, 5, m)).toBe(false); // exactly touching is not overlapping
  });

  it('handles coincident circles with a defined normal', () => {
    expect(circleVsCircle(3, 3, 2, 3, 3, 2, m)).toBe(true);
    expect(Math.hypot(m.nx, m.ny)).toBeCloseTo(1);
    expect(m.depth).toBeCloseTo(4);
  });

  it('rect vs rect resolves along the shallow axis', () => {
    expect(rectVsRect(0, 0, 10, 10, 9, 2, 10, 10, m)).toBe(true);
    expect(m.nx).toBe(1);
    expect(m.depth).toBeCloseTo(1);
    expect(rectVsRect(0, 0, 10, 10, 2, 9, 10, 10, m)).toBe(true);
    expect(m.ny).toBe(1);
    expect(rectVsRect(0, 0, 10, 10, 11, 0, 10, 10, m)).toBe(false);
  });

  it('circle vs rect: face contact', () => {
    expect(circleVsRect(14, 0, 5, 0, 0, 20, 20, m)).toBe(true); // circle right of the rect, overlapping 1
    expect(m.nx).toBeCloseTo(-1);
    expect(m.depth).toBeCloseTo(1);
  });

  it('circle vs rect: corner contact uses the closest corner, not a face', () => {
    // Rect centred at 0 with half-size 10; circle near the (10,10) corner.
    expect(circleVsRect(13, 13, 5, 0, 0, 20, 20, m)).toBe(true);
    expect(m.nx).toBeCloseTo(-Math.SQRT1_2, 5);
    expect(m.ny).toBeCloseTo(-Math.SQRT1_2, 5);
    expect(m.depth).toBeCloseTo(5 - Math.hypot(3, 3), 5);
    expect(circleVsRect(16, 16, 5, 0, 0, 20, 20, m)).toBe(false); // diagonal gap: AABB overlaps, circle does not
  });

  it('circle vs rect: centre inside pushes out the nearest face', () => {
    expect(circleVsRect(8, 0, 2, 0, 0, 20, 20, m)).toBe(true);
    expect(m.nx).toBe(-1);
    expect(m.depth).toBeCloseTo(4);
  });

  it('circle vs segment: side and end-cap contact', () => {
    expect(circleVsSegment(5, 3, 4, 0, 0, 10, 0, m)).toBe(true);
    expect(m.ny).toBeCloseTo(-1);
    expect(m.depth).toBeCloseTo(1);
    expect(circleVsSegment(12, 0, 3, 0, 0, 10, 0, m)).toBe(true); // beyond the end: end-cap
    expect(m.nx).toBeCloseTo(-1);
    expect(circleVsSegment(5, 9, 4, 0, 0, 10, 0, m)).toBe(false);
  });

  it('point tests', () => {
    expect(pointVsCircle(3, 4, 0, 0, 5)).toBe(true);
    expect(pointVsCircle(4, 4, 0, 0, 5)).toBe(false);
    expect(pointVsRect(4, -4, 0, 0, 10, 10)).toBe(true);
    expect(pointVsRect(6, 0, 0, 0, 10, 10)).toBe(false);
  });

  it('respects collision filters', () => {
    const a = createBody({ shape: { kind: 'circle', radius: 1 }, category: Category.player1, mask: Category.ball });
    const b = createBody({ shape: { kind: 'circle', radius: 1 }, category: Category.ball, mask: Category.all });
    const c = createBody({ shape: { kind: 'circle', radius: 1 }, category: Category.player2, mask: Category.all });
    expect(shouldCollide(a, b)).toBe(true);
    expect(shouldCollide(a, c)).toBe(false);
  });
});

describe('collision response', () => {
  const circle = (x: number, vx: number, mass = 1, restitution = 1) =>
    createBody({ shape: { kind: 'circle', radius: 10 }, x, vx, mass, restitution, friction: 0 });

  it('conserves momentum and does not add energy in an elastic collision', () => {
    const w = new PhysicsWorld();
    const a = w.add(circle(0, 100, 1));
    const b = w.add(circle(19, -40, 3));
    const p0 = a.mass * a.velocity.x + b.mass * b.velocity.x;
    const e0 = kinetic([a, b]);
    w.step(1 / 60);
    const p1 = a.mass * a.velocity.x + b.mass * b.velocity.x;
    expect(p1).toBeCloseTo(p0, 6);
    expect(kinetic([a, b])).toBeLessThanOrEqual(e0 + 1e-6);
  });

  it('is inelastic when restitution is 0 (bodies leave together)', () => {
    const w = new PhysicsWorld();
    const a = w.add(circle(0, 100, 1, 0));
    const b = w.add(circle(19, 0, 1, 0));
    w.step(1 / 60);
    expect(a.velocity.x).toBeCloseTo(b.velocity.x, 6);
  });

  it('uses the lower restitution of the two bodies', () => {
    const w = new PhysicsWorld();
    const a = w.add(circle(0, 100, 1, 1));
    const wall = w.add(createBody({ type: 'static', shape: { kind: 'rect', width: 10, height: 100 }, x: 14, restitution: 0.5 }));
    expect(wall.restitution).toBe(0.5);
    w.step(1 / 60);
    expect(a.velocity.x).toBeCloseTo(-50, 4);
  });

  it('does nothing to bodies that are already separating', () => {
    const a = circle(0, -10);
    const b = circle(19, 10);
    const m = { nx: 1, ny: 0, depth: 1, px: 0, py: 0 };
    expect(resolveCollision(a, b, m, DEFAULT_PHYSICS)).toBe(0);
    expect(a.velocity.x).toBe(-10);
  });

  it('pushes overlapping bodies apart in proportion to inverse mass', () => {
    const w = new PhysicsWorld();
    const light = w.add(circle(0, 0, 1));
    const heavy = w.add(circle(15, 0, 9));
    for (let i = 0; i < 20; i++) w.step(1 / 60);
    expect(heavy.position.x - light.position.x).toBeGreaterThan(19.5);
    expect(Math.abs(heavy.position.x - 15)).toBeLessThan(Math.abs(light.position.x - 0));
  });

  it('a moving kinematic paddle imparts its velocity', () => {
    const w = new PhysicsWorld();
    const ball = w.add(circle(40, 0, 0.5, 1));
    const paddle = w.add(createBody({ type: 'kinematic', shape: { kind: 'circle', radius: 10 }, x: 0, vx: 200 }));
    for (let i = 0; i < 30; i++) w.step(1 / 60);
    expect(ball.velocity.x).toBeGreaterThan(150);
    expect(paddle.velocity.x).toBe(200);
  });

  it('applies friction along the contact tangent', () => {
    const w = new PhysicsWorld();
    const rough = createBody({ shape: { kind: 'circle', radius: 10 }, x: 0, y: 0, vx: 100, vy: 50, friction: 1, restitution: 0 });
    const floor = createBody({ type: 'static', shape: { kind: 'rect', width: 400, height: 20 }, x: 0, y: 25, friction: 1 });
    w.add(rough); w.add(floor);
    rough.position.y = 6;
    w.step(1 / 60);
    expect(rough.velocity.x).toBeLessThan(100);
    expect(rough.velocity.x).toBeGreaterThan(0);
  });

  it('reports sensors without pushing anything', () => {
    const w = new PhysicsWorld();
    const ball = w.add(circle(0, 60, 1));
    w.add(createBody({ type: 'static', isSensor: true, shape: { kind: 'rect', width: 20, height: 40 }, x: 20 }));
    let sensorEvents = 0;
    for (let i = 0; i < 60; i++) { w.step(1 / 60); sensorEvents += w.getEvents().filter(e => e.sensor).length; }
    expect(sensorEvents).toBe(1); // one event per entry, not one per overlapping step
    expect(ball.velocity.x).toBeCloseTo(60);
  });
});

describe('boundaries and fast bodies', () => {
  const arena = { x: 0, y: 0, width: 200, height: 200 };

  it('keeps a ball inside the arena and reflects it', () => {
    const w = new PhysicsWorld({}, arena);
    const b = w.add(createBody({ shape: { kind: 'circle', radius: 10 }, x: 100, y: 100, vx: 300, vy: 170, restitution: 1, friction: 0 }));
    for (let i = 0; i < 600; i++) {
      w.step(1 / 60);
      expect(b.position.x).toBeGreaterThanOrEqual(10 - 1e-6);
      expect(b.position.x).toBeLessThanOrEqual(190 + 1e-6);
      expect(b.position.y).toBeGreaterThanOrEqual(10 - 1e-6);
      expect(b.position.y).toBeLessThanOrEqual(190 + 1e-6);
    }
    expect(Math.hypot(b.velocity.x, b.velocity.y)).toBeCloseTo(Math.hypot(300, 170), 3); // elastic walls keep speed
  });

  it('loses energy on restitution < 1 and never gains it', () => {
    const w = new PhysicsWorld({}, arena);
    const b = w.add(createBody({ shape: { kind: 'circle', radius: 10 }, x: 100, y: 100, vx: 300, vy: 120, restitution: 0.6 }));
    let last = Math.hypot(b.velocity.x, b.velocity.y);
    for (let i = 0; i < 300; i++) {
      w.step(1 / 60);
      const s = Math.hypot(b.velocity.x, b.velocity.y);
      expect(s).toBeLessThanOrEqual(last + 1e-6);
      last = s;
    }
  });

  it('lets bodies leave through an open side', () => {
    const w = new PhysicsWorld({}, { ...arena, closed: { top: false } });
    const b = w.add(createBody({ shape: { kind: 'circle', radius: 10 }, x: 100, y: 20, vy: -200 }));
    for (let i = 0; i < 30; i++) w.step(1 / 60);
    expect(b.position.y).toBeLessThan(0);
  });

  it('does not tunnel through a thin wall at very high speed', () => {
    const w = new PhysicsWorld();
    const wall = w.add(createBody({ type: 'static', shape: { kind: 'rect', width: 4, height: 400 }, x: 300, y: 0 }));
    const ball = w.add(createBody({ shape: { kind: 'circle', radius: 6 }, x: 0, y: 0, vx: 2400, maxSpeed: 2400, restitution: 0.9 }));
    let crossed = false;
    for (let i = 0; i < 40; i++) {
      w.step(1 / 60);
      if (ball.position.x > wall.position.x + 2) crossed = true;
    }
    expect(crossed).toBe(false);
    expect(ball.velocity.x).toBeLessThan(0);
  });

  it('does not let a fast ball pass through a paddle', () => {
    const w = new PhysicsWorld();
    w.add(createBody({ type: 'kinematic', shape: { kind: 'rect', width: 10, height: 80 }, x: 200, y: 0 }));
    const ball = w.add(createBody({ shape: { kind: 'circle', radius: 5 }, x: 0, y: 0, vx: 2000, maxSpeed: 2400 }));
    for (let i = 0; i < 30; i++) w.step(1 / 60);
    expect(ball.position.x).toBeLessThan(200);
  });

  it('resolves a corner hit without sticking or gaining speed', () => {
    const w = new PhysicsWorld();
    w.add(createBody({ type: 'static', shape: { kind: 'rect', width: 40, height: 40 }, x: 100, y: 100, restitution: 1 }));
    const ball = w.add(createBody({ shape: { kind: 'circle', radius: 8 }, x: 60, y: 60, vx: 200, vy: 200, restitution: 1, maxSpeed: 2000 }));
    const s0 = Math.hypot(ball.velocity.x, ball.velocity.y);
    for (let i = 0; i < 90; i++) w.step(1 / 60);
    expect(Math.hypot(ball.velocity.x, ball.velocity.y)).toBeLessThanOrEqual(s0 + 1e-6);
    const d = Math.hypot(ball.position.x - 100, ball.position.y - 100);
    expect(d).toBeGreaterThan(20); // left the block instead of getting stuck in it
  });

  it('does not stick two overlapping bodies together', () => {
    const w = new PhysicsWorld();
    const a = w.add(createBody({ shape: { kind: 'circle', radius: 10 }, x: 0, y: 0, restitution: 0.5 }));
    const b = w.add(createBody({ shape: { kind: 'circle', radius: 10 }, x: 3, y: 0, restitution: 0.5 }));
    for (let i = 0; i < 60; i++) w.step(1 / 60);
    expect(Math.hypot(b.position.x - a.position.x, b.position.y - a.position.y)).toBeGreaterThan(19);
  });

  it('keeps a pile of resting balls from gaining energy', () => {
    const w = new PhysicsWorld({ gravity: { x: 0, y: 600 } }, arena);
    const balls = Array.from({ length: 8 }, (_, i) => w.add(createBody({ shape: { kind: 'circle', radius: 9 }, x: 30 + i * 20, y: 20 + (i % 3) * 22, restitution: 0.3 })));
    for (let i = 0; i < 600; i++) w.step(1 / 60);
    for (const b of balls) expect(Math.hypot(b.velocity.x, b.velocity.y)).toBeLessThan(40);
  });
});

describe('broad phase', () => {
  it('sweep-and-prune finds the same contacts as checking every pair, with fewer checks', () => {
    const make = (threshold: number) => {
      const w = new PhysicsWorld({ broadPhaseThreshold: threshold });
      for (let i = 0; i < 60; i++) {
        w.add(createBody({ shape: i % 4 === 0 ? { kind: 'rect', width: 16, height: 16 } : { kind: 'circle', radius: 8 }, x: 20 + (i % 10) * 15, y: 20 + Math.floor(i / 10) * 15 }));
      }
      return w;
    };
    const naive = make(1000);
    const sap = make(0);
    naive.step(1e-6);
    sap.step(1e-6);
    expect(sap.stats.contacts).toBe(naive.stats.contacts);
    expect(naive.stats.contacts).toBeGreaterThan(20);
    expect(sap.stats.collisionChecks).toBeLessThan(naive.stats.collisionChecks);
  });

  it('stays stable with a crowded scene', () => {
    const w = new PhysicsWorld({}, { x: 0, y: 0, width: 300, height: 300 });
    const bodies = Array.from({ length: 80 }, (_, i) =>
      w.add(createBody({ shape: { kind: 'circle', radius: 7 }, x: 20 + (i % 10) * 26, y: 20 + Math.floor(i / 10) * 30, vx: ((i * 37) % 200) - 100, vy: ((i * 53) % 200) - 100, restitution: 0.8, friction: 0.1 })));
    for (let i = 0; i < 300; i++) w.step(1 / 60);
    for (const b of bodies) {
      expect(Number.isFinite(b.position.x) && Number.isFinite(b.position.y)).toBe(true);
      expect(b.position.x).toBeGreaterThanOrEqual(-1);
      expect(b.position.x).toBeLessThanOrEqual(301);
      expect(Math.hypot(b.velocity.x, b.velocity.y)).toBeLessThanOrEqual(DEFAULT_PHYSICS.maxSpeed);
    }
  });
});
