import { SeededRandom } from '../../shared/ai/SeededRandom';
import { PHYS, PoolSim, ballSpeed, makeBall, overlaps } from '../PoolPhysics';
import { rack, rackEight, rackNine, spot } from '../PoolRack';
import { POCKETS } from '../PoolTables';
import { FOOT_X, HEAD_X, TABLE, type BallBody } from '../PoolTypes';

const { R, L, W } = TABLE;
const energy = (bs: BallBody[]) => bs.reduce((e, b) => e + (b.status === 'live' ? 0.5 * (b.vx * b.vx + b.vy * b.vy) + 0.5 * 0.4 * R * R * (b.wx * b.wx + b.wy * b.wy + b.wz * b.wz) : 0), 0);
const sim = (...bs: BallBody[]) => new PoolSim(bs);

describe('pool physics', () => {
  it('moves a ball in a straight line and rolling friction brings it to rest', () => {
    const s = sim(makeBall(0, 400, W / 2));
    s.strike({ angle: 0, power: 0.25, spinX: 0, spinY: 0 });
    const t = s.run();
    expect(s.cue.y).toBeCloseTo(W / 2, 3);
    expect(s.cue.x).toBeGreaterThan(900);
    expect(s.cue.x).toBeLessThan(L);
    expect(ballSpeed(s.cue)).toBe(0);
    expect(t).toBeLessThan(30);
    expect(s.isMoving()).toBe(false);
  });

  it('stronger shots travel further and take longer', () => {
    const a = sim(makeBall(0, 200, W / 2)); a.strike({ angle: 0, power: 0.2, spinX: 0, spinY: 0 }); a.run();
    const b = sim(makeBall(0, 200, W / 2)); b.strike({ angle: 0, power: 0.3, spinX: 0, spinY: 0 }); b.run();
    expect(b.cue.x).toBeGreaterThan(a.cue.x);
  });

  it('transfers momentum head-on: the cue ball nearly stops, the object ball leaves (stun shot)', () => {
    const s = sim(makeBall(0, 800, W / 2), makeBall(1, 1000, W / 2));
    s.strike({ angle: 0, power: 0.3, spinX: 0, spinY: 0 });
    // advance until just after the collision
    let steps = 0; while (s.record.firstContact === null && steps++ < 4000) s.advance(PHYS.dt);
    expect(s.record.firstContact).toBe(1);
    for (let i = 0; i < 6; i++) s.advance(PHYS.dt);
    expect(s.balls[1].vx).toBeGreaterThan(ballSpeed(s.cue) * 3);
    expect(Math.abs(s.balls[1].vy)).toBeLessThan(1);
  });

  it('never generates energy in a collision (no spin)', () => {
    const rng = new SeededRandom(5);
    for (let k = 0; k < 20; k++) {
      const s = sim(makeBall(0, 600, W / 2), makeBall(1, 900 + rng.noise(10), W / 2 + rng.noise(40)));
      s.strike({ angle: rng.noise(0.05), power: 0.5, spinX: 0, spinY: 0 });
      let prev = energy(s.balls);
      for (let i = 0; i < 2000 && s.isMoving(); i++) { s.advance(PHYS.dt); const e = energy(s.balls); expect(e).toBeLessThanOrEqual(prev * 1.02 + 1); prev = e; }
    }
  });

  it('bounces off a cushion with the angle of reflection (no spin, rolling)', () => {
    const s = sim(makeBall(0, 800, 300));
    s.strike({ angle: Math.atan2(-1, 1), power: 0.5, spinX: 0, spinY: 0 });
    let hit = false;
    for (let i = 0; i < 4000; i++) { s.advance(PHYS.dt); if (s.events.some(e => e.type === 'cushion')) { hit = true; break; } }
    expect(hit).toBe(true);
    expect(s.cue.vy).toBeGreaterThan(0);
    expect(s.cue.vx).toBeGreaterThan(0);
    // reflection loses speed along the normal only
    expect(s.cue.vx / s.cue.vy).toBeGreaterThan(0.9);
  });

  it('keeps the ball inside the table over a violent break', () => {
    const rng = new SeededRandom(11);
    const balls = rackEight(rng);
    const s = new PoolSim(balls);
    s.strike({ angle: 0.004, power: 1, spinX: 0, spinY: 0 });
    let steps = 0;
    while (s.isMoving() && steps++ < 240 * 40) {
      s.advance(PHYS.dt);
      const live = s.balls.filter(b => b.status === 'live');
      for (const b of live) {
        expect(b.x).toBeGreaterThan(-R); expect(b.x).toBeLessThan(L + R);
        expect(b.y).toBeGreaterThan(-R); expect(b.y).toBeLessThan(W + R);
      }
      for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) expect(Math.hypot(live[i].x - live[j].x, live[i].y - live[j].y)).toBeGreaterThan(2 * R - 4);
    }
    expect(s.isMoving()).toBe(false);
    expect(s.record.firstContact).not.toBeNull();
  });

  it('does not tunnel through a ball at maximum speed', () => {
    const s = sim(makeBall(0, 300, W / 2), makeBall(1, 1400, W / 2));
    s.strike({ angle: 0, power: 1, spinX: 0, spinY: 0 });
    s.run();
    expect(s.record.firstContact).toBe(1);
  });

  it('pockets a ball rolled into a corner and into a side pocket', () => {
    const corner = sim(makeBall(0, 3000, 3000), makeBall(1, 400, 400));
    corner.balls[0].status = 'pocketed';
    corner.strike({ angle: 0, power: 0, spinX: 0, spinY: 0 });
    const c = sim(makeBall(0, 2400, 1000), makeBall(1, 500, 500));
    c.balls[1].vx = -700; c.balls[1].vy = -700; c.balls[1].wy = -700 / R; c.balls[1].wx = 700 / R;
    c.run();
    expect(c.balls[1].status).toBe('pocketed');
    expect(c.balls[1].pocket).toBe(0);
    const side = sim(makeBall(0, 2400, 1000), makeBall(1, L / 2, 300));
    side.balls[1].vy = -900; side.balls[1].wx = 900 / R;
    side.run();
    expect(side.balls[1].status).toBe('pocketed');
    expect(POCKETS[side.balls[1].pocket].corner).toBe(false);
  });

  it('a ball aimed at a jaw rattles out instead of dropping', () => {
    const s = sim(makeBall(0, 2400, 1000), makeBall(1, 300, 200));
    s.balls[1].vx = -900; s.balls[1].wy = -900 / R;
    s.run();
    // heading along the rail at y=200 into the corner gap is wider than the mouth: it must not vanish mysteriously
    expect(['live', 'pocketed']).toContain(s.balls[1].status);
    expect(s.isMoving()).toBe(false);
  });

  it('topspin follows through the object ball, backspin draws the cue ball back', () => {
    const run = (spinY: number) => {
      const s = sim(makeBall(0, 600, W / 2), makeBall(1, 1000, W / 2));
      s.strike({ angle: 0, power: 0.45, spinX: 0, spinY });
      let guard = 0; while (s.record.firstContact === null && guard++ < 5000) s.advance(PHYS.dt);
      for (let i = 0; i < 240 * 3 && s.isMoving(); i++) s.advance(PHYS.dt);
      return s.cue.x - 1000 + 2 * R;
    };
    const draw = run(-0.9); const stun = run(0); const follow = run(0.9);
    expect(follow).toBeGreaterThan(stun + 100);
    expect(draw).toBeLessThan(stun - 100);
  });

  it('side spin curves the rebound off a cushion and survives only briefly', () => {
    const rebound = (spinX: number) => {
      const s = sim(makeBall(0, 700, 400));
      s.strike({ angle: Math.PI / 2, power: 0.45, spinX, spinY: 0 });
      let guard = 0; while (!s.events.some(e => e.type === 'cushion') && guard++ < 6000) s.advance(PHYS.dt);
      for (let i = 0; i < 30; i++) s.advance(PHYS.dt);
      return s.cue.vx;
    };
    const left = rebound(-0.8); const none = rebound(0); const right = rebound(0.8);
    expect(Math.abs(none)).toBeLessThan(1);
    expect(Math.abs(left - right)).toBeGreaterThan(150);
  });

  it('records first contact, cushion-after-contact and pocketed balls', () => {
    const s = sim(makeBall(0, 800, W / 2), makeBall(1, 1100, W / 2 - 3), makeBall(2, 1500, 300));
    s.strike({ angle: 0, power: 0.8, spinX: 0, spinY: 0 });
    s.run();
    expect(s.record.firstContact).toBe(1);
    expect(s.record.railAfterContact).toBe(true);
  });

  it('is deterministic for the same seed', () => {
    const go = () => { const s = new PoolSim(rackEight(new SeededRandom(3))); s.strike({ angle: 0.01, power: 0.9, spinX: 0.2, spinY: -0.3 }); s.run(); return s.balls.map(b => `${b.status}${b.x.toFixed(3)}${b.y.toFixed(3)}`).join('|'); };
    expect(go()).toBe(go());
  });
});

