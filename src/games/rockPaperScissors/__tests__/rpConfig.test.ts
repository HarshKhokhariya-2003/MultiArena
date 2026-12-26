import { getGame } from '../../registry/gameSelectors';
import { GAME_STATS } from '../../registry/gameStats';
import { ENVIRONMENTS, HAND_SETS, RPS_STAT_KEYS, buildSummary, configSignature, makeRPSSave, parseRPSOptions, restoreRPS, statsFromHistory } from '../RPSSupport';
import type { RoundRecord } from '../RPSRules';

describe('parseRPSOptions', () => {
  it('uses defaults for empty options and derives the level from difficulty', () => {
    expect(parseRPSOptions({}, 'medium')).toEqual({ variant: 'standard', bestOf: 3, level: 'medium', select: 'private', timerSec: 0, hands: 'classic', env: 'classic', motion: 'full' });
    expect(parseRPSOptions(undefined, 'easy').level).toBe('easy');
    expect(parseRPSOptions({}, 'hard').level).toBe('hard');
  });
  it('accepts every registry choice', () => {
    const game = getGame('rockPaperScissors');
    for (const opt of game.matchOptions) for (const ch of opt.choices) {
      const parsed = parseRPSOptions({ [opt.key]: ch.value }, 'medium') as unknown as Record<string, unknown>;
      const key = opt.key === 'timer' ? 'timerSec' : opt.key;
      expect(parsed[key]).toBe(ch.value);
    }
  });
  it('parses numbers given as strings and rejects junk', () => {
    expect(parseRPSOptions({ bestOf: '7', timer: '10' }, 'medium')).toMatchObject({ bestOf: 7, timerSec: 10 });
    expect(parseRPSOptions({ bestOf: 4, timer: 3, hands: 'nope', env: 5, variant: 'x', select: null as never, level: 'god', motion: 'slow' }, 'hard'))
      .toEqual({ variant: 'standard', bestOf: 3, level: 'hard', select: 'private', timerSec: 0, hands: 'classic', env: 'classic', motion: 'full' });
    expect(parseRPSOptions({ bestOf: 0 }, 'medium').bestOf).toBe(0);
  });
  it('has six hand collections and six environments as promised by the registry', () => {
    expect(HAND_SETS).toHaveLength(6); expect(ENVIRONMENTS).toHaveLength(6);
    const game = getGame('rockPaperScissors');
    expect(game.matchOptions.find(o => o.key === 'hands')!.choices.map(c => c.value)).toEqual([...HAND_SETS]);
    expect(game.matchOptions.find(o => o.key === 'env')!.choices.map(c => c.value)).toEqual([...ENVIRONMENTS]);
  });
});

describe('save and restore', () => {
  const settings = parseRPSOptions({ bestOf: 5 }, 'medium');
  const sig = configSignature('ai', settings);
  const hist: RoundRecord[] = [{ p1: 'rock', p2: 'paper' }, { p1: 'rock', p2: 'rock' }];
  it('round-trips a completed history', () => {
    const save = JSON.parse(JSON.stringify(makeRPSSave(sig, hist, 5)));
    expect(restoreRPS(save, sig, 'standard', 5)).toEqual(hist);
  });
  it('has no field that could carry a pending choice', () => {
    expect(Object.keys(makeRPSSave(sig, hist, 1)).sort()).toEqual(['history', 'savedAt', 'sig', 'v']);
  });
  it('rejects tampered, stale and malformed saves', () => {
    const good = makeRPSSave(sig, hist, 1);
    expect(restoreRPS(null, sig, 'standard', 5)).toBeNull();
    expect(restoreRPS('x', sig, 'standard', 5)).toBeNull();
    expect(restoreRPS({ ...good, v: 2 }, sig, 'standard', 5)).toBeNull();
    expect(restoreRPS({ ...good, sig: 'other' }, sig, 'standard', 5)).toBeNull();
    expect(restoreRPS({ ...good, history: [['rock', 'banana']] }, sig, 'standard', 5)).toBeNull();
    expect(restoreRPS({ ...good, history: [['rock']] }, sig, 'standard', 5)).toBeNull();
    expect(restoreRPS({ ...good, history: 'rock' }, sig, 'standard', 5)).toBeNull();
    expect(restoreRPS({ ...good, history: [] }, sig, 'standard', 5)).toBeNull();
    expect(restoreRPS({ ...good, history: [['lizard', 'rock']] }, sig, 'standard', 5)).toBeNull();      // lizard is not in the standard game
    expect(restoreRPS({ ...good, history: Array.from({ length: 500 }, () => ['rock', 'paper']) }, sig, 'standard', 0)).toBeNull();
  });
  it('does not resume a match that was already decided', () => {
    const open = makeRPSSave(sig, [{ p1: 'rock', p2: 'scissors' }, { p1: 'rock', p2: 'scissors' }], 1);
    expect(restoreRPS(open, sig, 'standard', 5)).not.toBeNull();
    expect(restoreRPS(open, sig, 'standard', 3)).toBeNull();
    const decided = makeRPSSave(sig, [{ p1: 'rock', p2: 'scissors' }, { p1: 'rock', p2: 'scissors' }, { p1: 'rock', p2: 'scissors' }], 1);
    expect(restoreRPS(decided, sig, 'standard', 3)).toBeNull();
  });
  it('distinguishes configurations', () => {
    expect(configSignature('ai', settings)).not.toBe(configSignature('local', settings));
    expect(configSignature('ai', settings)).not.toBe(configSignature('ai', parseRPSOptions({ bestOf: 7 }, 'medium')));
    expect(configSignature('ai', settings)).not.toBe(configSignature('ai', parseRPSOptions({ bestOf: 5, variant: 'advanced' }, 'medium')));
  });
});

describe('statistics', () => {
  const hist: RoundRecord[] = [
    { p1: 'rock', p2: 'scissors' }, { p1: 'paper', p2: 'paper' }, { p1: 'spock', p2: 'rock' }, { p1: 'lizard', p2: 'rock' }, { p1: 'rock', p2: 'scissors' },
  ];
  it('matches the keys declared for the game', () => {
    const declared = GAME_STATS.rockPaperScissors!.map(s => s.key).sort();
    expect(declared).toEqual([...RPS_STAT_KEYS].sort());
    const s = statsFromHistory(hist);
    expect(Object.keys(s).sort()).toEqual(declared);
    expect(Object.values(s).every(v => typeof v === 'number')).toBe(true);
  });
  it('counts wins, losses, draws, streaks and every hand the first player chose', () => {
    expect(statsFromHistory(hist)).toEqual({ roundWins: 3, roundLosses: 1, draws: 1, longestStreak: 2, rock: 2, paper: 1, scissors: 0, lizard: 1, spock: 1 });
  });
  it('builds a match summary', () => {
    const s = buildSummary(hist, 'p1', 42, 'rounds');
    expect(s).toMatchObject({ winner: 'p1', scores: [3, 1], roundsWon: [3, 1], roundCount: 4, durationSec: 42, reason: 'rounds' });
  });
});
