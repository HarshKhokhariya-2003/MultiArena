import { AI_PROFILES, QT_ENVS, QT_LEVELS, TIMING, effectiveDuration, parseQuickTapOptions } from '../QuickTapConfig';

describe('option parsing', () => {
  it('uses defaults for missing, empty or invalid options', () => {
    const o = parseQuickTapOptions({}, 'medium');
    expect(o).toEqual({ mode: 'duel', level: 'medium', rounds: 5, duration: 10, falseStart: 'lose', signal: 'visual', env: 'arcade', motion: 'full' });
    expect(parseQuickTapOptions(undefined, 'hard').level).toBe('hard');
    const bad = parseQuickTapOptions({ mode: 'nope', level: 'god', rounds: 4, duration: 99, falseStart: 'x', signal: 'y', env: 'z', motion: 'w' }, 'easy');
    expect(bad).toEqual({ mode: 'duel', level: 'easy', rounds: 5, duration: 10, falseStart: 'lose', signal: 'visual', env: 'arcade', motion: 'full' });
  });
  it('accepts every registry value and numeric strings', () => {
    for (const mode of ['duel', 'speed', 'target', 'color', 'precision', 'challenge']) expect(parseQuickTapOptions({ mode }).mode).toBe(mode);
    for (const level of QT_LEVELS) expect(parseQuickTapOptions({ level }, 'medium').level).toBe(level);
    for (const env of QT_ENVS) expect(parseQuickTapOptions({ env }).env).toBe(env);
    expect(parseQuickTapOptions({ rounds: '7', duration: '45' }).rounds).toBe(7);
    expect(parseQuickTapOptions({ rounds: '7', duration: '45' }).duration).toBe(45);
    expect(parseQuickTapOptions({ falseStart: 'penalty', signal: 'audio', motion: 'quick' })).toMatchObject({ falseStart: 'penalty', signal: 'audio', motion: 'quick' });
    expect(parseQuickTapOptions({ rounds: NaN, duration: Infinity }).rounds).toBe(5);
  });
  it('clamps the duration per mode', () => {
    expect(effectiveDuration('speed', 60)).toBe(30);
    expect(effectiveDuration('speed', 45)).toBe(30);
    expect(effectiveDuration('speed', 10)).toBe(10);
    expect(effectiveDuration('speed', 5)).toBe(5);
    expect(effectiveDuration('target', 10)).toBe(30);
    expect(effectiveDuration('target', 45)).toBe(45);
    expect(effectiveDuration('target', 60)).toBe(60);
    expect(effectiveDuration('duel', 15)).toBe(15);
  });
  it('AI profiles get monotonically better and timing constants match the brief', () => {
    for (let i = 1; i < QT_LEVELS.length; i++) {
      const a = AI_PROFILES[QT_LEVELS[i - 1]]; const b = AI_PROFILES[QT_LEVELS[i]];
      expect(b.react[1]).toBeLessThan(a.react[1]); expect(b.tps[0]).toBeGreaterThanOrEqual(a.tps[0]);
      expect(b.jitterPx).toBeLessThan(a.jitterPx); expect(b.precisionErrMs).toBeLessThan(a.precisionErrMs);
      expect(b.missRate).toBeLessThan(a.missRate);
    }
    expect(AI_PROFILES.easy.react).toEqual([450, 750]);
    expect(AI_PROFILES.medium.react).toEqual([300, 550]);
    expect(AI_PROFILES.hard.react).toEqual([220, 400]);
    expect(TIMING.floorMs).toBe(80);
    expect(TIMING.tieMs).toBe(8);
    expect(TIMING.penaltyMs).toBe(400);
    expect(TIMING.delayMinMs).toBe(1500);
    expect(TIMING.delayMaxMs).toBe(5000);
  });
});
