import { RealtimeAIController, TurnAIScheduler } from '../ai/AIController';
import { AI_PROFILES, profileFor } from '../ai/AIDifficulty';
import { SeededRandom } from '../ai/SeededRandom';
import { GameFeedback, DEFAULT_COOLDOWNS } from '../audio/GameAudioEvents';
import { buildConfiguration } from '../core/configuration';
import type { GameInput, PlayerId } from '../core/GameTypes';
import { AdaptiveQuality, QUALITY_PROFILES } from '../performance/GraphicsQuality';
import { PerformanceMonitor } from '../performance/PerformanceMonitor';
import { ParticleSystem } from '../rendering/ParticleSystem';
import { buildMatchResult } from '../scoring/MatchResult';
import { evaluateMatch, roundsToWin, type RoundRecord } from '../scoring/RoundManager';
import { ScoreManager } from '../scoring/ScoreManager';
import { DEFAULT_P1, DEFAULT_P2 } from '../../../stores/usePlayerStore';
import { formatClock } from '../utils/timeUtils';
import { approach, damp, wrapAngle } from '../utils/gameMath';

describe('SeededRandom', () => {
  it('is reproducible for a seed and differs across seeds', () => {
    const a = new SeededRandom(42);
    const b = new SeededRandom(42);
    const seqA = Array.from({ length: 20 }, () => a.next());
    expect(Array.from({ length: 20 }, () => b.next())).toEqual(seqA);
    const c = new SeededRandom(43);
    expect(Array.from({ length: 20 }, () => c.next())).not.toEqual(seqA);
  });

  it('stays in range and distributes reasonably', () => {
    const r = new SeededRandom(1);
    let sum = 0;
    for (let i = 0; i < 5000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      sum += v;
    }
    expect(sum / 5000).toBeGreaterThan(0.45);
    expect(sum / 5000).toBeLessThan(0.55);
    expect(r.int(3, 4)).toBe(3);
    expect(r.pick(['x'])).toBe('x');
    expect(Math.abs(r.noise(2))).toBeLessThanOrEqual(2);
  });
});

class Follow extends RealtimeAIController<{ target: number }, number> {
  protected decide(s: { target: number }): number { return s.target; }
  protected toInputs(cmd: number, out: GameInput[]): void { out.push({ type: 'axis', player: this.player, x: cmd, y: 0 }); }
}
const make = (d: 'easy' | 'medium' | 'hard', player: PlayerId = 'p2') => new Follow(player, profileFor(d), new SeededRandom(5));
const run = (ai: Follow, state: { target: number }, seconds: number, dt = 1 / 60) => {
  let last: readonly GameInput[] = [];
  for (let t = 0; t < seconds; t += dt) last = ai.update(state, dt);
  return last;
};

describe('RealtimeAIController', () => {
  it('only reacts after its reaction delay', () => {
    const ai = make('easy');
    const state = { target: 1 };
    expect(run(ai, state, 0.2)).toHaveLength(0); // easy reacts after 0.32s
    expect(run(ai, state, 0.3)).toHaveLength(1);
  });

  it('harder AI reacts faster', () => {
    const firstOutputTime = (d: 'easy' | 'medium' | 'hard') => {
      const ai = make(d);
      for (let i = 1; i < 600; i++) if (ai.update({ target: 1 }, 1 / 60).length) return i / 60;
      return Infinity;
    };
    expect(firstOutputTime('hard')).toBeLessThan(firstOutputTime('medium'));
    expect(firstOutputTime('medium')).toBeLessThan(firstOutputTime('easy'));
  });

  it('decides at its decision frequency, not every step', () => {
    class Counting extends Follow { count = 0; protected decide(s: { target: number }) { this.count++; return s.target; } }
    const ai = new Counting('p2', { ...AI_PROFILES.medium, decisionInterval: 0.5 }, new SeededRandom(1));
    run(ai, { target: 1 }, 2);
    expect(ai.count).toBeGreaterThanOrEqual(4);
    expect(ai.count).toBeLessThanOrEqual(5);
  });

  it('suspend drops pending decisions and stops output; resume starts fresh', () => {
    const ai = make('hard');
    run(ai, { target: 1 }, 0.5);
    ai.suspend();
    expect(ai.update({ target: 1 }, 0.1)).toHaveLength(0);
    ai.resume();
    expect(ai.update({ target: 1 }, 1 / 60)).toHaveLength(0); // must re-observe and re-react
    expect(run(ai, { target: 1 }, 0.3)).toHaveLength(1);
  });

  it('is silent after dispose and cannot be resumed', () => {
    const ai = make('hard');
    run(ai, { target: 1 }, 0.5);
    ai.dispose();
    ai.resume();
    expect(ai.update({ target: 1 }, 0.5)).toHaveLength(0);
  });

  it('keeps AI speed within the human limit for every difficulty', () => {
    for (const d of ['easy', 'medium', 'hard'] as const) expect(profileFor(d).speed).toBeLessThanOrEqual(1);
    expect(profileFor('easy').accuracy).toBeLessThan(profileFor('hard').accuracy);
  });
});

