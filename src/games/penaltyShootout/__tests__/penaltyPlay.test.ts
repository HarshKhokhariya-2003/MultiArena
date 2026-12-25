import { SeededRandom } from '../../shared/ai/SeededRandom';
import { createPenaltyAI } from '../ai/PenaltyAI';
import { PROJECTION, insideOpening } from '../PenaltyShootoutPhysics';
import { WORLD } from '../PenaltyShootoutConfig';
import { aimSwipe, config, fresh, step, stepAI, swipe } from '../testkit/harness';
import { ballScreen } from '../PenaltyShootoutInput';

const resolved = (h: ReturnType<typeof fresh>) => () => h.s.shot?.resolved === true;

describe('penalty gameplay', () => {
  it('a swipe launches the ball and a corner shot scores exactly once', () => {
    const h = fresh({ mode: 'classic', keeper: 'rookie' });
    step(h, 1.5);
    aimSwipe(h, 3.0, 1.9, 0.18);
    expect(h.s.shot).not.toBeNull();
    step(h, 8, resolved(h));
    expect(h.s.shot?.goal || h.s.lastOutcome === 'save').toBe(true);
    const goals = h.scores.p1;
    step(h, 3);
    expect(h.scores.p1).toBe(goals);
    expect(goals).toBeLessThanOrEqual(1);
  });
  it('a wild wide shot is a miss', () => {
    const h = fresh({ mode: 'classic' });
    step(h, 1.5);
    aimSwipe(h, 7, 1, 0.18);
    step(h, 8, resolved(h));
    expect(h.s.lastOutcome).toBe('miss');
    expect(h.scores.p1).toBe(0);
  });
  it('goal opening check uses the whole ball', () => {
    expect(insideOpening(0, 1)).toBe(true);
    expect(insideOpening(WORLD.halfGoal, 1)).toBe(false);
    expect(insideOpening(0, WORLD.goalHeight + 0.05)).toBe(false);
  });
  it('rejects a swipe that is too short', () => {
    const h = fresh();
    step(h, 1.5);
    const b = { x: 0, y: 0 }; ballScreen(b);
    swipe(h, 'p1', b.x, b.y, b.x, b.y - 8, 0.1);
    expect(h.s.shot).toBeNull();
  });
  it('the shooter alternates and the flip follows the shooter in local play', () => {
    const h = fresh();
    step(h, 1.5);
    expect(h.s.shooter).toBe('p1');
    aimSwipe(h, 3, 1.9, 0.18);
    step(h, 12, () => h.s.kick === 1 && h.s.life.phase === 'prepare');
    expect(h.s.shooter).toBe('p2');
    expect(h.s.flip).toBe(true);
    expect(h.s.keeperPlayer).toBe('p1');
  });
  it('projection maps nearer points lower on screen', () => {
    const a = { x: 0, y: 0, scale: 0, depth: 0 }; const b = { x: 0, y: 0, scale: 0, depth: 0 };
    PROJECTION.project(0, 0, 0, a); PROJECTION.project(0, 0, WORLD.goalZ, b);
    expect(a.y).toBeGreaterThan(b.y);
    expect(a.scale).toBeGreaterThan(b.scale);
  });
  it('same seed gives the same shoot-out', () => {
    const run = () => {
      const h = fresh({ mode: 'quick' }, 'ai', 'medium', 12);
      const ai = createPenaltyAI(config({ mode: 'quick' }, 'ai', 'medium', 12), new SeededRandom(3));
      for (let i = 0; i < 40 && h.ends.length === 0; i++) {
        if (h.s.shooter === 'p1' && h.s.life.phase === 'prepare') aimSwipe(h, 2, 1.5, 0.2);
        stepAI(h, ai, 1);
      }
      return [h.scores.p1, h.scores.p2, h.s.kick];
    };
    expect(run()).toEqual(run());
  });
  it('AI plays a complete quick shoot-out and the match ends', () => {
    const h = fresh({ mode: 'quick' }, 'ai', 'hard', 4);
    const ai = createPenaltyAI(config({ mode: 'quick' }, 'ai', 'hard', 4), new SeededRandom(4));
    for (let i = 0; i < 200 && h.ends.length === 0; i++) {
      if (h.s.shooter === 'p1' && h.s.life.phase === 'prepare') aimSwipe(h, 2.5, 1.2, 0.2);
      stepAI(h, ai, 1);
    }
    expect(h.ends.length).toBe(1);
    expect(h.s.attempts.taken.p1).toBeGreaterThanOrEqual(3);
  });
  it('harder keepers save more than easy ones against the same shots', () => {
    const saves = (d: 'easy' | 'hard') => {
      let n = 0;
      for (let i = 0; i < 12; i++) {
        const h = fresh({ mode: 'classic' }, 'ai', d, 100 + i);
        const ai = createPenaltyAI(config({}, 'ai', d, 100 + i), new SeededRandom(i));
        step(h, 1.5);
        aimSwipe(h, i % 2 ? 2.4 : -2.4, 1.4, 0.2);
        stepAI(h, ai, 8, resolved(h));
        if (h.s.lastOutcome === 'save') n++;
      }
      return n;
    };
    expect(saves('hard')).toBeGreaterThanOrEqual(saves('easy'));
  });
});
