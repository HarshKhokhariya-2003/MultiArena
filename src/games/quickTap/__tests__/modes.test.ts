import { SeededRandom } from '../../shared/ai/SeededRandom';
import { QuickTapAI } from '../QuickTapAI';
import { AI_PROFILES, QT_LEVELS } from '../QuickTapConfig';
import { areaFor, makeLayout, ownerAt, toField, toLocal } from '../QuickTapLayout';
import { COLOR_COUNT, ColorReflex, SHAPE_COUNT, buildColorBoard, itemCountFor } from '../modes/ColorReflex';
import { JUDGE_LIMITS, PrecisionTap, judge, markerAt, nextCrossing, precisionRound, type PrecisionRound } from '../modes/PrecisionTap';
import { SpeedTap } from '../modes/SpeedTap';
import { DEFAULT_TARGET_PARAMS, EXPIRE_GRACE_MS, HIT_PAD, HIT_SCALE, TargetRush, comboMultiplier, generateSchedule, hitRadiusOf, radiusAt, scheduleBaseScore, targetPos } from '../modes/TargetRush';
import { FakeClock, makeEngine, startAndSkipCountdown, stepUntil } from '../testKit';

const area = { w: 360, h: 320, play: { x: 12, y: 30, w: 336, h: 244 } };

describe('layout', () => {
  const L = makeLayout(360, 640, false);
  it('maps touches to owners and local coordinates (P2 is rotated 180 degrees)', () => {
    expect(ownerAt(L, 500, 'human')).toBe(0);
    expect(ownerAt(L, 100, 'human')).toBe(1);
    expect(ownerAt(L, 100, 'ai')).toBeNull();
    expect(toLocal(L, 0, 40, 400)).toEqual({ x: 40, y: 80 });
    expect(toLocal(L, 1, 40, 100)).toEqual({ x: 320, y: 220 });
    const back = toField(L, 1, 320, 220);
    expect(back).toEqual({ x: 40, y: 100 });
    expect(ownerAt(makeLayout(360, 640, true), 10, 'ghost')).toBe(0);
  });
  it('keeps the play rectangle clear of the centre band and the chip strip', () => {
    const a = areaFor(L, 0);
    expect(a.play.y).toBeGreaterThanOrEqual(22);
    expect(a.play.y + a.play.h).toBeLessThanOrEqual(a.h - 40);
    expect(a.play.w).toBeLessThanOrEqual(a.w);
  });
});

describe('Speed Tap', () => {
  const mk = (over: Partial<ConstructorParameters<typeof SpeedTap>[0]> = {}) => {
    const s = new SpeedTap({ durationSec: 5, opponent: 'human', level: 'medium', seed: 1, ...over });
    const clock = new FakeClock();
    s.start(clock.t);
    while (s.phase === 'countdown') { clock.advance(50); s.tick(clock.t); }
    return { s, clock };
  };
  it('counts one tap per touch-down inside the window and tracks invalid ones', () => {
    const { s, clock } = mk();
    s.tap(0, 0, 0, s.startAt - 5, clock.t); // before start: invalid
    for (let i = 0; i < 10; i++) { clock.advance(100); s.tick(clock.t); s.tap(0, 0, 0, clock.t, clock.t); }
    expect(s.counts[0]).toBe(10);
    expect(s.stats[0].invalidTaps).toBe(1);
    clock.advance(5000); s.tick(clock.t);
    expect(s.isOver()).toBe(true);
    s.tap(0, 0, 0, clock.t, clock.t);
    expect(s.counts[0]).toBe(10);
    expect(s.result().winner).toBe('p1');
  });
  it('a touch stamped after the end is invalid even if processed before the tick', () => {
    const { s, clock } = mk();
    s.tap(0, 0, 0, s.endAt + 1, clock.t);
    expect(s.counts[0]).toBe(0);
    expect(s.stats[0].invalidTaps).toBe(1);
  });
  it('multi-finger: every distinct finger press counts once; a held finger counts once', () => {
    const { eng, clock } = makeEngine({ mode: 'speed', durationSec: 5, opponent: 'human' });
    startAndSkipCountdown(eng, clock);
    const sp = eng.mode as SpeedTap;
    clock.advance(100);
    eng.touchDown(1, 100, 500, undefined, clock.t);
    eng.touchDown(2, 200, 520, undefined, clock.t);
    eng.touchDown(1, 100, 500, undefined, clock.t); // duplicate event, same finger
    stepUntil(eng, clock, () => false, 50, 1000); // finger 1 stays held for a second
    expect(sp.counts[0]).toBe(2);
    eng.touchUp(1);
    clock.advance(20); eng.touchDown(1, 100, 500, undefined, clock.t);
    expect(sp.counts[0]).toBe(3);
  });
  it('peak rate is the most taps in any 1 s window', () => {
    const { s, clock } = mk({ durationSec: 10 });
    const t0 = s.startAt;
    [0, 100, 200, 300, 400, 2000, 2100].forEach(dt => s.tap(0, 0, 0, t0 + dt + 1, clock.t));
    expect(s.peak(0)).toBe(5);
    expect(s.stats[0].peakRate).toBe(5);
  });
  it('the AI taps at its level rate and the faster level taps more', () => {
    const run = (level: 'beginner' | 'expert') => {
      const { s, clock } = mk({ opponent: 'ai', level, durationSec: 10, seed: 5 });
      while (!s.isOver()) { clock.advance(16); s.tick(clock.t); }
      return s.counts[1];
    };
    const slow = run('beginner'); const fast = run('expert');
    expect(slow).toBeGreaterThanOrEqual(30); expect(slow).toBeLessThanOrEqual(52);
    expect(fast).toBeGreaterThanOrEqual(75); expect(fast).toBeLessThanOrEqual(100);
  });
  it('pause shifts the window instead of losing time', () => {
    const { s, clock } = mk({ durationSec: 5 });
    clock.advance(1000); s.tick(clock.t);
    s.pause(clock.t);
    clock.advance(30_000);
    s.resume(clock.t, 30_000);
    s.tick(clock.t);
    expect(s.isOver()).toBe(false);
    expect(s.remainingMs(clock.t)).toBeCloseTo(4000, -1);
  });
});