describe('TurnAIScheduler', () => {
  const fakeTimers = () => {
    const pending = new Map<number, () => void>();
    let id = 0;
    return {
      timers: { set: (fn: () => void) => { pending.set(++id, fn); return id; }, clear: (h: unknown) => { pending.delete(h as number); } },
      flush: () => { const fns = [...pending.values()]; pending.clear(); fns.forEach(f => f()); },
      get size() { return pending.size; },
    };
  };

  it('plays the move after the think time', () => {
    const f = fakeTimers();
    const s = new TurnAIScheduler(f.timers);
    const move = jest.fn();
    s.schedule(500, move);
    expect(s.pending).toBe(true);
    f.flush();
    expect(move).toHaveBeenCalledTimes(1);
    expect(s.pending).toBe(false);
  });

  it('cancel prevents the callback and releases the timer', () => {
    const f = fakeTimers();
    const s = new TurnAIScheduler(f.timers);
    const move = jest.fn();
    s.schedule(500, move);
    s.cancel();
    f.flush();
    expect(move).not.toHaveBeenCalled();
    expect(f.size).toBe(0);
  });

  it('rescheduling replaces the pending move', () => {
    const f = fakeTimers();
    const s = new TurnAIScheduler(f.timers);
    const a = jest.fn();
    const b = jest.fn();
    s.schedule(100, a);
    s.schedule(100, b);
    f.flush();
    expect(a).not.toHaveBeenCalled();
    expect(b).toHaveBeenCalledTimes(1);
  });
});

describe('ScoreManager', () => {
  it('adds points and tracks per-player scores', () => {
    const s = new ScoreManager();
    expect(s.add('p1', 2)).toEqual({ ok: true, score: 2 });
    s.add('p2');
    expect(s.current).toEqual([2, 1]);
    expect(s.leader()).toBe('p1');
  });

  it('accepts an event id once', () => {
    const s = new ScoreManager();
    expect(s.add('p1', 1, 'e1').ok).toBe(true);
    expect(s.add('p1', 1, 'e1')).toEqual({ ok: false, reason: 'duplicate' });
    expect(s.current[0]).toBe(1);
  });

  it('rejects invalid amounts and scoring after the round closes', () => {
    const s = new ScoreManager();
    expect(s.add('p1', 0)).toEqual({ ok: false, reason: 'invalid' });
    expect(s.add('p1', Infinity)).toEqual({ ok: false, reason: 'invalid' });
    s.endRound('p1');
    expect(s.add('p1')).toEqual({ ok: false, reason: 'closed' });
    expect(s.endRound('p2')).toBeNull(); // a round can only end once
  });

  it('never lets a score go negative', () => {
    const s = new ScoreManager();
    s.add('p1', 2);
    s.add('p1', -5);
    expect(s.current[0]).toBe(0);
  });

  it('records round history and resets scores between rounds', () => {
    const s = new ScoreManager({ bestOf: 3, suddenDeath: false });
    s.addTime(10);
    s.add('p1', 3);
    s.endRound('p1');
    s.nextRound();
    s.addTime(5);
    s.add('p2', 1);
    s.endRound('p2');
    expect(s.rounds.map(r => [r.round, r.winner, r.scores[0], r.scores[1], r.durationSec])).toEqual([[1, 'p1', 3, 0, 10], [2, 'p2', 0, 1, 5]]);
    expect(s.duration).toBe(15);
    expect(s.current).toEqual([0, 1]); // the finished round keeps its scores on display
    s.nextRound();
    expect(s.current).toEqual([0, 0]);
  });

  it('does not allow event ids to be reused across rounds by mistake but resets them per round', () => {
    const s = new ScoreManager();
    s.add('p1', 1, 'x');
    s.endRound('p1');
    s.nextRound();
    expect(s.add('p1', 1, 'x').ok).toBe(true);
  });

  it('reset clears the whole match', () => {
    const s = new ScoreManager();
    s.addTime(3); s.add('p1'); s.endRound('p1');
    s.reset();
    expect(s.rounds).toHaveLength(0);
    expect(s.duration).toBe(0);
    expect(s.isOpen).toBe(true);
  });
});

