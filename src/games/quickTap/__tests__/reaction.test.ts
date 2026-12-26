import { SeededRandom } from '../../shared/ai/SeededRandom';
import { TIMING } from '../QuickTapConfig';
import { PointerBook, TouchClock, classifyTouch, isTie, median, peakRate, randomDelay } from '../ReactionTimer';
import { QuickTapEngine } from '../QuickTapEngine';
import { ReactionDuel } from '../modes/ReactionDuel';
import { P1_POINT, P2_POINT, makeEngine, setup, startAndSkipCountdown, stepUntil, FakeClock } from '../testKit';
import { storeRecords, validReactions, reactionRecordKey, flushReactions, type CasualLike } from '../QuickTapSupport';

const duel = (e: QuickTapEngine): ReactionDuel => e.mode as ReactionDuel;

describe('TouchClock calibration', () => {
  it('learns the minimum offset between platform timestamps and the monotonic clock', () => {
    const c = new TouchClock();
    // platform timestamps live in a different domain (offset 5000); handler latency varies 6, 3, 9 ms
    expect(c.convert(1000, 1000 + 5000 + 6)).toBe(1000 + 5000 + 6);
    expect(c.convert(2000, 2000 + 5000 + 3)).toBe(2000 + 5000 + 3);
    // a later event with 9 ms queueing is placed 6 ms before the handler: the true event time
    expect(c.convert(3000, 3000 + 5000 + 9)).toBe(3000 + 5000 + 3);
    expect(c.offsetMs).toBe(5003);
    expect(c.calibrated).toBe(true);
  });
  it('falls back to handler time for unusable or absurd timestamps', () => {
    const c = new TouchClock();
    expect(c.convert(undefined, 500)).toBe(500);
    expect(c.convert(NaN, 500)).toBe(500);
    expect(c.convert(0, 500)).toBe(500);
    expect(c.calibrated).toBe(false);
    expect(c.convert(100, 105)).toBe(105);
    expect(c.convert(200, 5205)).toBe(5205); // a sample queued for more than a second is not trusted
  });
  it('never returns a time in the future', () => {
    const c = new TouchClock();
    c.convert(100, 110);
    expect(c.convert(500, 505)).toBeLessThanOrEqual(505);
  });
});

describe('reaction classification', () => {
  it('uses an 80 ms plausibility floor with inclusive boundary', () => {
    expect(classifyTouch(999, 1000)).toBe('early');
    expect(classifyTouch(1000, 1000)).toBe('anticipation');
    expect(classifyTouch(1079.9, 1000)).toBe('anticipation');
    expect(classifyTouch(1080, 1000)).toBe('valid');
  });
  it('ties are within the tolerance (default 8 ms, inclusive)', () => {
    expect(isTie(300, 308)).toBe(true);
    expect(isTie(300, 308.1)).toBe(false);
    expect(isTie(300, 290, 12)).toBe(true);
  });
  it('median and peak rate helpers', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    expect(peakRate([0, 100, 200, 1100, 1150])).toBe(3);
    expect(peakRate([0, 1000, 2000])).toBe(1);
  });
});

describe('random delay', () => {
  it('stays within 1.5-5 s, spreads across the range and is deterministic per seed', () => {
    const rng = new SeededRandom(7);
    const xs = Array.from({ length: 400 }, () => randomDelay(rng));
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(TIMING.delayMinMs);
    expect(Math.max(...xs)).toBeLessThan(TIMING.delayMaxMs);
    const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(mean).toBeGreaterThan(3000);
    expect(mean).toBeLessThan(3500);
    const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length);
    expect(sd).toBeGreaterThan(800);
    expect(new Set(xs.map(x => Math.round(x))).size).toBeGreaterThan(300);
    const a = new SeededRandom(11); const b = new SeededRandom(11);
    expect([randomDelay(a), randomDelay(a)]).toEqual([randomDelay(b), randomDelay(b)]);
  });
});