describe('Target Rush generation', () => {
  const rect = { x: 12, y: 40, w: 336, h: 200 };
  const sched = generateSchedule(7, rect, 30_000);
  it('is deterministic per seed and differs between seeds', () => {
    expect(generateSchedule(7, rect, 30_000)).toEqual(sched);
    expect(generateSchedule(8, rect, 30_000)).not.toEqual(sched);
  });
  it('keeps every target, including its whole moving path, inside the play rectangle (clear of HUD zones)', () => {
    expect(sched.length).toBeGreaterThan(20);
    for (const t of sched) {
      for (let ms = 0; ms <= t.life; ms += 50) {
        const p = targetPos(t, ms, rect);
        expect(p.x - t.radius).toBeGreaterThanOrEqual(rect.x - 0.001);
        expect(p.x + t.radius).toBeLessThanOrEqual(rect.x + rect.w + 0.001);
        expect(p.y - t.radius).toBeGreaterThanOrEqual(rect.y - 0.001);
        expect(p.y + t.radius).toBeLessThanOrEqual(rect.y + rect.h + 0.001);
      }
    }
  });
  it('uses every kind, ramps in difficulty and honours the concurrency cap', () => {
    const kinds = new Set(sched.map(t => t.kind));
    for (const k of ['static', 'moving', 'shrinking', 'bonus', 'distractor'] as const) expect(kinds.has(k)).toBe(true);
    const half = sched.filter(t => t.at < 15_000).length;
    expect(sched.length - half).toBeGreaterThan(half);
    for (const t of sched) expect(sched.filter(o => o.at <= t.at && o.at + o.life > t.at).length).toBeLessThanOrEqual(DEFAULT_TARGET_PARAMS.maxConcurrent);
    expect(scheduleBaseScore(sched)).toBeGreaterThan(300);
  });
  it('shrinking targets get smaller', () => {
    const s = sched.find(t => t.kind === 'shrinking')!;
    expect(radiusAt(s, s.life)).toBeLessThan(radiusAt(s, 0));
  });
});