describe('match format', () => {
  const rec = (winner: RoundRecord['winner'], i: number): RoundRecord => ({ round: i + 1, winner, scores: [0, 0], durationSec: 1 });
  const hist = (...w: RoundRecord['winner'][]) => w.map(rec);

  it('computes rounds needed to win', () => {
    expect([1, 3, 5, 7].map(roundsToWin)).toEqual([1, 2, 3, 4]);
  });

  it('single round decides immediately', () => {
    expect(evaluateMatch(hist('p2'), { bestOf: 1, suddenDeath: false }).winner).toBe('p2');
    expect(evaluateMatch([], { bestOf: 1, suddenDeath: false }).winner).toBeNull();
  });

  it('best of three', () => {
    const f = { bestOf: 3, suddenDeath: false };
    expect(evaluateMatch(hist('p1'), f).winner).toBeNull();
    expect(evaluateMatch(hist('p1', 'p2'), f).winner).toBeNull();
    expect(evaluateMatch(hist('p1', 'p2', 'p1'), f).winner).toBe('p1');
    expect(evaluateMatch(hist('p2', 'p2'), f).winner).toBe('p2');
  });

  it('best of five needs three wins', () => {
    const f = { bestOf: 5, suddenDeath: false };
    expect(evaluateMatch(hist('p1', 'p1', 'p2', 'p2'), f).winner).toBeNull();
    expect(evaluateMatch(hist('p1', 'p1', 'p2', 'p2', 'p1'), f).winner).toBe('p1');
  });

  it('ends level matches as a draw unless sudden death is on', () => {
    expect(evaluateMatch(hist('draw', 'draw', 'draw'), { bestOf: 3, suddenDeath: false }).winner).toBe('draw');
    expect(evaluateMatch(hist('draw', 'draw', 'draw'), { bestOf: 3, suddenDeath: true }).winner).toBeNull();
    expect(evaluateMatch(hist('draw', 'draw', 'draw', 'p2'), { bestOf: 3, suddenDeath: true }).winner).toBe('p2');
  });

  it('builds a result with totals', () => {
    const rounds: RoundRecord[] = [{ round: 1, winner: 'p1', scores: [3, 1], durationSec: 10 }, { round: 2, winner: 'p1', scores: [2, 0], durationSec: 8 }];
    const r = buildMatchResult({ sessionId: 's', winner: 'p1', rounds, roundsWon: [2, 0], durationSec: 18 });
    expect(r.totalScores).toEqual([5, 1]);
    expect(r.reason).toBe('rounds');
    expect(r.durationSec).toBe(18);
  });
});

describe('PerformanceMonitor', () => {
  it('computes fps and frame time over a rolling window', () => {
    const m = new PerformanceMonitor(10);
    for (let i = 0; i < 10; i++) m.recordFrame(16.667, 1);
    const s = m.snapshot();
    expect(s.fps).toBeCloseTo(60, 0);
    expect(s.slowFrames).toBe(0);
    expect(s.steps).toBe(1);
  });

  it('counts slow frames and forgets them when they leave the window', () => {
    const m = new PerformanceMonitor(5, 25);
    m.recordFrame(100); m.recordFrame(16); m.recordFrame(16); m.recordFrame(16); m.recordFrame(16);
    expect(m.snapshot().slowFrames).toBe(1);
    expect(m.snapshot().worstFrameMs).toBeCloseTo(100);
    m.recordFrame(16);
    expect(m.snapshot().slowFrames).toBe(0);
  });

  it('ignores invalid frame times', () => {
    const m = new PerformanceMonitor(5);
    m.recordFrame(NaN); m.recordFrame(-4); m.recordFrame(0);
    expect(m.snapshot().frames).toBe(0);
  });

  it('exposes the counters set by the game', () => {
    const m = new PerformanceMonitor();
    m.bodies = 12; m.collisionChecks = 40; m.particles = 7; m.pointers = 2;
    expect(m.snapshot()).toMatchObject({ bodies: 12, collisionChecks: 40, particles: 7, pointers: 2 });
  });
});

