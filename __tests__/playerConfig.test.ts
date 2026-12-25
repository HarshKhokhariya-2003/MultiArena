import { normalizeName, parsePlayerConfig, validatePlayers, type PlayerConfig } from '../src/utils/playerConfig';
import { parseGameplayParams } from '../src/utils/navigationParams';
import { computeLayout } from '../src/hooks/useLayout';

const a: PlayerConfig = { name: 'Ana', avatar: 'fox', color: 'coral' };
const b: PlayerConfig = { name: 'Ben', avatar: 'owl', color: 'blue' };

describe('player validation', () => {
  it('accepts a valid two-player setup', () => {
    expect(validatePlayers('local', a, b)).toEqual({ valid: true, errors: {} });
  });
  it('rejects identical colors in local mode only', () => {
    const r = validatePlayers('local', a, { ...b, color: 'coral' });
    expect(r.valid).toBe(false);
    expect(r.errors.colors).toBeDefined();
    expect(validatePlayers('ai', a, { ...b, color: 'coral' }).valid).toBe(true);
  });
  it('rejects empty, whitespace-only and over-long names', () => {
    expect(validatePlayers('ai', { ...a, name: '   ' }, b).errors.p1).toBe('Enter a name');
    expect(validatePlayers('ai', { ...a, name: 'x'.repeat(13) }, b).valid).toBe(false);
    expect(validatePlayers('local', a, { ...b, name: '' }).errors.p2).toBeDefined();
  });
  it('rejects identical names ignoring case and spacing', () => {
    expect(validatePlayers('local', a, { ...b, name: ' ana ' }).errors.p2).toBe('Names must be different');
  });
  it('does not check player 2 in AI mode', () => {
    expect(validatePlayers('ai', a, { ...b, name: '' }).valid).toBe(true);
  });
  it('normalizes names', () => expect(normalizeName('  A   B ')).toBe('A B'));
  it('parses stored configs defensively', () => {
    expect(parsePlayerConfig({ name: 'Zed', avatar: 'cat', color: 'gold' }, a)).toEqual({ name: 'Zed', avatar: 'cat', color: 'gold' });
    expect(parsePlayerConfig({ name: 5, avatar: 'dragon', color: 'pink' }, a)).toEqual(a);
    expect(parsePlayerConfig('junk', b)).toEqual(b);
  });
});

describe('navigation params', () => {
  it('accepts valid gameplay params and sanitizes options', () => {
    const r = parseGameplayParams({ gameId: 'pingPong', mode: 'ai', difficulty: 'hard', options: { pointsToWin: 5, bad: 1 } });
    expect(r?.game.id).toBe('pingPong');
    expect(r?.options).toMatchObject({ pointsToWin: 5, theme: 'classic', bestOf: 1 });
    expect(r?.options).not.toHaveProperty('bad');
  });
  it('rejects unknown game, mode, difficulty or missing params', () => {
    expect(parseGameplayParams({ gameId: 'nope', mode: 'ai', difficulty: 'easy', options: {} })).toBeNull();
    expect(parseGameplayParams({ gameId: 'chess', mode: 'online', difficulty: 'easy', options: {} })).toBeNull();
    expect(parseGameplayParams({ gameId: 'chess', mode: 'ai', difficulty: 'insane', options: {} })).toBeNull();
    expect(parseGameplayParams(undefined)).toBeNull();
  });
});

describe('responsive layout', () => {
  it('uses two columns on phones and more on tablets', () => {
    expect(computeLayout(360).columns).toBe(2);
    expect(computeLayout(430).columns).toBe(2);
    expect(computeLayout(768).columns).toBe(3);
    expect(computeLayout(1024).columns).toBe(5);
  });
  it('card widths fit the content width', () => {
    for (const w of [320, 390, 600, 768, 1024, 1366]) {
      const l = computeLayout(w);
      const pad = l.isTablet ? 24 : 16;
      expect(l.cardWidth * l.columns + l.gutter * (l.columns - 1) + pad * 2).toBeLessThanOrEqual(l.contentWidth);
      expect(l.cardWidth).toBeGreaterThan(100);
    }
  });
});
