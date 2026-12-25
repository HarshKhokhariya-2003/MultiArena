import { SCENES } from '../src/components/arcade/thumbnailScenes';
import { CATEGORY_FILTERS } from '../src/games/registry/gameCategories';
import { GAMES, GAME_BY_ID } from '../src/games/registry/gameRegistry';
import { GAME_IDS } from '../src/games/registry/gameTypes';

const EXPECTED: ReadonlyArray<[string, string]> = [
  ['pingPong', 'sports'], ['airHockey', 'sports'], ['spinnerBattle', 'action'], ['pool', 'sports'],
  ['ticTacToe', 'board'], ['snakeBattle', 'action'], ['penaltyShootout', 'sports'], ['sumoBattle', 'action'],
  ['chess', 'strategy'], ['connectFour', 'board'], ['miniGolf', 'sports'], ['racingCars', 'action'],
  ['checkers', 'strategy'], ['basketball', 'sports'], ['rockPaperScissors', 'reaction'], ['quickTap', 'reaction'],
  ['memoryMatch', 'puzzle'], ['dotsAndBoxes', 'strategy'], ['navalBattle', 'strategy'], ['fiveInARow', 'board'],
  ['hungryHippos', 'action'], ['barrierBattle', 'strategy'], ['tripleMatch', 'puzzle'], ['numberClash', 'puzzle'],
  ['lineThemUp', 'puzzle'], ['swordDuel', 'action'], ['tugOfWar', 'reaction'],
];

describe('game registry', () => {
  it('contains exactly the 27 specified games in order with the specified categories', () => {
    expect(GAMES).toHaveLength(27);
    expect(GAMES.map(g => [g.id, g.category])).toEqual(EXPECTED);
    expect(GAMES.map(g => g.number)).toEqual(Array.from({ length: 27 }, (_, i) => i + 1));
  });

  it('has unique ids, titles and descriptions', () => {
    for (const key of ['id', 'title', 'shortDescription'] as const) {
      expect(new Set(GAMES.map(g => g[key])).size).toBe(27);
    }
    expect(new Set(GAME_IDS).size).toBe(27);
    expect(Object.keys(GAME_BY_ID)).toHaveLength(27);
  });

  it('has complete metadata for every game', () => {
    for (const g of GAMES) {
      expect(g.instructions.length).toBeGreaterThan(0);
      expect(g.rules.length).toBeGreaterThan(0);
      expect(g.winCondition.length).toBeGreaterThan(0);
      expect(g.modes.length).toBeGreaterThan(0);
      expect(g.difficulties.length).toBeGreaterThan(0);
      expect(g.durationMinutes.min).toBeLessThanOrEqual(g.durationMinutes.max);
      expect(g.minPlayers).toBeLessThanOrEqual(g.maxPlayers);
      expect(g.accent).toMatch(/^#[0-9A-F]{6}$/i);
      expect(g.background).toHaveLength(2);
      expect(['real-time', 'turn-based']).toContain(g.timing);
    }
  });

  it('keeps availability consistent with gameplay registration', () => {
    for (const g of GAMES) expect(g.availability === 'available').toBe(g.loadGameComponent !== null);
  });

  it('has match option defaults that are valid choices', () => {
    for (const g of GAMES) {
      for (const o of g.matchOptions) expect(o.choices.map(c => c.value)).toContain(o.defaultValue);
    }
  });

  it('has a distinct thumbnail scene for every game', () => {
    expect(Object.keys(SCENES).sort()).toEqual([...GAME_IDS].sort());
  });

  it('exposes category filters for every category used by a game', () => {
    const keys = CATEGORY_FILTERS.map(c => c.key);
    expect(keys[0]).toBe('all');
    for (const g of GAMES) expect(keys).toContain(g.category);
  });
});