describe('AdaptiveQuality', () => {
  const feed = (q: AdaptiveQuality, ms: number, frames: number) => {
    let changed: string | null = null;
    for (let i = 0; i < frames; i++) changed = q.record(ms) ?? changed;
    return changed;
  };

  it('stays put when performance is fine', () => {
    const q = new AdaptiveQuality('high');
    expect(feed(q, 16.6, 900)).toBeNull();
    expect(q.level).toBe('high');
  });

  it('does not drop on a single bad window (hysteresis)', () => {
    const q = new AdaptiveQuality('high', 'high', { windowFrames: 30, cooldownFrames: 0 });
    feed(q, 40, 30);
    expect(q.level).toBe('high');
    feed(q, 16.6, 60);
    feed(q, 40, 30);
    expect(q.level).toBe('high');
  });

  it('drops one level after sustained slow windows', () => {
    const q = new AdaptiveQuality('high', 'high', { windowFrames: 30, cooldownFrames: 0 });
    expect(feed(q, 40, 60)).toBe('medium');
    expect(q.level).toBe('medium');
  });

  it('waits out the cooldown before changing again', () => {
    const q = new AdaptiveQuality('high', 'high', { windowFrames: 30, cooldownFrames: 300 });
    feed(q, 40, 60);
    expect(q.level).toBe('medium');
    feed(q, 40, 90);
    expect(q.level).toBe('medium'); // still cooling down
    feed(q, 40, 300);
    expect(q.level).toBe('low');
  });

  it('never goes below low and recovers slowly, never above the ceiling', () => {
    const q = new AdaptiveQuality('low', 'medium', { windowFrames: 30, cooldownFrames: 0, upWindows: 3 });
    feed(q, 40, 300);
    expect(q.level).toBe('low');
    feed(q, 16.6, 60);
    expect(q.level).toBe('low'); // not enough good windows yet
    feed(q, 16.6, 90);
    expect(q.level).toBe('medium');
    feed(q, 16.6, 900);
    expect(q.level).toBe('medium'); // capped by the ceiling
  });

  it('quality profiles only change visuals and are ordered', () => {
    expect(QUALITY_PROFILES.low.maxParticles).toBeLessThan(QUALITY_PROFILES.medium.maxParticles);
    expect(QUALITY_PROFILES.medium.maxParticles).toBeLessThan(QUALITY_PROFILES.high.maxParticles);
    expect(QUALITY_PROFILES.low.shadows).toBe(false);
  });
});

describe('GameFeedback', () => {
  const setup = (settings = { sound: true, haptics: true }) => {
    let now = 1000;
    const audio = { play: jest.fn() };
    const haptics = { play: jest.fn() };
    const fb = new GameFeedback(() => settings, audio, haptics, () => now);
    return { fb, audio, haptics, advance: (ms: number) => { now += ms; }, settings };
  };

  it('plays sound and haptics when enabled', () => {
    const t = setup();
    t.fb.emit('score');
    expect(t.audio.play).toHaveBeenCalledWith('score');
    expect(t.haptics.play).toHaveBeenCalledWith('score');
  });

  it('respects the sound and vibration settings independently', () => {
    const t = setup({ sound: false, haptics: true });
    t.fb.emit('score');
    expect(t.audio.play).not.toHaveBeenCalled();
    expect(t.haptics.play).toHaveBeenCalled();
    t.settings.sound = true; t.settings.haptics = false;
    t.advance(1000);
    t.fb.emit('score');
    expect(t.audio.play).toHaveBeenCalledTimes(1);
    expect(t.haptics.play).toHaveBeenCalledTimes(1);
  });

  it('suppresses identical events inside the cooldown but not different events', () => {
    const t = setup();
    for (let i = 0; i < 10; i++) { t.fb.emit('collision'); t.advance(10); }
    expect(t.audio.play).toHaveBeenCalledTimes(2); // 100 ms of rapid collisions with a 90 ms cooldown
    t.fb.emit('score');
    expect(t.audio.play).toHaveBeenCalledTimes(3);
    t.advance(DEFAULT_COOLDOWNS.collision);
    t.fb.emit('collision');
    expect(t.audio.play).toHaveBeenCalledTimes(4);
  });

  it('does nothing after dispose', () => {
    const t = setup();
    t.fb.dispose();
    t.fb.emit('win');
    expect(t.audio.play).not.toHaveBeenCalled();
  });
});