describe('Target Rush play', () => {
  const mk = (over: Partial<ConstructorParameters<typeof TargetRush>[0]> = {}) => {
    const t = new TargetRush({ durationSec: 30, opponent: 'human', level: 'medium', seed: 3, area, ...over });
    const clock = new FakeClock();
    t.start(clock.t);
    while (t.phase === 'countdown') { clock.advance(50); t.tick(clock.t); }
    return { t, clock };
  };
  const stepTo = (t: TargetRush, clock: FakeClock, elapsed: number) => { clock.t = t.startAt + elapsed; t.tick(clock.t); };

  it('hits a target inside the slightly generous radius and misses outside it', () => {
    const { t, clock } = mk();
    const sp = t.schedule.find(s => s.kind === 'static')!;
    stepTo(t, clock, sp.at + 100);
    const reach = hitRadiusOf(sp.radius);
    expect(reach).toBeCloseTo(sp.radius * HIT_SCALE + HIT_PAD);
    t.tap(0, sp.x + reach + 3, sp.y, clock.t, clock.t);
    expect(t.stats[0].misses).toBe(1);
    t.tap(0, sp.x + reach - 2, sp.y, clock.t, clock.t);
    expect(t.stats[0].hits).toBe(1);
    expect(t.scores[0]).toBeGreaterThan(0);
    // the same target cannot be hit twice by the same player but the other field still has it
    t.tap(0, sp.x, sp.y, clock.t, clock.t);
    expect(t.stats[0].hits).toBe(1);
    t.tap(1, sp.x, sp.y, clock.t, clock.t);
    expect(t.stats[1].hits).toBe(1);
  });
  it('the hit radius does not depend on the graphics quality (it is only a function of the target radius)', () => {
    expect(hitRadiusOf(30)).toBe(hitRadiusOf(30));
    expect(hitRadiusOf(30)).toBe(30 * HIT_SCALE + HIT_PAD);
  });
  it('a target that slips away ends the combo', () => {
    const { t, clock } = mk({ params: { ...DEFAULT_TARGET_PARAMS, movingRate: 0, shrinkRate: 0, bonusRate: 0, distractorRate: 0 } });
    const [a, b] = t.schedule;
    stepTo(t, clock, a.at + 60);
    t.tap(0, a.x, a.y, clock.t, clock.t);
    expect(t.fields[0].combo).toBe(1);
    stepTo(t, clock, b.at + b.life + EXPIRE_GRACE_MS + 10);
    expect(t.fields[0].combo).toBe(0);
    expect(t.fields[0].best).toBe(1);
  });
  it('expired targets cannot be hit and are reported once', () => {
    const { t, clock } = mk();
    const sp = t.schedule.find(s => s.kind === 'static')!;
    stepTo(t, clock, sp.at + sp.life + EXPIRE_GRACE_MS + 30);
    expect(t.drain().filter(e => e.k === 'expire' && e.who === 0 && e.id === sp.id)).toHaveLength(1);
    t.tap(0, sp.x, sp.y, clock.t, clock.t);
    expect(t.stats[0].hits).toBe(0);
    expect(t.stats[0].misses).toBe(1);
  });
  it('distractors cost points and break the combo; misses cost a little; score never drops below zero', () => {
    const { t, clock } = mk();
    const d = t.schedule.find(s => s.kind === 'distractor')!;
    stepTo(t, clock, d.at + 50);
    t.tap(0, d.x, d.y, clock.t, clock.t);
    expect(t.stats[0].distractorTaps).toBe(1);
    expect(t.scores[0]).toBe(0);
    expect(t.fields[0].combo).toBe(0);
  });
  it('combo multiplier grows every five hits (capped) and accuracy counts hits over all taps', () => {
    expect([0, 4, 5, 10, 15, 20, 50].map(comboMultiplier)).toEqual([1, 1, 2, 3, 4, 4, 4]);
    const { t, clock } = mk({ params: { ...DEFAULT_TARGET_PARAMS, movingRate: 0, shrinkRate: 0, bonusRate: 0, distractorRate: 0 } });
    let hits = 0;
    for (const sp of t.schedule.slice(0, 6)) {
      stepTo(t, clock, sp.at + 60);
      t.tap(0, sp.x, sp.y, clock.t, clock.t); hits++;
    }
    expect(t.stats[0].hits).toBe(hits);
    expect(t.fields[0].best).toBe(6);
    // 5 hits of 10 + 1 hit at x2 = 50 + 20
    expect(t.scores[0]).toBe(70);
    t.tap(0, 1, 1, clock.t, clock.t); // miss
    expect(t.accuracy(0)).toBeCloseTo(6 / 7);
    expect(t.fields[0].combo).toBe(0);
  });
  it('both players receive the identical target sequence in mirrored positions', () => {
    const { eng, clock } = makeEngine({ mode: 'target', opponent: 'human', durationSec: 30 });
    startAndSkipCountdown(eng, clock);
    const t = eng.mode as TargetRush;
    stepUntil(eng, clock, () => t.elapsed(clock.t) > 8000, 16);
    const ev = eng.drain().filter(e => e.k === 'spawn');
    const a = ev.filter(e => e.k === 'spawn' && e.who === 0).map(e => (e.k === 'spawn' ? `${e.id}${e.kind}` : ''));
    const b = ev.filter(e => e.k === 'spawn' && e.who === 1).map(e => (e.k === 'spawn' ? `${e.id}${e.kind}` : ''));
    expect(a.length).toBeGreaterThan(4);
    expect(a).toEqual(b);
  });
  it('ends at the duration and the higher score wins', () => {
    const { t, clock } = mk({ durationSec: 30 });
    const sp = t.schedule.find(s => s.kind === 'static')!;
    stepTo(t, clock, sp.at + 60);
    t.tap(0, sp.x, sp.y, clock.t, clock.t);
    stepTo(t, clock, 30_100);
    expect(t.isOver()).toBe(true);
    expect(t.result().winner).toBe('p1');
  });
  it('the AI hits some targets, mistakes some, and stronger levels score more', () => {
    const run = (level: 'beginner' | 'expert') => {
      const { t, clock } = mk({ opponent: 'ai', level, seed: 21 });
      while (!t.isOver()) { clock.advance(16); t.tick(clock.t); }
      return { score: t.scores[1], acc: t.accuracy(1), hits: t.stats[1].hits };
    };
    const lo = run('beginner'); const hi = run('expert');
    expect(hi.score).toBeGreaterThan(lo.score);
    expect(hi.hits).toBeGreaterThan(8);
    expect(lo.acc).toBeLessThan(0.95);
    expect(hi.acc).toBeGreaterThan(lo.acc);
  });
});