describe('PointerBook', () => {
  it('keeps the first owner, ignores duplicate downs and drops cancelled touches', () => {
    const b = new PointerBook();
    expect(b.down(1, 0, 10)).toBe(true);
    expect(b.down(1, 1, 11)).toBe(false);
    expect(b.ownerOf(1)).toBe(0);
    b.markStaleAll();
    expect(b.isStale(1)).toBe(true);
    b.cancel(1);
    expect(b.ownerOf(1)).toBeNull();
    expect(b.down(1, 1, 12)).toBe(true);
    expect(b.ownerOf(1)).toBe(1);
    expect(b.countFor(1)).toBe(1);
  });
  it('reconcile drops ids the platform no longer reports', () => {
    const b = new PointerBook();
    b.down(0, 0, 1); b.down(1, 1, 1);
    b.reconcile([1]);
    expect(b.size).toBe(1);
    expect(b.ownerOf(1)).toBe(1);
  });
});

describe('Reaction duel', () => {
  const goReached = (e: QuickTapEngine, clock: FakeClock) => { startAndSkipCountdown(e, clock); stepUntil(e, clock, () => e.mode.phase === 'go'); };

  it('measures reaction as touch time minus the GO stamp and picks the faster player', () => {
    const { eng, clock } = makeEngine({ falseStart: 'lose' });
    goReached(eng, clock);
    const signal = duel(eng).signalAt;
    expect(signal).toBe(clock.t);
    // P1 taps 250 ms after GO, P2 at 320 ms
    clock.advance(250); eng.touchDown(1, ...P1_POINT(), undefined, clock.t);
    clock.advance(70); eng.tick(clock.t); eng.touchDown(2, ...P2_POINT(), undefined, clock.t);
    stepUntil(eng, clock, () => eng.mode.phase === 'between', 2, 500);
    expect(duel(eng).taps[0]?.ms).toBe(250);
    expect(duel(eng).roundsWon).toEqual([1, 0]);
    const ev = eng.drain();
    expect(ev.some(e => e.k === 'roundEnd' && e.winner === 0 && e.reason === 'faster')).toBe(true);
    expect(eng.mode.stats[0].reactions).toEqual([250]);
  });

  it('commits the slower player reaction too when it arrives while the result is shown', () => {
    const { eng, clock } = makeEngine();
    goReached(eng, clock);
    clock.advance(260); eng.touchDown(1, ...P1_POINT(), undefined, clock.t);
    stepUntil(eng, clock, () => eng.mode.phase === 'between', 2, 500);
    clock.advance(200); eng.touchDown(2, ...P2_POINT(), undefined, clock.t);
    expect(duel(eng).shown[1]).toBeGreaterThan(400);
    expect(eng.mode.stats[1].reactions.length).toBe(1);
  });

  it('ties inside the tolerance replay the round; outside they do not', () => {
    const { eng, clock } = makeEngine();
    goReached(eng, clock);
    clock.advance(300);
    eng.touchDown(1, ...P1_POINT(), undefined, clock.t);
    clock.advance(6);
    eng.touchDown(2, ...P2_POINT(), undefined, clock.t);
    stepUntil(eng, clock, () => eng.mode.phase === 'between', 2, 500);
    expect(duel(eng).lastReason).toBe('tie');
    expect(duel(eng).roundsWon).toEqual([0, 0]);
    expect(eng.drain().some(e => e.k === 'replay' && e.reason === 'tie')).toBe(true);
    stepUntil(eng, clock, () => eng.mode.phase === 'wait', 20, 3000);
    expect(eng.mode.round).toBe(1);
    expect(duel(eng).played).toBe(0);
  });

  it('can share a tie instead', () => {
    const clock = new FakeClock();
    const d = new ReactionDuel({ rounds: 3, opponent: 'human', falseStart: 'lose', level: 'medium', seed: 3, tie: 'share', area: { w: 360, h: 320, play: { x: 12, y: 30, w: 336, h: 240 } } });
    d.start(clock.t);
    for (let i = 0; i < 400 && d.phase !== 'go'; i++) { clock.advance(20); d.tick(clock.t); }
    d.tap(0, 0, 0, d.signalAt + 300, clock.t);
    d.tap(1, 0, 0, d.signalAt + 304, clock.t);
    for (let i = 0; i < 20; i++) { clock.advance(20); d.tick(clock.t); }
    expect(d.roundsWon).toEqual([1, 1]);
  });

  describe('false starts', () => {
    it('lose: the round goes to the opponent immediately', () => {
      const { eng, clock } = makeEngine({ falseStart: 'lose' });
      startAndSkipCountdown(eng, clock);
      clock.advance(100);
      eng.touchDown(1, ...P1_POINT(), undefined, clock.t);
      expect(eng.mode.phase).toBe('between');
      expect(duel(eng).roundsWon).toEqual([0, 1]);
      expect(eng.mode.stats[0].falseStarts).toBe(1);
      expect(duel(eng).lastReason).toBe('falseStart');
    });
    it('penalty: +400 ms is added to that player and the round continues', () => {
      const { eng, clock } = makeEngine({ falseStart: 'penalty' });
      startAndSkipCountdown(eng, clock);
      clock.advance(50);
      eng.touchDown(1, ...P1_POINT(), undefined, clock.t);
      eng.touchUp(1);
      expect(eng.mode.phase).toBe('wait');
      expect(duel(eng).penalty).toEqual([400, 0]);
      stepUntil(eng, clock, () => eng.mode.phase === 'go');
      // P1 taps 200 ms after GO (adj 600), P2 taps 450 ms after GO: P2 wins on adjusted time
      clock.advance(200); eng.touchDown(2, ...P1_POINT(), undefined, clock.t);
      clock.advance(250); eng.touchDown(3, ...P2_POINT(), undefined, clock.t);
      stepUntil(eng, clock, () => eng.mode.phase === 'between', 2, 1500);
      expect(duel(eng).taps[0]?.adj).toBe(600);
      expect(duel(eng).roundsWon).toEqual([0, 1]);
    });
    it('redo: replays with a new delay; three false starts forfeit so stalling does not pay', () => {
      const { eng, clock } = makeEngine({ falseStart: 'redo' });
      startAndSkipCountdown(eng, clock);
      const first = duel(eng).delayDue;
      clock.advance(10);
      eng.touchDown(1, ...P1_POINT(), undefined, clock.t); eng.touchUp(1);
      expect(eng.mode.phase).toBe('wait');
      expect(duel(eng).delayDue).not.toBe(first);
      expect(duel(eng).roundsWon).toEqual([0, 0]);
      clock.advance(10); eng.touchDown(2, ...P1_POINT(), undefined, clock.t); eng.touchUp(2);
      expect(eng.mode.phase).toBe('wait');
      clock.advance(10); eng.touchDown(3, ...P1_POINT(), undefined, clock.t);
      expect(eng.mode.phase).toBe('between');
      expect(duel(eng).roundsWon).toEqual([0, 1]);
    });
    it('a tap faster than the 80 ms floor after GO counts as anticipation', () => {
      const { eng, clock } = makeEngine({ falseStart: 'lose' });
      goReached(eng, clock);
      clock.advance(40);
      eng.touchDown(1, ...P1_POINT(), undefined, clock.t);
      expect(duel(eng).lastReason).toBe('falseStart');
      expect(duel(eng).roundsWon).toEqual([0, 1]);
      expect(eng.mode.stats[0].reactions).toEqual([]);
    });
    it('spamming before the signal never helps', () => {
      const { eng, clock } = makeEngine({ falseStart: 'penalty' });
      startAndSkipCountdown(eng, clock);
      for (let i = 0; i < 5; i++) { clock.advance(30); eng.touchDown(10 + i, ...P1_POINT(), undefined, clock.t); eng.touchUp(10 + i); }
      expect(duel(eng).penalty[0]).toBe(2000);
      expect(eng.mode.stats[0].falseStarts).toBe(5);
    });
  });

  it('a finger that is already down when GO appears never scores; only a new touch does', () => {
    const { eng, clock } = makeEngine({ falseStart: 'penalty' });
    startAndSkipCountdown(eng, clock);
    clock.advance(30);
    eng.touchDown(1, ...P1_POINT(), undefined, clock.t); // held through GO
    stepUntil(eng, clock, () => eng.mode.phase === 'go');
    expect(eng.pointers.isStale(1)).toBe(true);
    clock.advance(300);
    eng.touchDown(2, ...P2_POINT(), undefined, clock.t);
    stepUntil(eng, clock, () => eng.mode.phase === 'between', 2, 1500);
    expect(duel(eng).taps[0]).toBeNull();
    expect(duel(eng).roundsWon).toEqual([0, 1]);
    expect(eng.mode.stats[0].reactions).toEqual([]);
  });

  it('ignores duplicate events for the same pointer id and cancelled touches', () => {
    const { eng, clock } = makeEngine({ falseStart: 'penalty' });
    startAndSkipCountdown(eng, clock);
    clock.advance(20);
    expect(eng.touchDown(5, ...P1_POINT(), undefined, clock.t)).toBe(true);
    expect(eng.touchDown(5, ...P1_POINT(), undefined, clock.t)).toBe(false);
    expect(eng.mode.stats[0].falseStarts).toBe(1);
    eng.touchCancel(5);
    expect(eng.pointers.size).toBe(0);
  });

  it('routes simultaneous touches to the zone where they started', () => {
    const { eng, clock } = makeEngine({ falseStart: 'penalty' });
    goReached(eng, clock);
    clock.advance(300);
    eng.touchDown(1, ...P1_POINT(), undefined, clock.t);
    eng.touchDown(2, ...P2_POINT(), undefined, clock.t);
    expect(eng.pointers.ownerOf(1)).toBe(0);
    expect(eng.pointers.ownerOf(2)).toBe(1);
    stepUntil(eng, clock, () => eng.mode.phase === 'between', 2, 500);
    expect(duel(eng).lastReason).toBe('tie');
  });

  it('ignores the computer pad in single-player and routes P1 taps only', () => {
    const { eng, clock } = makeEngine({ opponent: 'ai' });
    goReached(eng, clock);
    expect(eng.touchDown(1, ...P2_POINT(), undefined, clock.t)).toBe(false);
    expect(eng.mode.stats[0].falseStarts).toBe(0);
  });

  it('the AI plans only from GO and never uses the human timing', () => {
    const run = (humanDelay: number) => {
      const { eng, clock } = makeEngine({ opponent: 'ai', level: 'hard', seed: 99 });
      goReached(eng, clock);
      const at = duel(eng).plan[0].at;
      clock.advance(humanDelay); eng.touchDown(1, ...P1_POINT(), undefined, clock.t);
      stepUntil(eng, clock, () => eng.mode.phase === 'between', 2, 2000);
      return { at, signal: duel(eng).signalAt };
    };
    const a = run(500);
    const b = run(900);
    expect(a.at).toBe(b.at);
    expect(a.at).toBeGreaterThanOrEqual(220);
    expect(a.at).toBeLessThanOrEqual(400);
  });

  it('a pause voids a running round, records nothing and restarts with a fresh delay', () => {
    const { eng, clock } = makeEngine({ opponent: 'ai' });
    goReached(eng, clock);
    clock.advance(180);
    eng.touchDown(1, ...P1_POINT(), undefined, clock.t);
    const before = duel(eng).delayDue;
    eng.pause(clock.t);
    clock.advance(5000);
    eng.resume(clock.t);
    expect(eng.mode.phase).toBe('wait');
    expect(duel(eng).delayDue).not.toBe(before);
    expect(eng.mode.stats[0].reactions).toEqual([]);
    expect(eng.mode.round).toBe(1);
    const ev = eng.drain();
    expect(ev.some(e => e.k === 'void')).toBe(true);
    expect(ev.some(e => e.k === 'replay' && e.reason === 'void')).toBe(true);
  });

  it('no touches are accepted while paused', () => {
    const { eng, clock } = makeEngine({ falseStart: 'penalty' });
    startAndSkipCountdown(eng, clock);
    eng.pause(clock.t);
    expect(eng.touchDown(1, ...P1_POINT(), undefined, clock.t)).toBe(false);
  });

  it('plays a whole match to a winner (best of 3) and reports the result', () => {
    const { eng, clock } = makeEngine({ rounds: 3 });
    startAndSkipCountdown(eng, clock);
    let id = 100;
    for (let r = 0; r < 2; r++) {
      stepUntil(eng, clock, () => eng.mode.phase === 'go', 4, 10000);
      clock.advance(240); eng.touchDown(id++, ...P1_POINT(), undefined, clock.t);
      stepUntil(eng, clock, () => eng.mode.phase === 'between', 2, 1000);
      stepUntil(eng, clock, () => eng.mode.phase !== 'between', 20, 4000);
    }
    expect(eng.mode.isOver()).toBe(true);
    expect(eng.mode.result().winner).toBe('p1');
    expect(eng.mode.result().roundsWon).toEqual([2, 0]);
  });

  it('leaves no pending timers after dispose (the engine owns none)', () => {
    jest.useFakeTimers();
    const before = jest.getTimerCount();
    const { eng, clock } = makeEngine({ opponent: 'ai' });
    startAndSkipCountdown(eng, clock);
    eng.dispose();
    expect(jest.getTimerCount()).toBe(before);
    expect(eng.touchDown(1, ...P1_POINT(), undefined, clock.t)).toBe(false);
    jest.useRealTimers();
  });
});

