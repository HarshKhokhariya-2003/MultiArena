import { getGame, isDifficulty, isGameId, isGameMode, sanitizeMatchOptions, supportsMode } from '../games/registry/gameSelectors';
import type { Difficulty, GameDefinition, GameMode, MatchOptions } from '../games/registry/gameTypes';

export type ValidGameplayParams = { game: GameDefinition; mode: GameMode; difficulty: Difficulty; options: MatchOptions };

/** Validates untrusted route params for the Gameplay screen. Returns null when anything is invalid. */
export function parseGameplayParams(raw: unknown): ValidGameplayParams | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (!isGameId(r.gameId) || !isGameMode(r.mode) || !isDifficulty(r.difficulty)) return null;
  const game = getGame(r.gameId);
  if (!supportsMode(game, r.mode) || !game.difficulties.includes(r.difficulty)) return null;
  return { game, mode: r.mode, difficulty: r.difficulty, options: sanitizeMatchOptions(game, r.options) };
}
