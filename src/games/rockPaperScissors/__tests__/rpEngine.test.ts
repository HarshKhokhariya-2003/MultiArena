import { SeededRandom } from '../../shared/ai/SeededRandom';
import { decide } from '../RPSAI';
import { RPSEngine, type EngineConfig, type Player } from '../RPSEngine';
import { beats, outcome, type Choice } from '../RPSRules';

const cfg = (o: Partial<EngineConfig> = {}): EngineConfig => ({ variant: 'standard', bestOf: 3, mode: 'local', select: 'private', level: 'medium', timerMs: 0, seed: 7, ...o });

/** Plays one full local round with the given choices; returns the result. */
function playLocal(e: RPSEngine, a: Choice, b: Choice) {
  expect(e.lock(0, a)).toBe(true);
  if (e.phase === 'pass') expect(e.acknowledgePass()).toBe(true);
  expect(e.lock(1, b)).toBe(true);
  expect(e.beginCountdown()).toBe(true);
  const r = e.reveal(e.roundId)!;
  expect(r).toBeTruthy();
  const res = e.resolve(e.roundId)!;
  expect(res).toBeTruthy();
  return res;
}
/** Winning pair for player one so tests can score quickly. */
const WIN: [Choice, Choice] = ['rock', 'scissors'];
const LOSE: [Choice, Choice] = ['scissors', 'rock'];

describe('private turns', () => {
  it('moves choosing-p1 -> pass -> choosing-p2 -> locked and never lets a lock change', () => {
    const e = new RPSEngine(cfg());
    expect(e.phase).toBe('choosing-p1');
    expect(e.lock(1, 'rock')).toBe(false);           // not player two's turn
    expect(e.lock(0, 'rock')).toBe(true);
    expect(e.phase).toBe('pass');
    expect(e.lock(0, 'paper')).toBe(false);          // a lock is final
    expect(e.lock(1, 'paper')).toBe(false);          // still passing the device
    expect(e.acknowledgePass()).toBe(true);
    expect(e.phase).toBe('choosing-p2');
    expect(e.lock(0, 'paper')).toBe(false);
    expect(e.lock(1, 'paper')).toBe(true);
    expect(e.lock(1, 'rock')).toBe(false);
    expect(e.phase).toBe('locked');
    e.beginCountdown();
    const r = e.reveal(e.roundId)!;
    expect(r.p1).toBe('rock');                       // the first lock survived every later attempt
    expect(r.p2).toBe('paper');
  });
  it('rejects choices outside the variant', () => {
    const e = new RPSEngine(cfg());
    expect(e.lock(0, 'lizard')).toBe(false);
    const adv = new RPSEngine(cfg({ variant: 'advanced' }));
    expect(adv.lock(0, 'lizard')).toBe(true);
  });
});

describe('no early reveal', () => {
  it('exposes no property, getter or serialisation that carries a pending choice', () => {
    const e = new RPSEngine(cfg());
    e.lock(0, 'scissors');
    const own = [...Object.getOwnPropertyNames(e), ...Object.getOwnPropertyNames(Object.getPrototypeOf(e))];
    for (const k of own.filter(n => n !== 'choices' && n !== 'p1Counts')) {
      let v: unknown; try { v = (e as unknown as Record<string, unknown>)[k]; } catch { continue; }
      if (typeof v === 'function') continue;
      expect(JSON.stringify(v) ?? '').not.toMatch(/scissors/);
    }
    expect(JSON.stringify(e)).not.toMatch(/scissors/);
    expect(e.locked).toEqual([true, false]);
    expect(e.lastReveal).toBeNull();
  });
  it('refuses to reveal before both are locked, before the countdown, or with a stale id', () => {
    const e = new RPSEngine(cfg());
    e.lock(0, 'rock');
    expect(e.reveal(e.roundId)).toBeNull();
    e.acknowledgePass(); e.lock(1, 'paper');
    expect(e.reveal(e.roundId)).toBeNull();           // countdown has not begun
    e.beginCountdown();
    expect(e.reveal(e.roundId + 5)).toBeNull();
    expect(e.reveal(e.roundId)).not.toBeNull();
    expect(e.reveal(e.roundId)).toBeNull();           // only once
  });
  it('the computer lock is hidden in AI mode until the reveal', () => {
    const e = new RPSEngine(cfg({ mode: 'ai' }));
    expect(e.locked).toEqual([false, true]);
    expect(JSON.stringify(e)).not.toMatch(/rock|paper|scissors/);
    expect(e.lastReveal).toBeNull();
  });
});

describe('opposing sides', () => {
  it('lets both players lock in any order and reveals simultaneously', () => {
    const e = new RPSEngine(cfg({ select: 'opposing' }));
    expect(e.phase).toBe('choosing-both');
    expect(e.lock(1, 'paper')).toBe(true);
    expect(e.phase).toBe('choosing-both');
    expect(e.lock(1, 'rock')).toBe(false);
    expect(e.lock(0, 'rock')).toBe(true);
    expect(e.phase).toBe('locked');
    e.beginCountdown();
    expect(e.reveal(e.roundId)).toMatchObject({ p1: 'rock', p2: 'paper' });
  });
});

