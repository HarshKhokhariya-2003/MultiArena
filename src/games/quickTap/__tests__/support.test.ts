import { getInputStats, probeEnd, probeStart, resetInputStats, setInputProbeEnabled } from '../InputProbe';
import { buildMatchSummary, summaryStats } from '../QuickTapSupport';
import { stageMetrics } from '../QuickTapEngine';
import { SpeedTap } from '../modes/SpeedTap';
import { P1_POINT, makeEngine, startAndSkipCountdown, stepUntil } from '../testKit';

describe('match summary', () => {
  it('reports the seven declared statistics as numbers', () => {
    const { eng, clock } = makeEngine({ opponent: 'ai', rounds: 3 });
    startAndSkipCountdown(eng, clock);
    stepUntil(eng, clock, () => eng.mode.phase === 'go');
    clock.advance(240); eng.touchDown(1, ...P1_POINT(), undefined, clock.t);
    stepUntil(eng, clock, () => eng.mode.phase === 'between', 2, 1000);
    const s = buildMatchSummary(eng.mode, [0], 10, 12.4);
    expect(Object.keys(s.stats).sort()).toEqual(['avgReaction', 'bestReaction', 'falseStarts', 'highestCombo', 'medianReaction', 'tapsPerSecond', 'targetAccuracy']);
    for (const v of Object.values(s.stats)) expect(Number.isFinite(v)).toBe(true);
    expect(s.stats.bestReaction).toBe(240);
    expect(s.stats.medianReaction).toBe(240);
    expect(s.durationSec).toBe(12);
    expect(['p1', 'p2', 'draw']).toContain(s.winner);
  });
  it('without a measured reaction the reaction statistics are zero, not invented', () => {
    const { eng } = makeEngine({ opponent: 'ai' });
    const st = summaryStats(eng.mode, [0], 10);
    expect(st.bestReaction).toBe(0); expect(st.avgReaction).toBe(0); expect(st.medianReaction).toBe(0);
  });
  it('two people on one device: best of both, falses summed, highest rate', () => {
    const { eng, clock } = makeEngine({ mode: 'speed', durationSec: 5, opponent: 'human' });
    startAndSkipCountdown(eng, clock);
    const sp = eng.mode as SpeedTap;
    for (let i = 0; i < 10; i++) { clock.advance(100); eng.tick(clock.t); eng.touchDown(i, 100, 500, undefined, clock.t); eng.touchUp(i); if (i < 4) { eng.touchDown(50 + i, 100, 100, undefined, clock.t); eng.touchUp(50 + i); } }
    stepUntil(eng, clock, () => sp.isOver(), 50, 8000);
    const st = summaryStats(sp, [0, 1], 5);
    expect(st.tapsPerSecond).toBe(2);
    expect(sp.result().winner).toBe('p1');
    expect(stageMetrics(sp).taps).toBe(10);
  });
});

describe('input probe', () => {
  it('records handler duration and event latency in a bounded ring', () => {
    setInputProbeEnabled(true);
    resetInputStats();
    for (let i = 0; i < 300; i++) { const t0 = probeStart(); probeEnd(t0, 2 + (i % 5), 1234); }
    const s = getInputStats();
    expect(s.samples).toBe(300);
    expect(s.latencyMeanMs).toBeGreaterThan(1.9);
    expect(s.latencyMaxMs).toBe(6);
    expect(s.handlerMaxMs).toBeGreaterThanOrEqual(0);
    expect(s.calibrationOffsetMs).toBe(1234);
    resetInputStats();
    expect(getInputStats().samples).toBe(0);
  });
});