describe('ParticleSystem', () => {
  it('never exceeds its limit and recycles dead particles', () => {
    const p = new ParticleSystem(50);
    p.setLimit(10);
    p.burst(0, 0, 100, 50, 0.5, 2, p.colorIndex('#fff'), () => 0.5);
    expect(p.active).toBe(10);
    p.update(1);
    expect(p.active).toBe(0);
    p.burst(0, 0, 5, 50, 0.5, 2, 0, () => 0.5);
    expect(p.active).toBe(5);
  });

  it('lowering the limit trims live particles immediately', () => {
    const p = new ParticleSystem(50);
    p.burst(0, 0, 40, 50, 5, 2, 0, () => 0.5);
    p.setLimit(8);
    expect(p.active).toBe(8);
  });

  it('moves particles and fades them', () => {
    const p = new ParticleSystem(5);
    p.emit(0, 0, 10, 0, 1, 4, 0);
    p.update(0.5);
    const seen: number[][] = [];
    p.forEach((x, y, size, alpha) => seen.push([x, y, size, alpha]));
    expect(seen[0][0]).toBeCloseTo(5);
    expect(seen[0][3]).toBeCloseTo(0.5);
  });
});

describe('configuration and utils', () => {
  const props = { gameId: 'pingPong' as const, mode: 'ai' as const, difficulty: 'hard' as const, options: { bestOf: 3 }, player1: DEFAULT_P1, player2: DEFAULT_P2 };

  it('builds players, hides the human profile for the AI, and reads match options', () => {
    const c = buildConfiguration(props, 99);
    expect(c.seed).toBe(99);
    expect(c.players[0]).toMatchObject({ id: 'p1', isAI: false, name: DEFAULT_P1.name });
    expect(c.players[1]).toMatchObject({ id: 'p2', isAI: true, name: 'Computer', avatar: 'robot' });
    expect(c.format).toEqual({ bestOf: 3, suddenDeath: false });
  });

  it('falls back to a single round for invalid best-of values', () => {
    expect(buildConfiguration({ ...props, options: { bestOf: 4 } }).format.bestOf).toBe(1);
    expect(buildConfiguration({ ...props, options: { bestOf: -3 } }).format.bestOf).toBe(1);
    expect(buildConfiguration({ ...props, options: {} }).format.bestOf).toBe(1);
  });

  it('uses both human players in local mode', () => {
    const c = buildConfiguration({ ...props, mode: 'local' });
    expect(c.players[1]).toMatchObject({ isAI: false, name: DEFAULT_P2.name });
  });

  it('formats the match clock', () => {
    expect(formatClock(75)).toBe('1:15');
    expect(formatClock(9.2)).toBe('0:10');
    expect(formatClock(-3)).toBe('0:00');
  });

  it('math helpers behave', () => {
    expect(wrapAngle(3 * Math.PI)).toBeCloseTo(Math.PI);
    expect(wrapAngle(-Math.PI * 1.5)).toBeCloseTo(Math.PI / 2);
    expect(approach(0, 10, 3)).toBe(3);
    expect(approach(9, 10, 3)).toBe(10);
    expect(damp(0, 10, 5, 1 / 60)).toBeCloseTo(10 - 10 * Math.exp(-5 / 60));
    const slow = damp(0, 10, 5, 1 / 30);
    const fast = damp(damp(0, 10, 5, 1 / 60), 10, 5, 1 / 60);
    expect(slow).toBeCloseTo(fast, 8); // frame-rate independent smoothing
  });
});
