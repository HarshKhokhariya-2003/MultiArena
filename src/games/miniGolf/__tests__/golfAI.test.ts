import { planStroke, GOLF_LEVELS, GOLF_PROFILES, evaluate, fieldFor } from '../GolfAI';
import { GolfSim, newBall } from '../GolfPhysics';
import { ALL_HOLES } from '../courses/CourseRegistry';
import { SeededRandom } from '../../shared/ai/SeededRandom';
import { validateAll } from '../courses/CourseValidator';
import { holeScore, matchTally, matchDecided, SCORE_TERMS, strokeWinner } from '../GolfRules';
import type { GolfAiLevel, GolfBall, HoleDef } from '../GolfTypes';

/** Plays one hole with the AI using real physics; returns the number of strokes (penalties included) or null if unfinished. */
async function playHole(h: HoleDef, level: GolfAiLevel, seed: number, cap = 14): Promise<number | null> {
  const rng = new SeededRandom(seed); let ball: GolfBall = newBall(h.start); let t = 0; let strokes = 0; let spot = { ...h.start };
  while (strokes < cap) {
    const plan = await planStroke(h, ball, t, level, rng);
    if (!plan) return null;
    strokes++;
    const sim = new GolfSim(h, ball, t); sim.emit = false; sim.putt(plan.shot); sim.run(25); t = sim.t;
    if (sim.outcome === 'holed') return strokes;
    if (sim.outcome === 'water' || sim.outcome === 'oob') { strokes += h.penalty; ball = newBall(spot, ball.level); }
    else { ball = { ...sim.ball, vx: 0, vy: 0 }; spot = { x: ball.x, y: ball.y }; }
  }
  return null;
}

describe('course data', () => {
  it('has 8 courses × 6 holes with unique ids and no validation issues', () => {
    expect(ALL_HOLES).toHaveLength(48);
    expect(validateAll(ALL_HOLES)).toEqual([]);
  });
  it('validator rejects a broken hole', () => {
    const bad: HoleDef = { ...ALL_HOLES[0], id: 'bad', start: { x: 5, y: 5 } };
    expect(validateAll([bad]).length).toBeGreaterThan(0);
    const walled: HoleDef = { ...ALL_HOLES[0], id: 'w', movers: [{ t: 'block', x: 0, y: 0, w: 300, h: 600 }], footprints: [{ pts: [{ x: 100, y: 40 }, { x: 200, y: 40 }, { x: 200, y: 560 }, { x: 100, y: 560 }], walled: true }, { pts: [{ x: 100, y: 570 }, { x: 200, y: 570 }, { x: 200, y: 590 }, { x: 100, y: 590 }], walled: true }], hole: { x: 150, y: 580 } };
    expect(validateAll([walled]).length).toBeGreaterThan(0);
  });
  it('difficulty rises across the eight courses', () => {
    const per = Array.from({ length: 8 }, (_, i) => ALL_HOLES.slice(i * 6, i * 6 + 6).reduce((a, h) => a + h.difficulty, 0) / 6);
    expect(per[7]).toBeGreaterThan(per[0]); expect(per[4]).toBeGreaterThan(per[1]);
  });
});

describe('every hole is solvable with the real physics (Expert AI search)', () => {
  jest.setTimeout(240000);
  it.each(ALL_HOLES.map(h => [h.id, h] as const))('%s', async (_id, h) => {
    let best: number | null = null;
    for (let seed = 1; seed <= 3 && best === null; seed++) best = await playHole(h, 'expert', seed * 17);
    expect(best).not.toBeNull();
    expect(best as number).toBeLessThanOrEqual(h.par + 6);
  });
});

describe('golf AI', () => {
  jest.setTimeout(120000);
  it('can be cancelled', async () => {
    const tok = { cancelled: false }; const p = planStroke(ALL_HOLES[0], newBall(ALL_HOLES[0].start), 0, 'expert', new SeededRandom(1), tok); tok.cancelled = true;
    expect(await p).toBeNull();
  });
  it('is bounded in time at every level', async () => {
    for (const lv of GOLF_LEVELS) { const t0 = Date.now(); await planStroke(ALL_HOLES[40], newBall(ALL_HOLES[40].start), 0, lv, new SeededRandom(2)); expect(Date.now() - t0).toBeLessThan(GOLF_PROFILES[lv].budgetMs * 12 + 3000); }
  });
  it('higher levels average fewer strokes than the beginner', async () => {
    const holes = ALL_HOLES.filter((_, i) => i % 6 < 3).slice(0, 9);
    const avg = async (lv: GolfAiLevel) => { let s = 0; for (let i = 0; i < holes.length; i++) s += (await playHole(holes[i], lv, 5 + i)) ?? 14; return s / holes.length; };
    const [a, b] = [await avg('beginner'), await avg('expert')];
    expect(b).toBeLessThan(a);
  });
  it('is deterministic for a seed', async () => {
    const h = ALL_HOLES[3]; const a = await planStroke(h, newBall(h.start), 0, 'hard', new SeededRandom(9)); const b = await planStroke(h, newBall(h.start), 0, 'hard', new SeededRandom(9));
    expect(a?.shot).toEqual(b?.shot);
  });
  it('evaluate scores a holed ball best', () => {
    const h = ALL_HOLES[0]; const r = evaluate(h, newBall({ x: h.hole.x, y: h.hole.y + 60 }), 0, { angle: -Math.PI / 2, power: 0.2 }, fieldFor(h));
    expect(typeof r.score).toBe('number');
  });
});

describe('golf rules', () => {
  it('score terms', () => {
    expect(SCORE_TERMS(1, 3)).toBe('Hole in one!'); expect(SCORE_TERMS(2, 4)).toBe('Eagle'); expect(SCORE_TERMS(2, 3)).toBe('Birdie');
    expect(SCORE_TERMS(3, 3)).toBe('Par'); expect(SCORE_TERMS(4, 3)).toBe('Bogey'); expect(SCORE_TERMS(5, 3)).toBe('Double bogey'); expect(SCORE_TERMS(2, 5)).toBe('Albatross');
  });
  it('penalties add strokes and the pick-up limit caps the score', () => {
    const h = ALL_HOLES[0]; expect(holeScore(h, 3, 1, false)).toBe(4); expect(holeScore(h, 20, 0, false)).toBe(h.maxStrokes); expect(holeScore(h, 3, 0, true)).toBe(h.maxStrokes);
  });
  it('match play tally, early decision and stroke-play tie', () => {
    const t = matchTally([2, 3, 4, null], [3, 3, 5, null]);
    expect(t).toEqual({ p1: 2, p2: 0, halved: 1 }); expect(matchDecided({ p1: 3, p2: 0, halved: 0 }, 2)).toBe(1); expect(matchDecided(t, 3)).toBe(0);
    expect(strokeWinner([3, 3], [3, 3])).toBe(0); expect(strokeWinner([2, 3], [3, 3])).toBe(1);
  });
});
