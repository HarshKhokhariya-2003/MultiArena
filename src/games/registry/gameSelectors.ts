import { GAME_BY_ID, GAMES } from './gameRegistry';
import {
  GAME_IDS, type CategoryFilter, type Difficulty, type GameDefinition, type GameId, type GameMode, type MatchOptions,
} from './gameTypes';

export const isGameId = (value: unknown): value is GameId =>
  typeof value === 'string' && (GAME_IDS as readonly string[]).includes(value);

export const getGame = (id: GameId): GameDefinition => GAME_BY_ID[id];

export const isGamePlayable = (game: GameDefinition): boolean =>
  game.availability === 'available' && game.loadGameComponent !== null;

export const supportsMode = (game: GameDefinition, mode: GameMode): boolean => game.modes.includes(mode);

export type GameFilter = {
  query?: string;
  category?: CategoryFilter;
  /** When set, only games whose id is in this list are returned (favorites / recent). */
  onlyIds?: readonly GameId[];
};

export function filterGames(filter: GameFilter, source: readonly GameDefinition[] = GAMES): GameDefinition[] {
  const q = (filter.query ?? '').trim().toLowerCase();
  const category = filter.category ?? 'all';
  const ids = filter.onlyIds ? new Set(filter.onlyIds) : null;
  return source.filter(
    g =>
      (category === 'all' || g.category === category) &&
      (!ids || ids.has(g.id)) &&
      (q === '' || g.title.toLowerCase().includes(q)),
  );
}

/** Games in the order of `ids`, silently dropping unknown ids. */
export const gamesFromIds = (ids: readonly GameId[]): GameDefinition[] =>
  ids.filter(isGameId).map(getGame);

/** Quick Play may only ever offer games with a working engine that support the chosen mode. */
export const getQuickPlayGames = (mode: GameMode, source: readonly GameDefinition[] = GAMES): GameDefinition[] =>
  source.filter(g => isGamePlayable(g) && supportsMode(g, mode));

export const FEATURED_GAME_IDS: readonly GameId[] = [
  'pingPong', 'airHockey', 'spinnerBattle', 'sumoBattle', 'swordDuel', 'ticTacToe',
];

export const defaultMatchOptions = (game: GameDefinition): MatchOptions =>
  Object.fromEntries(game.matchOptions.map(o => [o.key, o.defaultValue]));

/** Keeps only options the game declares, with values the game allows. */
export function sanitizeMatchOptions(game: GameDefinition, raw: unknown): MatchOptions {
  const out = defaultMatchOptions(game);
  if (typeof raw !== 'object' || raw === null) return out;
  const source = raw as Record<string, unknown>;
  for (const opt of game.matchOptions) {
    const v = source[opt.key];
    if (opt.choices.some(c => c.value === v)) out[opt.key] = v as number | string;
  }
  return out;
}

export const isDifficulty = (v: unknown): v is Difficulty => v === 'easy' || v === 'medium' || v === 'hard';
export const isGameMode = (v: unknown): v is GameMode => v === 'ai' || v === 'local';