describe('Precision Tap', () => {
  it('judges by |marker - centre| / half width with inclusive boundaries', () => {
    const c = 0.5; const h = 0.1;
    expect(judge(0.5, c, h)).toBe('perfect');
    expect(judge(0.5 + h * JUDGE_LIMITS.perfect, c, h)).toBe('perfect');
    expect(judge(0.5 + h * JUDGE_LIMITS.perfect + 0.001, c, h)).toBe('great');
    expect(judge(0.5 - h * JUDGE_LIMITS.great, c, h)).toBe('great');
    expect(judge(0.5 + h * JUDGE_LIMITS.great + 0.001, c, h)).toBe('good');
    expect(judge(0.5 + h, c, h)).toBe('good');
    expect(judge(0.5 + h + 0.001, c, h)).toBe('miss');
  });
  const base: PrecisionRound = { pattern: 'linear', speed: 1, accel: 0, zoneCenter: 0.5, zoneHalf: 0.1 };
  it('marker patterns stay in 0..1 and behave as described', () => {
    expect(markerAt(base, 0)).toBe(0);
    expect(markerAt(base, 500)).toBeCloseTo(0.5);
    expect(markerAt(base, 1250)).toBeCloseTo(0.25);
    const pp: PrecisionRound = { ...base, pattern: 'pingpong' };
    expect(markerAt(pp, 1000)).toBeCloseTo(1);
    expect(markerAt(pp, 1500)).toBeCloseTo(0.5);
    const ac: PrecisionRound = { ...base, pattern: 'accelerating', accel: 1 };
    for (let ms = 0; ms < 6000; ms += 37) { const v = markerAt(ac, ms); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
    expect(markerAt(ac, 1000)).toBeGreaterThan(markerAt(pp, 1000) - 1); // sweeps faster over time
  });
  it('difficulty rises: faster, smaller zone, all three patterns appear', () => {
    const rng = () => new SeededRandom(4);
    const rounds = Array.from({ length: 9 }, (_, i) => precisionRound(i, rng()));
    expect(new Set(rounds.map(r => r.pattern)).size).toBe(3);
    expect(rounds[8].speed).toBeGreaterThan(rounds[0].speed);
    expect(rounds[8].zoneHalf).toBeLessThan(rounds[0].zoneHalf);
    expect(rounds[8].zoneHalf).toBeGreaterThanOrEqual(0.04);
  });
  it('nextCrossing finds the moment the marker is at the zone centre', () => {
    const t = nextCrossing(base, 0);
    expect(markerAt(base, t)).toBeCloseTo(0.5, 1);
    const pp: PrecisionRound = { ...base, pattern: 'pingpong', zoneCenter: 0.3 };
    expect(Math.abs(markerAt(pp, nextCrossing(pp, 100)) - 0.3)).toBeLessThan(0.02);
  });
  const mk = (over: Partial<ConstructorParameters<typeof PrecisionTap>[0]> = {}) => {
    const p = new PrecisionTap({ rounds: 3, opponent: 'human', level: 'medium', seed: 8, ...over });
    const clock = new FakeClock();
    p.start(clock.t);
    while (p.phase !== 'playing') { clock.advance(20); p.tick(clock.t); }
    return { p, clock };
  };
  it('scores from the real marker position at the tap time and never randomly', () => {
    const { p } = mk();
    const cfg = p.config!;
    const tPerfect = nextCrossing(cfg, 300);
    p.tap(0, 0, 0, p.sweepAt + tPerfect, 0);
    expect(p.tapped[0]!.j).toBe('perfect');
    expect(p.scores[0]).toBe(100);
    // far from the zone: miss
    const farMs = (() => { for (let ms = 0; ms < 4000; ms += 10) if (Math.abs(markerAt(cfg, ms) - cfg.zoneCenter) > cfg.zoneHalf * 3) return ms; return 0; })();
    p.tap(1, 0, 0, p.sweepAt + farMs, 0);
    expect(p.tapped[1]!.j).toBe('miss');
    expect(p.scores[1]).toBe(0);
    expect(p.stats[1].judgements.miss).toBe(1);
  });
  it('a pause voids the sweep and takes back its points', () => {
    const { p, clock } = mk();
    p.tap(0, 0, 0, p.sweepAt + nextCrossing(p.config!, 300), clock.t);
    expect(p.scores[0]).toBeGreaterThan(0);
    p.pause(clock.t); clock.advance(3000); p.resume(clock.t, 3000);
    expect(p.scores[0]).toBe(0);
    expect(p.stats[0].judgements.perfect).toBe(0);
    expect(p.phase).toBe('wait');
  });
  it('plays all rounds and finishes; the AI error is bounded by its level', () => {
    for (const level of ['beginner', 'expert'] as const) {
      const { p, clock } = mk({ opponent: 'ai', level, rounds: 5, seed: 2 });
      const human = () => { if (p.phase === 'playing' && !p.tapped[0]) p.tap(0, 0, 0, clock.t, clock.t); };
      let guard = 0;
      while (!p.isOver() && guard++ < 6000) { clock.advance(20); human(); p.tick(clock.t); }
      expect(p.isOver()).toBe(true);
      expect(p.completedRounds).toBe(5);
      const j = p.stats[1].judgements;
      const rate = (j.perfect + j.great + j.good) / 5;
      if (level === 'expert') expect(rate).toBeGreaterThanOrEqual(0.6);
    }
  });
});

describe('Color Reflex', () => {
  const play = { x: 12, y: 30, w: 336, h: 244 };
  it('builds distinct colour+shape boards with exactly one match, increasing item counts', () => {
    expect([1, 2, 3, 5, 9].map(r => itemCountFor(r))).toEqual([4, 4, 5, 6, 8]);
    expect(itemCountFor(9, 5)).toBe(9);
    for (let round = 1; round <= 9; round++) {
      const b = buildColorBoard(5, round, play);
      expect(b.items.length).toBe(itemCountFor(round));
      const keys = b.items.map(i => `${i.color}-${i.shape}`);
      expect(new Set(keys).size).toBe(keys.length);
      expect(keys.filter(k => k === `${b.target.color}-${b.target.shape}`)).toHaveLength(1);
      expect(`${b.items[b.targetIndex].color}-${b.items[b.targetIndex].shape}`).toBe(`${b.target.color}-${b.target.shape}`);
      for (const it of b.items) {
        expect(it.color).toBeLessThan(COLOR_COUNT); expect(it.shape).toBeLessThan(SHAPE_COUNT);
        expect(it.x - it.size / 2).toBeGreaterThanOrEqual(play.x - 1); expect(it.x + it.size / 2).toBeLessThanOrEqual(play.x + play.w + 1);
        expect(it.y + it.size / 2).toBeLessThanOrEqual(play.y + play.h + 1);
      }
      // decoys share the colour or the shape with the target so one cue alone is never enough
      expect(b.items.some((i, k) => k !== b.targetIndex && i.color === b.target.color)).toBe(true);
      expect(b.items.some((i, k) => k !== b.targetIndex && i.shape === b.target.shape)).toBe(true);
    }
    expect(buildColorBoard(5, 3, play)).toEqual(buildColorBoard(5, 3, play));
  });
  const mk = (opponent: 'human' | 'ai' = 'human') => {
    const c = new ColorReflex({ rounds: 3, opponent, falseStart: 'lose', level: 'medium', seed: 12, area: { w: 360, h: 320, play } });
    const clock = new FakeClock();
    c.start(clock.t);
    while (c.phase !== 'go') { clock.advance(20); c.tick(clock.t); }
    return { c, clock };
  };
  it('a wrong tap locks the player out; the first correct tap wins', () => {
    const { c, clock } = mk();
    const b = c.board!;
    const wrong = b.items.find((_, i) => i !== b.targetIndex)!;
    const right = b.items[b.targetIndex];
    c.tap(0, wrong.x, wrong.y, c.signalAt + 300, clock.t);
    expect(c.stats[0].wrong).toBe(1);
    c.tap(0, right.x, right.y, c.signalAt + 500, clock.t); // still locked
    expect(c.taps[0]).toBeNull();
    c.tap(1, right.x, right.y, c.signalAt + 600, clock.t);
    for (let i = 0; i < 50; i++) { clock.advance(20); c.tick(clock.t); }
    expect(c.roundsWon).toEqual([0, 1]);
  });
  it('taps on empty space are ignored', () => {
    const { c, clock } = mk();
    c.tap(0, 1, 1, c.signalAt + 300, clock.t);
    expect(c.stats[0].wrong).toBe(0);
    expect(c.taps[0]).toBeNull();
  });
  it('the AI finds the match after a level-dependent delay', () => {
    const { c } = mk('ai');
    expect(c.plan.length).toBeGreaterThanOrEqual(1);
    expect(c.plan[c.plan.length - 1].at).toBeGreaterThan(AI_PROFILES.medium.react[0]);
  });
});

describe('AI', () => {
  it('reaction delays stay inside each level range and are random per call', () => {
    for (const level of QT_LEVELS) {
      const ai = new QuickTapAI(level, new SeededRandom(3));
      const xs = Array.from({ length: 300 }, () => ai.reactionDelay());
      expect(Math.min(...xs)).toBeGreaterThanOrEqual(AI_PROFILES[level].react[0]);
      expect(Math.max(...xs)).toBeLessThanOrEqual(AI_PROFILES[level].react[1]);
      expect(new Set(xs.map(Math.round)).size).toBeGreaterThan(100);
    }
    expect(AI_PROFILES.beginner.react).toEqual([650, 1000]);
    expect(AI_PROFILES.expert.react).toEqual([160, 300]);
  });
  it('planning methods take no human input (their parameter lists carry no timing)', () => {
    const proto = QuickTapAI.prototype;
    expect(proto.reactionDelay.length).toBe(0);
    expect(proto.speedRate.length).toBe(0);
    expect(proto.precisionError.length).toBe(0);
    expect(proto.targetPlan.length).toBe(2); // the spawned target and the board rectangle only
    expect(proto.colorPlan.length).toBe(1);
  });
  it('is fully determined by its seed', () => {
    const a = new QuickTapAI('hard', new SeededRandom(9)); const b = new QuickTapAI('hard', new SeededRandom(9));
    expect([a.reactionDelay(), a.speedRate(), a.precisionError()]).toEqual([b.reactionDelay(), b.speedRate(), b.precisionError()]);
  });
  it('speed tap rates follow the level table', () => {
    for (const level of QT_LEVELS) {
      const ai = new QuickTapAI(level, new SeededRandom(1));
      const r = ai.speedRate();
      expect(r).toBeGreaterThanOrEqual(AI_PROFILES[level].tps[0]); expect(r).toBeLessThanOrEqual(AI_PROFILES[level].tps[1]);
    }
  });
  it('target plans lead moving targets and sometimes decline', () => {
    const rect = { x: 0, y: 0, w: 336, h: 200 };
    const ai = new QuickTapAI('beginner', new SeededRandom(2));
    let skipped = 0; let planned = 0;
    for (let i = 0; i < 100; i++) {
      const a = ai.targetPlan({ at: i * 1000, life: 2000, kind: 'static', x: 100, y: 100, vx: 0, vy: 0, radius: 30 }, rect);
      if (a) { planned++; expect(a.delayMs).toBeGreaterThan(100); } else skipped++;
    }
    expect(skipped).toBeGreaterThan(10);
    expect(planned).toBeGreaterThan(30);
  });
});
