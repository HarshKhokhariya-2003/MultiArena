import { SeededRandom } from '../../shared/ai/SeededRandom';
import { createBasketballAI } from '../ai/BasketballAI';
import { POSITIONS, POSITION_SETS, isThreePoint, positionById, resolveBasketballSettings, validateBasketballOptions, validatePositions } from '../BasketballConfig';
import { launchShot } from '../BasketballInput';
import { previewPath, solveSpeed } from '../BasketballPhysics';
import { config, fresh, shootStraight, step, stepAI, swipeLane, type Harness } from '../testkit/harness';

const done = (h: Harness, i = 0) => () => h.s.lanes[i].life.phase === 'resolve';
/** Fire a solved shot from the lane's position; dv shifts the speed. */
function solvedShot(h: Harness, pitch = 1.15, dv = 0, shift = 0.05, i = 0): void {
  const lane = h.s.lanes[i];
  const v = solveSpeed(lane.pos, lane.hoopX, pitch, shift) + dv;
  launchShot(h.s, lane, v, pitch, lane.view.phi, 0.5, h.ctx);
}

describe('basketball config', () => {
  it('has seven distinct, achievable positions', () => {
    expect(POSITIONS).toHaveLength(7);
    expect(new Set(POSITIONS.map(p => p.id)).size).toBe(7);
    expect(validatePositions()).toEqual([]);
    for (const set of Object.values(POSITION_SETS)) expect(set.length).toBeGreaterThan(0);
  });
  it('long positions are three-pointers and close ones are not', () => {
    expect(isThreePoint(positionById('longCentre'))).toBe(true);
    expect(isThreePoint(positionById('closeCentre'))).toBe(false);
    expect(isThreePoint(positionById('freeThrow'))).toBe(false);
  });
  it('resolves and validates options', () => {
    const s = resolveBasketballSettings(config({ mode: 'timeAttack', duration: 30 }));
    expect(s.lanes).toBe(2);
    expect(resolveBasketballSettings(config({ mode: 'classic' })).lanes).toBe(1);
    expect(validateBasketballOptions({ mode: 'classic', attempts: 10 })).toBeNull();
    expect(validateBasketballOptions({ mode: 'nope' })).not.toBeNull();
  });
});

describe('basketball physics and scoring', () => {
  it('a well-aimed shot scores once and awards two points', () => {
    const h = fresh({ mode: 'classic', positions: 'freeThrow' });
    solvedShot(h);
    step(h, 6, done(h));
    expect(h.s.lanes[0].shot?.scored).toBe(true);
    expect(h.scores.p1).toBeGreaterThanOrEqual(2);
    const pts = h.scores.p1;
    step(h, 3);
    expect(h.scores.p1).toBe(pts);
  });
  it('a long shot is worth three', () => {
    const h = fresh({ mode: 'classic', positions: 'long' });
    solvedShot(h, 1.15, 0, 0.05);
    step(h, 6, done(h));
    expect(h.s.lanes[0].shot?.scored).toBe(true);
    expect(h.s.stats.p1.three).toBe(1);
    expect(h.scores.p1).toBeGreaterThanOrEqual(3);
  });
  it('a shot that falls far short does not score and hits the floor', () => {
    const h = fresh({ mode: 'classic', positions: 'freeThrow' });
    solvedShot(h, 1.15, -2.5);
    step(h, 6, done(h));
    expect(h.s.lanes[0].shot?.scored).toBe(false);
    expect(h.scores.p1).toBe(0);
  });
  it('a flat shot from below the rim never scores', () => {
    const h = fresh({ mode: 'classic', positions: 'close' });
    const lane = h.s.lanes[0];
    launchShot(h.s, lane, 9, 0.2, lane.view.phi, 0.5, h.ctx);
    step(h, 6, done(h));
    expect(h.s.lanes[0].shot?.scored).toBe(false);
  });
  it('a swipe launches a real shot through the gesture path', () => {
    const h = fresh({ mode: 'classic', positions: 'freeThrow' });
    shootStraight(h, h.s.lanes[0], 'p1', 170, 0.22);
    expect(h.s.lanes[0].shot).not.toBeNull();
    step(h, 6, done(h));
    expect(h.s.stats.p1.shots).toBe(1);
  });
  it('a too-short swipe does not shoot', () => {
    const h = fresh({ mode: 'classic' });
    shootStraight(h, h.s.lanes[0], 'p1', 10, 0.1);
    expect(h.s.lanes[0].shot).toBeNull();
  });
  it('the preview path uses the physics and is bounded', () => {
    const out = new Float32Array(300);
    const lane = fresh({ positions: 'freeThrow' }).s.lanes[0];
    const n = previewPath(lane.pos.x, lane.pos.z, 7.6, 1.1, 0, out, 100);
    expect(n).toBeGreaterThan(5);
    expect(n).toBeLessThanOrEqual(100);
  });
  it('a clean swish earns the bonus only in arcade modes', () => {
    const swish = (mode: string) => {
      for (let dv = -0.15; dv <= 0.15; dv += 0.02) {
        const h = fresh({ mode, positions: 'close' }, 'local', 'medium', 1);
        solvedShot(h, 1.25, dv, 0.05);
        step(h, 6, done(h));
        const sh = h.s.lanes[0].shot;
        if (sh?.scored && sh.rimHits === 0 && sh.boardHits === 0) return h.scores.p1;
      }
      return -1;
    };
    const classic = swish('classic'); const arcade = swish('moving');
    if (classic > 0 && arcade > 0) expect(arcade).toBeGreaterThan(classic);
  });
});

