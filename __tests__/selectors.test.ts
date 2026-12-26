import { GAMES } from '../src/games/registry/gameRegistry';
import {
  defaultMatchOptions, filterGames, gamesFromIds, getGame, getQuickPlayGames, isGamePlayable, sanitizeMatchOptions,
  FEATURED_GAME_IDS, supportsMode,
} from '../src/games/registry/gameSelectors';
import type { GameDefinition } from '../src/games/registry/gameTypes';

const Dummy = () => null;
const playable = (id: Parameters<typeof getGame>[0], modes: GameDefinition['modes']): GameDefinition => ({
  ...getGame(id), availability: 'available', modes, loadGameComponent: async () => ({ default: Dummy }),
});

describe('selectors', () => {
  it('filters by category', () => {
    expect(filterGames({ category: 'all' })).toHaveLength(27);
    const sports = filterGames({ category: 'sports' });
    expect(sports.map(g => g.id)).toEqual(['pingPong', 'airHockey', 'pool', 'penaltyShootout', 'miniGolf', 'basketball']);
    const total = ['sports', 'action', 'strategy', 'puzzle', 'reaction', 'board'].reduce(
      (n, c) => n + filterGames({ category: c as never }).length, 0);
    expect(total).toBe(27);
  });

  it('searches by name, ignoring case and surrounding spaces', () => {
    expect(filterGames({ query: '  CHESS ' }).map(g => g.id)).toEqual(['chess']);
    expect(filterGames({ query: 'tap' }).map(g => g.id)).toEqual(['quickTap']);
    expect(filterGames({ query: 'zzz' })).toEqual([]);
    expect(filterGames({ query: 'o', category: 'board' }).map(g => g.id)).toEqual(['ticTacToe', 'connectFour', 'fiveInARow']);
  });

  it('filters to favorites / recent id lists', () => {
    expect(filterGames({ onlyIds: ['chess', 'pool'] }).map(g => g.id)).toEqual(['pool', 'chess']);
    expect(filterGames({ onlyIds: [] })).toEqual([]);
  });

  it('keeps id order and drops unknown ids', () => {
    expect(gamesFromIds(['chess', 'nope' as never, 'pool']).map(g => g.id)).toEqual(['chess', 'pool']);
  });

  it('resolves the featured games', () => {
    expect(gamesFromIds(FEATURED_GAME_IDS)).toHaveLength(6);
  });

  it('only games with a finished engine are playable (Phase 11: nineteen games)', () => {
    const ids = GAMES.filter(isGamePlayable).map(g => g.id).sort();
    const five = ['airHockey', 'basketball', 'checkers', 'chess', 'connectFour', 'fiveInARow', 'memoryMatch', 'miniGolf', 'penaltyShootout', 'pingPong', 'pool', 'quickTap', 'racingCars', 'rockPaperScissors', 'snakeBattle', 'spinnerBattle', 'sumoBattle', 'swordDuel', 'ticTacToe'];
    expect(ids).toEqual(five);
    expect(getQuickPlayGames('ai').map(g => g.id).sort()).toEqual(five);
    expect(getQuickPlayGames('local').map(g => g.id).sort()).toEqual(five);
    for (const g of GAMES) expect(g.availability === 'available').toBe(g.loadGameComponent !== null);
  });

  it('Quick Play only returns playable games that support the mode', () => {
    const source = [playable('pingPong', ['ai', 'local']), playable('chess', ['local']), getGame('dotsAndBoxes'), { ...getGame('navalBattle'), availability: 'available' as const }];
    expect(getQuickPlayGames('ai', source).map(g => g.id)).toEqual(['pingPong']);
    expect(getQuickPlayGames('local', source).map(g => g.id)).toEqual(['pingPong', 'chess']);
  });

  it('checks mode compatibility', () => {
    expect(supportsMode(getGame('chess'), 'ai')).toBe(true);
    expect(supportsMode(playable('chess', ['local']), 'ai')).toBe(false);
  });

  it('sanitizes match options to values the game allows', () => {
    const g = getGame('pingPong');
    const defaults = { pointsToWin: 7, winByTwo: 'off', bestOf: 1, theme: 'classic', sensitivity: 'normal', control: 'relative' };
    expect(defaultMatchOptions(g)).toEqual(defaults);
    expect(sanitizeMatchOptions(g, { pointsToWin: 11, extra: 1 })).toEqual({ ...defaults, pointsToWin: 11 });
    expect(sanitizeMatchOptions(g, { pointsToWin: 99, theme: 'lava' })).toEqual(defaults);
    expect(sanitizeMatchOptions(g, null)).toEqual(defaults);
  });
});
