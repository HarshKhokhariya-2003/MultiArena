import { SeededRandom } from '../../shared/ai/SeededRandom';
import { POOL_LEVELS, aiPushOutChoice, candidates, planShot, type PoolAiLevel } from '../PoolAI';
import { PoolSim, makeBall, overlaps } from '../PoolPhysics';
import { rackEight, rackNine } from '../PoolRack';
import { initialState, legalTargets, resolveShot, syncTable } from '../PoolRules';
import { predictShot } from '../ShotPredictor';
import { TABLE } from '../PoolTypes';

const { W } = TABLE;
const noCancel = { cancelled: false };

describe('pool AI', () => {
  it('every level plays a legal break and a legal shot with the same physics', async () => {
    for (const level of POOL_LEVELS) {
      const rng = new SeededRandom(21);
      const balls = rackEight(rng);
      const st = initialState('eight');
      const brk = await planShot(balls, st, level, rng, noCancel);
      expect(brk).not.toBeNull();
      expect(brk!.place).not.toBeNull();
      expect(brk!.power).toBeGreaterThan(0.5);
      // place and play it
      balls[0].x = brk!.place!.x; balls[0].y = brk!.place!.y;
      expect(overlaps(balls.filter(b => b.id !== 0), balls[0].x, balls[0].y, -1, 0)).toBe(false);
      const sim = new PoolSim(balls); sim.strike(brk!); sim.run();
      expect(sim.record.firstContact).not.toBeNull();
    }
  }, 60000);

  it('a clear straight pot is found, aimed at the ghost ball, and sunk by the physics at Hard/Expert', async () => {
    const balls = [makeBall(0, 700, W / 2), makeBall(1, 1100, W / 2 - 50)];
    const st = initialState('eight'); st.breakPending = false; st.ballInHand = false;
    for (let i = 2; i < 16; i++) st.onTable[i] = false;
    const c = candidates(balls, [1], { banks: false, combos: false });
    expect(c.length).toBeGreaterThan(0);
    let sunk = 0;
    for (const level of ['hard', 'expert'] as PoolAiLevel[]) {
      for (let seed = 1; seed <= 4; seed++) {
        const shot = await planShot(balls, st, level, new SeededRandom(seed), noCancel);
        const sim = new PoolSim(balls); sim.strike(shot!); sim.run();
        if (sim.balls[1].status === 'pocketed') sunk++;
      }
    }
    expect(sunk).toBeGreaterThanOrEqual(5);
  }, 60000);

  it('never selects an illegal first contact when a legal ball is reachable', async () => {
    const rng = new SeededRandom(8);
    const balls = rackNine(rng);
    // scatter the table: 9-ball, so only the lowest ball is legal
    const pos = [[600, 400], [1500, 300], [1700, 800], [900, 900], [2100, 500], [1300, 1000], [1900, 250], [2200, 900], [1100, 300]];
    balls.forEach((b, i) => { if (i > 0) { b.x = pos[i - 1][0]; b.y = pos[i - 1][1]; } });
    balls[0].x = 500; balls[0].y = 640;
    const st = initialState('nine'); st.breakPending = false; st.ballInHand = false;
    for (const level of POOL_LEVELS) {
      const shot = await planShot(balls, st, level, new SeededRandom(4), noCancel);
      const sim = new PoolSim(balls); sim.strike(shot!); sim.run();
      if (level !== 'beginner') expect(sim.record.firstContact).toBe(legalTargets(st)[0]);
    }
  }, 60000);

  it('lower levels miss more often than higher ones over seeded trials', async () => {
    const trial = async (level: PoolAiLevel) => {
      let made = 0;
      for (let seed = 1; seed <= 10; seed++) {
        const r = new SeededRandom(seed);
        const balls = [makeBall(0, 600 + r.range(0, 200), 500 + r.range(0, 250)), makeBall(1, 1400 + r.range(0, 200), 500 + r.range(0, 250))];
        const st = initialState('eight'); st.breakPending = false; st.ballInHand = false; st.open = false; st.groups = ['solids', 'stripes'];
        for (let i = 2; i < 16; i++) st.onTable[i] = false;
        const shot = await planShot(balls, st, level, new SeededRandom(seed + 100), noCancel);
        const sim = new PoolSim(balls); sim.strike(shot!); sim.run();
        if (sim.balls[1].status === 'pocketed' && !sim.record.cuePocketed) made++;
      }
      return made;
    };
    const lo = await trial('beginner'); const hi = await trial('expert');
    expect(hi).toBeGreaterThan(lo);
    expect(hi).toBeGreaterThanOrEqual(4);
  }, 120000);

  it('planning can be cancelled', async () => {
    const rng = new SeededRandom(2);
    const balls = rackEight(rng); const st = initialState('eight'); st.breakPending = false; st.ballInHand = false;
    balls[0].x = 700; balls[0].y = 640;
    const token = { cancelled: false };
    const p = planShot(balls, st, 'expert', rng, token);
    token.cancelled = true;
    expect(await p).toBeNull();
  });

  it('stays within its time budget', async () => {
    const rng = new SeededRandom(2);
    const balls = rackEight(rng); const st = initialState('eight'); st.breakPending = false; st.ballInHand = false;
    balls[0].x = 700; balls[0].y = 640;
    const t = Date.now(); await planShot(balls, st, 'expert', rng, noCancel);
    expect(Date.now() - t).toBeLessThan(6000);
  }, 20000);

  it('9-ball push-out decision depends on shot quality', () => {
    const balls = [makeBall(0, 700, 640), makeBall(1, 1100, 640)];
    const st = initialState('nine'); st.breakPending = false;
    expect(aiPushOutChoice(balls, st, 'expert')).toBe(true);
  });
});

