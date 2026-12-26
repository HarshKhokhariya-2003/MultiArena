import { BOARDS, engineConfigFor, isSoloMode, moveAllowance, parseMemoryOptions, previewMsFor } from '../MemoryConfig';
import { CHALLENGES, CHALLENGE_COUNT, challengeAt, challengeEngineConfig, describeChallenge } from '../MemoryChallenges';
import { MemoryEngine, isValidConfig } from '../MemoryEngine';
import { BOARD_IDS, MOVE_RULES } from '../MemoryTypes';
import { simulate } from '../MemorySim';

describe('boards', () => {
  it('match the specification and always have an even card count', () => {
    const spec: Record<string, [number, number, number]> = { beginner: [2, 3, 3], easy: [3, 4, 6], medium: [4, 4, 8], hard: [4, 6, 12], expert: [6, 6, 18] };
    for (const id of BOARD_IDS) {
      const b = BOARDS[id];
      expect([b.rows, b.cols, b.pairs]).toEqual(spec[id]);
      expect((b.rows * b.cols) % 2).toBe(0);
      expect(b.rows * b.cols).toBe(b.pairs * 2);
    }
  });
  it('move allowances never drop below the number of pairs and tighten monotonically', () => {
    for (const id of BOARD_IDS) {
      const [r, n, t] = [moveAllowance(id, 'relaxed'), moveAllowance(id, 'normal'), moveAllowance(id, 'tight')];
      expect(t).toBeGreaterThanOrEqual(BOARDS[id].pairs);
      expect(r).toBeGreaterThanOrEqual(n); expect(n).toBeGreaterThanOrEqual(t);
    }
    expect(MOVE_RULES).toHaveLength(3);
    expect(previewMsFor('expert')).toBeGreaterThan(previewMsFor('beginner'));
  });
});

describe('parseMemoryOptions', () => {
  it('uses defaults, derives the AI level from the difficulty and rejects garbage', () => {
    const d = parseMemoryOptions({}, 'hard');
    expect(d).toMatchObject({ mode: 'versus', board: 'medium', level: 'hard', collection: 'animals', env: 'wood', turnRule: 'again', timeLimitSec: 90, moveLimit: 'normal' });
    expect(parseMemoryOptions(undefined, 'easy').level).toBe('easy');
    const bad = parseMemoryOptions({ mode: 'x', board: 7, level: null as never, collection: 'zzz', env: '', turnRule: 'q', timeLimit: -5, moveLimit: {} as never }, 'medium');
    expect(bad).toMatchObject({ mode: 'versus', board: 'medium', level: 'medium', collection: 'animals', env: 'wood', turnRule: 'again', timeLimitSec: 90, moveLimit: 'normal' });
  });
  it('accepts every registry value', () => {
    const s = parseMemoryOptions({ mode: 'timeAttack', board: 'expert', level: 'expert', collection: 'arcade', env: 'neon', turnRule: 'alternate', timeLimit: 180, moveLimit: 'tight' }, 'easy');
    expect(s).toMatchObject({ mode: 'timeAttack', board: 'expert', level: 'expert', collection: 'arcade', env: 'neon', turnRule: 'alternate', timeLimitSec: 180, moveLimit: 'tight' });
    expect(parseMemoryOptions({ level: 'beginner' }, 'hard').level).toBe('beginner');
  });
  it('builds engine configs per mode', () => {
    const v = engineConfigFor(parseMemoryOptions({ mode: 'versus' }, 'medium'), 1);
    expect(v).toMatchObject({ players: 2, previewMs: 0, timeLimitMs: null, moveLimit: null });
    const t = engineConfigFor(parseMemoryOptions({ mode: 'timeAttack', timeLimit: 60 }, 'medium'), 1);
    expect(t).toMatchObject({ players: 1, timeLimitMs: 60000 });
    const l = engineConfigFor(parseMemoryOptions({ mode: 'limitedMoves', board: 'easy', moveLimit: 'tight' }, 'medium'), 1);
    expect(l.moveLimit).toBe(moveAllowance('easy', 'tight'));
    const p = engineConfigFor(parseMemoryOptions({ mode: 'preview', board: 'hard' }, 'medium'), 1);
    expect(p.previewMs).toBe(previewMsFor('hard'));
    expect(isSoloMode('progressive')).toBe(true); expect(isSoloMode('versus')).toBe(false);
    for (const c of [v, t, l, p]) expect(isValidConfig(c)).toBe(true);
  });
});

describe('challenge ladder', () => {
  it('has at least 30 unique, valid, solvable and escalating challenges', () => {
    expect(CHALLENGE_COUNT).toBeGreaterThanOrEqual(30);
    expect(new Set(CHALLENGES.map(c => c.id)).size).toBe(CHALLENGES.length);
    CHALLENGES.forEach((c, i) => {
      expect(c.level).toBe(i + 1);
      expect(BOARD_IDS).toContain(c.board);
      if (c.moveLimit !== null) expect(c.moveLimit).toBeGreaterThanOrEqual(BOARDS[c.board].pairs);
      if (c.timeLimitSec !== null) expect(c.timeLimitSec).toBeGreaterThan(BOARDS[c.board].pairs);
      const cfg = challengeEngineConfig(c, 5);
      expect(isValidConfig(cfg)).toBe(true);
      expect(cfg.players).toBe(1);
      expect(() => new MemoryEngine(cfg)).not.toThrow();
      expect(describeChallenge(c).length).toBeGreaterThan(5);
    });
    expect(new Set(CHALLENGES.map(c => c.board)).size).toBe(5);
    expect(CHALLENGES.some(c => c.previewMs > 0)).toBe(true);
    expect(CHALLENGES.some(c => c.timeLimitSec !== null)).toBe(true);
    expect(CHALLENGES.some(c => c.moveLimit !== null)).toBe(true);
    const rank = (b: string) => BOARD_IDS.indexOf(b as never);
    expect(rank(CHALLENGES[0].board)).toBeLessThan(rank(CHALLENGES[CHALLENGES.length - 1].board));
    expect(challengeAt(0).level).toBe(1); expect(challengeAt(999).level).toBe(CHALLENGE_COUNT);
  });
  it('every challenge can be completed by a perfect-memory player on some seed within its limits', () => {
    for (const c of CHALLENGES) {
      const cfg = { ...challengeEngineConfig(c, 1), timeLimitMs: null };
      let ok = false;
      for (let seed = 1; seed <= 25 && !ok; seed++) {
        const e = simulate({ ...cfg, seed }, [{ level: 'expert' }], seed);
        ok = e.outcome()?.completed === true;
      }
      expect(ok).toBe(true);
    }
  });
});
