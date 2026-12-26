import { CHALLENGE_LEVELS, describeStage, findChallenge, meets, meetsAll, starsForLevel, starsForStage, unlockedLevel, type StageMetrics } from '../QuickTapChallenges';
import { EXCELLENT, GOOD, WEAK, simulateStage } from '../testKit';
import { LEVEL_PROGRESS_KEY, starsKey, storeChallenge, totalStars } from '../QuickTapSupport';

const zero: StageMetrics = { wins: 0, avgReaction: 0, taps: 0, score: 0, scorePct: 0, accuracy: 0, combo: 0 };

describe('challenge data', () => {
  it('has at least 40 levels with unique consecutive ids and five tiers of eight', () => {
    expect(CHALLENGE_LEVELS.length).toBeGreaterThanOrEqual(40);
    expect(new Set(CHALLENGE_LEVELS.map(l => l.id)).size).toBe(CHALLENGE_LEVELS.length);
    CHALLENGE_LEVELS.forEach((l, i) => expect(l.id).toBe(i + 1));
    for (let tier = 1; tier <= 5; tier++) expect(CHALLENGE_LEVELS.filter(l => l.tier === tier)).toHaveLength(8);
    expect(CHALLENGE_LEVELS.slice(0, 8).every(l => l.stages.every(s => s.mode === 'duel'))).toBe(true);
    expect(CHALLENGE_LEVELS.slice(32).every(l => l.stages.length >= 2)).toBe(true);
  });
  it('every stage has a pass condition and two stricter star conditions', () => {
    for (const l of CHALLENGE_LEVELS) {
      expect(l.name.length).toBeGreaterThan(2);
      for (const s of l.stages) {
        expect(s.pass.length).toBeGreaterThan(0);
        expect(s.stars[0].length).toBeGreaterThan(0);
        expect(s.stars[1].length).toBeGreaterThan(0);
        expect(describeStage(s).length).toBeGreaterThan(3);
        // star conditions are never easier than the pass condition on the same metric
        for (const star of [...s.stars[0], ...s.stars[1]]) {
          const base = s.pass.find(p => p.metric === star.metric);
          if (base) (star.op === '>=' ? expect(star.value).toBeGreaterThanOrEqual(base.value) : expect(star.value).toBeLessThanOrEqual(base.value));
        }
      }
    }
  });
  it('conditions evaluate with the right direction and zero reactions never satisfy a reaction limit', () => {
    expect(meets({ ...zero, taps: 30 }, { metric: 'taps', op: '>=', value: 30 })).toBe(true);
    expect(meets({ ...zero, avgReaction: 250 }, { metric: 'avgReaction', op: '<=', value: 300 })).toBe(true);
    expect(meets(zero, { metric: 'avgReaction', op: '<=', value: 300 })).toBe(false);
    expect(meetsAll({ ...zero, wins: 3, accuracy: 0.9 }, [{ metric: 'wins', op: '>=', value: 3 }, { metric: 'accuracy', op: '>=', value: 0.95 }])).toBe(false);
  });
  it('no input never passes any stage', () => {
    for (const l of CHALLENGE_LEVELS) for (const s of l.stages) expect(starsForStage(s, zero)).toBe(0);
  });
  it('lookup and unlock rules', () => {
    expect(findChallenge(7)!.name).toBe('Blink');
    expect(findChallenge(99)).toBeNull();
    expect(unlockedLevel(0)).toBe(1);
    expect(unlockedLevel(12)).toBe(13);
    expect(unlockedLevel(40)).toBe(40);
  });
  it('level stars are the lowest stage rating and any failed stage fails the level', () => {
    const lv = findChallenge(33)!;
    const ok = lv.stages.map(s => simulateStage(s, EXCELLENT));
    expect(starsForLevel(lv, ok)).toBe(3);
    expect(starsForLevel(lv, [ok[0], zero])).toBe(0);
    expect(starsForLevel(lv, [ok[0]])).toBe(0);
  });
});

describe('challenge pass conditions are achievable (simulated players)', () => {
  it('an excellent player three-stars every stage of every level', () => {
    for (const l of CHALLENGE_LEVELS) l.stages.forEach((s, i) => {
      const m = [1, 2, 3].map(seed => starsForStage(s, simulateStage(s, EXCELLENT, seed)));
      expect(`${l.id}.${i}:${Math.min(...m)}`).toBe(`${l.id}.${i}:3`);
    });
  });
  it('a good player clears most stages', () => {
    let total = 0; let cleared = 0;
    for (const l of CHALLENGE_LEVELS) for (const s of l.stages) { total++; if (starsForStage(s, simulateStage(s, GOOD, 3)) > 0) cleared++; }
    expect(cleared / total).toBeGreaterThan(0.9);
  });
  it('a weak player is stopped by the late levels but can start (difficulty rises)', () => {
    const cleared = (from: number, to: number) => CHALLENGE_LEVELS.filter(l => l.id >= from && l.id <= to).filter(l => l.stages.every(s => starsForStage(s, simulateStage(s, WEAK, 3)) > 0)).length;
    expect(cleared(1, 3)).toBeGreaterThanOrEqual(2);
    expect(cleared(33, 40)).toBeLessThanOrEqual(1);
  });
});

describe('challenge persistence', () => {
  it('raises level progress and stars only when the level was passed', () => {
    const progress: Record<string, number> = {};
    const store = { setRecord: () => false, pushHist: () => undefined, raiseProgress: (k: string, v: number) => { progress[k] = Math.max(progress[k] ?? 0, v); } };
    const lv = findChallenge(5)!;
    storeChallenge(store, lv, 0);
    expect(progress).toEqual({});
    storeChallenge(store, lv, 2);
    storeChallenge(store, lv, 1);
    expect(progress[LEVEL_PROGRESS_KEY]).toBe(5);
    expect(progress[starsKey(5)]).toBe(2);
    expect(totalStars(progress)).toBe(2);
  });
});