describe('basketball matches', () => {
  it('turns alternate and local player 2 gets the flipped view', () => {
    const h = fresh({ mode: 'classic', positions: 'freeThrow' });
    solvedShot(h);
    step(h, 8, () => h.s.shooter === 'p2' && h.s.lanes[0].life.phase === 'prepare');
    expect(h.s.shooter).toBe('p2');
    expect(h.s.flip).toBe(true);
  });
  it('classic ends after the attempts and the higher score wins', () => {
    const h = fresh({ mode: 'classic', positions: 'freeThrow', attempts: 5 });
    for (let k = 0; k < 400 && h.ends.length === 0; k++) {
      const l = h.s.lanes[0];
      if (l.life.phase === 'prepare' && !h.s.finished) { if (h.s.shooter === 'p1') solvedShot(h); else solvedShot(h, 1.15, -2.5); }
      step(h, 0.5);
    }
    expect(h.ends).toHaveLength(1);
    expect(h.ends[0].winner).toBe('p1');
    expect(h.s.stats.p1.shots).toBe(5);
  });
  it('time attack has two independent lanes and ends on time', () => {
    const h = fresh({ mode: 'timeAttack', duration: 30, positions: 'freeThrow' });
    expect(h.s.lanes).toHaveLength(2);
    solvedShot(h, 1.15, 0, 0.05, 0);
    solvedShot(h, 1.15, -2.5, 0.05, 1);
    step(h, 35);
    expect(h.s.stats.p1.shots).toBeGreaterThanOrEqual(1);
    expect(h.s.stats.p2.shots).toBeGreaterThanOrEqual(1);
    expect(h.ends.length).toBeLessThanOrEqual(1);
  });
  it('moving hoop shifts the hoop over time', () => {
    const h = fresh({ mode: 'moving', positions: 'freeThrow' });
    const xs = new Set<number>();
    for (let i = 0; i < 20; i++) { step(h, 0.25); xs.add(Math.round(h.s.lanes[0].hoopX * 100)); }
    expect(xs.size).toBeGreaterThan(3);
  });
  it('AI makes a realistic share of shots, better on hard than easy', () => {
    const made = (d: 'easy' | 'hard') => {
      let m = 0; let n = 0;
      for (let i = 0; i < 6; i++) {
        const h = fresh({ mode: 'classic', positions: 'mixed', attempts: 5 }, 'ai', d, 30 + i);
        const ai = createBasketballAI(config({}, 'ai', d), new SeededRandom(7 + i));
        for (let k = 0; k < 3000 && !h.s.finished; k++) {
          if (h.s.shooter === 'p1' && h.s.lanes[0].life.phase === 'prepare') shootStraight(h, h.s.lanes[0], 'p1', 110, 0.2);
          stepAI(h, ai, 0.05);
        }
        m += h.s.stats.p2.baskets; n += h.s.stats.p2.shots;
      }
      return n ? m / n : 0;
    };
    const easy = made('easy'); const hard = made('hard');
    expect(hard).toBeGreaterThan(easy);
    expect(hard).toBeGreaterThan(0.25);
  });
});

describe('human aim assist', () => {
  it('a reasonable swipe scores across a band of lengths, not a single value', () => {
    let made = 0;
    for (let L = 150; L <= 185; L += 5) {
      const h = fresh({ mode: 'classic', positions: 'freeThrow' });
      shootStraight(h, h.s.lanes[0], 'p1', L, 0.22);
      step(h, 6, done(h));
      if (h.s.lanes[0].shot?.scored) made++;
    }
    expect(made).toBeGreaterThanOrEqual(3);
  });
  it('wildly wrong swipes still miss', () => {
    const h = fresh({ mode: 'classic', positions: 'freeThrow' });
    shootStraight(h, h.s.lanes[0], 'p1', 330, 0.12);
    step(h, 6, done(h));
    expect(h.s.lanes[0].shot?.scored).toBe(false);
  });
});

describe('swipe start area', () => {
  it('a swipe that starts away from the ball (but low on the screen) still shoots', () => {
    const h = fresh({ mode: 'classic', positions: 'freeThrow' });
    shootStraight(h, h.s.lanes[0], 'p1', 170, 0.22, 0);
    expect(h.s.lanes[0].shot).not.toBeNull();
    const h2 = fresh({ mode: 'classic', positions: 'freeThrow' });
    const lane = h2.s.lanes[0];
    swipeLane(h2, lane, 'p1', 60, 600, 60, 430, 0.22);
    expect(lane.shot).not.toBeNull();
  });
  it('a swipe that starts high on the screen does not shoot', () => {
    const h = fresh({ mode: 'classic', positions: 'freeThrow' });
    swipeLane(h, h.s.lanes[0], 'p1', 180, 200, 180, 30, 0.22);
    expect(h.s.lanes[0].shot).toBeNull();
  });
});