describe('personal records', () => {
  const fakeStore = () => {
    const records: Record<string, number> = {};
    const hist: Record<string, number[]> = {};
    const s: CasualLike & { records: typeof records; hist: typeof hist } = {
      records, hist,
      setRecord: (k, v, lower) => { const cur = records[k]; if (cur === undefined || (lower ? v < cur : v > cur)) { records[k] = v; return true; } return false; },
      raiseProgress: () => undefined,
      pushHist: (k, v) => { (hist[k] ??= []).push(v); },
    };
    return s;
  };

  it('only valid reactions count and never mix visual with audio', () => {
    expect(validReactions([20, 79, 80, 250, 5000, 9000, NaN])).toEqual([80, 250, 5000]);
    const store = fakeStore();
    const { eng, clock } = makeEngine({ opponent: 'ai', rounds: 3 });
    startAndSkipCountdown(eng, clock);
    eng.mode.stats[0].reactions.push(30, 262, 301);
    storeRecords(store, eng.mode, { mode: 'duel', signal: 'visual', durationSec: 10, owners: [0] });
    storeRecords(store, eng.mode, { mode: 'duel', signal: 'audio', durationSec: 10, owners: [0] });
    expect(store.records[reactionRecordKey('duel', 'visual')]).toBe(262);
    expect(store.records[reactionRecordKey('duel', 'audio')]).toBe(262);
    expect(Object.keys(store.records).sort()).toEqual(['qt.duel.audio.bestReaction', 'qt.duel.visual.bestReaction']);
    const cur = flushReactions(store, 'audio', eng.mode.stats[0], 0);
    expect(cur).toBe(3);
    expect(store.hist['qt.reaction.audio']).toEqual([262, 301]);
    expect(store.hist['qt.reaction.visual']).toBeUndefined();
  });

  it('a voided round contributes no history', () => {
    const store = fakeStore();
    const { eng, clock } = makeEngine({ opponent: 'ai' });
    startAndSkipCountdown(eng, clock);
    stepUntil(eng, clock, () => eng.mode.phase === 'go');
    clock.advance(260); eng.touchDown(1, ...P1_POINT(), undefined, clock.t);
    eng.pause(clock.t); eng.resume(clock.t + 10);
    flushReactions(store, 'visual', eng.mode.stats[0], 0);
    expect(store.hist['qt.reaction.visual']).toBeUndefined();
  });
});

it('setup helper builds a valid default', () => { expect(setup().seed).toBe(42); });