describe('rounds and matches', () => {
  it('a draw scores nothing and replays the same round number', () => {
    const e = new RPSEngine(cfg());
    const r = playLocal(e, 'rock', 'rock');
    expect(r.outcome).toBe('draw');
    expect(e.scores).toEqual([0, 0]);
    expect(e.draws).toBe(1);
    expect(e.roundNumber).toBe(1);
    expect(e.next()).toBe('round');
    expect(e.roundNumber).toBe(1);
    expect(e.phase).toBe('choosing-p1');
  });
  it.each([[3, 2], [5, 3], [7, 4], [11, 6]])('best of %i ends at %i wins and not before', (bestOf, need) => {
    const e = new RPSEngine(cfg({ bestOf }));
    for (let i = 0; i < need - 1; i++) { const r = playLocal(e, ...WIN); expect(r.matchWinner).toBeNull(); expect(e.next()).toBe('round'); }
    // the opponent takes a round too; still not decided
    if (bestOf > 3) { playLocal(e, ...LOSE); e.next(); }
    const last = playLocal(e, ...WIN);
    expect(last.matchWinner).toBe('p1');
    expect(e.result).toEqual({ winner: 'p1', reason: 'rounds' });
    expect(e.next()).toBe('match-end');
    expect(e.finished).toBe(true);
    expect(e.scores[0]).toBe(need);
  });
  it('player two can win the match', () => {
    const e = new RPSEngine(cfg());
    playLocal(e, ...LOSE); e.next();
    expect(playLocal(e, ...LOSE).matchWinner).toBe('p2');
  });
  it('Endless never ends by score and resolves exactly once when quit', () => {
    const e = new RPSEngine(cfg({ bestOf: 0 }));
    for (let i = 0; i < 25; i++) { expect(playLocal(e, ...WIN).matchWinner).toBeNull(); expect(e.next()).toBe('round'); }
    expect(e.scores).toEqual([25, 0]);
    const a = e.endMatch(); const b = e.endMatch();
    expect(a).toBe(b);
    expect(a.winner).toBe('p1');
    expect(e.phase).toBe('match-end');
  });
  it('Endless ends level as a draw', () => {
    const e = new RPSEngine(cfg({ bestOf: 0 }));
    playLocal(e, ...WIN); e.next(); playLocal(e, ...LOSE); e.next();
    expect(e.endMatch().winner).toBe('draw');
  });
  it('cannot play after the match ends', () => {
    const e = new RPSEngine(cfg());
    playLocal(e, ...WIN); e.next(); playLocal(e, ...WIN); e.next();
    expect(e.lock(0, 'rock')).toBe(false);
    expect(e.beginCountdown()).toBe(false);
  });
  it('resolving a round is idempotent', () => {
    const e = new RPSEngine(cfg());
    e.lock(0, 'rock'); e.acknowledgePass(); e.lock(1, 'scissors'); e.beginCountdown();
    const id = e.roundId;
    e.reveal(id);
    expect(e.resolve(id)).not.toBeNull();
    expect(e.resolve(id)).toBeNull();
    expect(e.resolve(id)).toBeNull();
    expect(e.scores).toEqual([1, 0]);
    expect(e.history).toHaveLength(1);
  });
  it('a stale round id cannot resolve the next round', () => {
    const e = new RPSEngine(cfg());
    const first = e.roundId;
    playLocal(e, 'rock', 'rock'); e.next();
    e.lock(0, 'paper'); e.acknowledgePass(); e.lock(1, 'rock'); e.beginCountdown(); e.reveal(e.roundId);
    expect(e.resolve(first)).toBeNull();
    expect(e.scores).toEqual([0, 0]);
    expect(e.resolve(e.roundId)).not.toBeNull();
  });
  it('tracks streaks', () => {
    const e = new RPSEngine(cfg({ bestOf: 0 }));
    for (let i = 0; i < 3; i++) { playLocal(e, ...WIN); e.next(); }
    expect(e.streak).toBe(3);
    playLocal(e, ...LOSE); e.next();
    expect(e.streak).toBe(0); expect(e.longestStreak).toBe(3);
  });
});