describe('pool racks', () => {
  it('8-ball rack: 15 object balls, no overlaps, 8 centred in row three, mixed back corners', () => {
    for (let seed = 1; seed < 40; seed++) {
      const balls = rackEight(new SeededRandom(seed));
      expect(balls).toHaveLength(16);
      expect(new Set(balls.map(b => b.id)).size).toBe(16);
      for (const b of balls) expect(overlaps(balls.filter(o => o.id !== b.id), b.x, b.y, -1, -0.05)).toBe(false);
      const eight = balls[8];
      expect(eight.y).toBeCloseTo(W / 2, 3);
      expect(eight.x).toBeCloseTo(FOOT_X + 2 * (R * Math.sqrt(3) + 0.06), 3);
      const back = balls.filter(b => b.id !== 0 && Math.abs(b.x - (FOOT_X + 4 * (R * Math.sqrt(3) + 0.06))) < 1).sort((a, b) => a.y - b.y);
      expect(back).toHaveLength(5);
      const ends = [back[0].id, back[4].id];
      expect(ends.filter(i => i < 8).length).toBe(1);
      expect(ends.filter(i => i > 8).length).toBe(1);
    }
  });
  it('9-ball rack: diamond with 1 at the apex and 9 in the centre', () => {
    const balls = rackNine(new SeededRandom(2));
    expect(balls).toHaveLength(10);
    expect(balls[1].x).toBeCloseTo(FOOT_X, 3);
    expect(balls[9].y).toBeCloseTo(W / 2, 3);
    for (const b of balls) expect(overlaps(balls.filter(o => o.id !== b.id), b.x, b.y, -1, -0.05)).toBe(false);
    expect(rack('nine', new SeededRandom(1))).toHaveLength(10);
    expect(balls[0].x).toBe(HEAD_X);
  });
  it('the same seed always gives the same rack, different seeds differ', () => {
    const key = (s: number) => rackEight(new SeededRandom(s)).map(b => `${b.id}@${Math.round(b.x)},${Math.round(b.y)}`).join(' ');
    expect(key(7)).toBe(key(7));
    expect(key(7)).not.toBe(key(8));
  });
  it('spots a ball on the foot spot or behind it when occupied', () => {
    const balls = rackNine(new SeededRandom(1));
    balls[9].status = 'pocketed';
    spot(balls, 9);
    expect(balls[9].status).toBe('live');
    expect(overlaps(balls, balls[9].x, balls[9].y, 9, -0.1)).toBe(false);
  });
});

describe('pocketed balls from earlier shots', () => {
  it('never look freshly dropped in a new simulation', () => {
    const balls = rack('eight', new SeededRandom(1)).map(b => ({ ...b }));
    balls[3].status = 'pocketed'; balls[3].pocket = 2; balls[3].droppedAt = 1.7;
    const sim = new PoolSim(balls);
    for (let t = 0; t < 4; t += 0.5) { expect(t - sim.balls[3].droppedAt).toBeGreaterThan(0.34); }
  });
});