describe('shot prediction', () => {
  it('matches what the physics actually does', () => {
    const balls = [makeBall(0, 700, 640), makeBall(1, 1300, 600)];
    const shot = { angle: Math.atan2(-30, 600), power: 0.5, spinX: 0, spinY: 0 };
    const p = predictShot(balls, shot, 'standard');
    expect(p.hitBall).toBe(1);
    const sim = new PoolSim(balls); sim.strike(shot);
    let g = 0; while (sim.record.firstContact === null && g++ < 5000) sim.advance(1 / 240);
    expect(p.contact!.x).toBeCloseTo(sim.cue.x, 3);
    expect(p.contact!.y).toBeCloseTo(sim.cue.y, 3);
    expect(p.objectPath.length).toBeGreaterThan(2);
    expect(p.cueAfter.length).toBeGreaterThan(1);
    // object ball leaves along the line of centres (small throw allowed)
    const dx = balls[1].x - p.contact!.x; const dy = balls[1].y - p.contact!.y;
    const last = p.objectPath[p.objectPath.length - 1];
    const ang = Math.atan2(last.y - balls[1].y, last.x - balls[1].x);
    expect(Math.abs(ang - Math.atan2(dy, dx))).toBeLessThan(0.06);
  });
  it('reports the first cushion when nothing is hit and is empty when assistance is off', () => {
    const balls = [makeBall(0, 700, 640)];
    const p = predictShot(balls, { angle: Math.PI / 2, power: 0.6, spinX: 0, spinY: 0 }, 'standard');
    expect(p.hitBall).toBeNull(); expect(p.cushion).not.toBeNull();
    expect(predictShot(balls, { angle: 0, power: 0.6, spinX: 0, spinY: 0 }, 'off').cuePath).toHaveLength(0);
  });
  it('short assistance stops at contact; full adds a longer rebound path', () => {
    const balls = [makeBall(0, 700, 640), makeBall(1, 1300, 640)];
    const shot = { angle: 0.02, power: 0.6, spinX: 0, spinY: 0.4 };
    const s = predictShot(balls, shot, 'short'); const f = predictShot(balls, shot, 'full');
    expect(s.objectPath).toHaveLength(0);
    expect(f.objectPath.length).toBeGreaterThan(2);
  });
});

describe('duplicate result prevention (table sync)', () => {
  it('resolving the same shot twice from the same state yields the same result without mutating it', () => {
    const st = initialState('eight'); st.breakPending = false;
    const balls = rackEight(new SeededRandom(1)); balls[0].x = 600; balls[0].y = 600;
    const sim = new PoolSim(balls); sim.strike({ angle: 0, power: 0.9, spinX: 0, spinY: 0 }); sim.run();
    const a = resolveShot(st, sim.record, { called: null, pushOut: false });
    const b = resolveShot(st, sim.record, { called: null, pushOut: false });
    expect(JSON.stringify(a.state)).toBe(JSON.stringify(b.state));
    expect(st.onTable.every(Boolean)).toBe(true);
    syncTable(st, sim.balls);
    expect(st.onTable.length).toBe(16);
  });
});