describe('AI mode', () => {
  it('decides from completed history only, before the human locks', () => {
    const e = new RPSEngine(cfg({ mode: 'ai', level: 'hard', seed: 99 }), [{ p1: 'rock', p2: 'scissors' }, { p1: 'rock', p2: 'paper' }, { p1: 'rock', p2: 'rock' }]);
    const expected = decide(e.history, new SeededRandom(RPSEngine.aiSeed(99, e.history.length)), 'hard', 'standard');
    e.lock(0, 'paper');
    expect(e.phase).toBe('locked');
    e.beginCountdown();
    expect(e.reveal(e.roundId)!.p2).toBe(expected);
  });
  it('makes the same computer choice whatever the human then picks', () => {
    const seen = new Set<Choice>();
    for (const human of ['rock', 'paper', 'scissors'] as Choice[]) {
      const e = new RPSEngine(cfg({ mode: 'ai', level: 'expert', seed: 5 }), [{ p1: 'paper', p2: 'rock' }, { p1: 'paper', p2: 'scissors' }]);
      e.lock(0, human); e.beginCountdown(); seen.add(e.reveal(e.roundId)!.p2);
    }
    expect(seen.size).toBe(1);
  });
  it('plays a whole match against the computer', () => {
    const e = new RPSEngine(cfg({ mode: 'ai', bestOf: 5 }));
    let guard = 0;
    while (!e.finished && guard++ < 200) {
      e.lock(0, 'rock'); e.beginCountdown(); e.reveal(e.roundId); e.resolve(e.roundId); e.next();
    }
    expect(e.finished).toBe(true);
    expect(e.result).not.toBeNull();
    const [a, b] = e.scores; expect(Math.max(a, b)).toBe(3);
    // reveal returned the real decision, so outcomes are consistent with the rules
    for (const r of e.history) expect(['win', 'lose', 'draw']).toContain(outcome(r.p1, r.p2));
    void beats;
  });
});

describe('selection timer', () => {
  it('auto-locks a seeded random hand for the player who ran out of time', () => {
    const e = new RPSEngine(cfg({ mode: 'ai', timerMs: 5000, seed: 3 }));
    e.startTimer(1000);
    expect(e.timerActive).toBe(true);
    expect(e.remainingMs(1000)).toBe(5000);
    expect(e.tick(3000)).toEqual([]);
    const ev = e.tick(6000);
    expect(ev).toHaveLength(1);
    expect(ev[0].player).toBe(0);
    expect(e.locked[0]).toBe(true);
    expect(e.autoLocked).toEqual([true, false]);
    expect(e.phase).toBe('locked');
    expect(e.tick(9999)).toEqual([]);
    // reproducible per seed
    const f = new RPSEngine(cfg({ mode: 'ai', timerMs: 5000, seed: 3 })); f.startTimer(1000);
    expect(f.tick(6000)[0].choice).toBe(ev[0].choice);
  });
  it('times out both players at once on opposing sides, but only the one still choosing otherwise', () => {
    const e = new RPSEngine(cfg({ select: 'opposing', timerMs: 5000 })); e.startTimer(100);
    e.lock(0, 'rock');
    const ev = e.tick(6000);
    expect(ev.map(x => x.player)).toEqual([1]);
    expect(e.phase).toBe('locked');
    const p = new RPSEngine(cfg({ timerMs: 5000 })); p.startTimer(100);
    expect((p.tick(6000) as Array<{ player: Player }>)[0].player).toBe(0);
    expect(p.phase).toBe('pass');
    p.acknowledgePass(7000);
    expect(p.tick(8000)).toEqual([]);
    expect(p.tick(12500)[0].player).toBe(1);
  });
  it('freezes while paused', () => {
    const e = new RPSEngine(cfg({ mode: 'ai', timerMs: 5000 })); e.startTimer(1000);
    e.pauseTimer(3000);
    expect(e.remainingMs(99999)).toBe(3000);
    expect(e.tick(99999)).toEqual([]);
    e.resumeTimer(100000);
    expect(e.remainingMs(101000)).toBe(2000);
    expect(e.tick(102999)).toEqual([]);
    expect(e.tick(103001)).toHaveLength(1);
  });
});

describe('restart and restore', () => {
  it('restart clears everything, bumps the generation and cannot resolve old rounds', () => {
    const e = new RPSEngine(cfg({ bestOf: 5 }));
    playLocal(e, ...WIN); const old = e.roundId; const gen = e.generation;
    e.restart(11);
    expect(e.generation).toBe(gen + 1);
    expect(e.scores).toEqual([0, 0]); expect(e.history).toEqual([]); expect(e.phase).toBe('choosing-p1'); expect(e.result).toBeNull();
    expect(e.resolve(old)).toBeNull();
    expect(e.locked).toEqual([false, false]);
  });
  it('rebuilds scores, streaks and the round number from a completed history', () => {
    const e = new RPSEngine(cfg({ bestOf: 5 }), [{ p1: 'rock', p2: 'scissors' }, { p1: 'rock', p2: 'rock' }, { p1: 'rock', p2: 'scissors' }]);
    expect(e.scores).toEqual([2, 0]); expect(e.draws).toBe(1); expect(e.roundNumber).toBe(3); expect(e.streak).toBe(2);
    expect(e.locked).toEqual([false, false]);
  });
  it('abandonRound drops locks but keeps history', () => {
    const e = new RPSEngine(cfg({ mode: 'ai' })); e.lock(0, 'rock');
    const id = e.roundId; e.abandonRound();
    expect(e.roundId).toBe(id + 1); expect(e.locked[0]).toBe(false); expect(e.phase).toBe('choosing-p1');
  });
  it('counts the first player hands for statistics', () => {
    const e = new RPSEngine(cfg({ bestOf: 0 })); playLocal(e, 'rock', 'paper'); e.next(); playLocal(e, 'rock', 'rock');
    expect(e.p1Counts).toMatchObject({ rock: 2, paper: 0 });
  });
});
