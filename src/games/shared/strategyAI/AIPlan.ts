import type { SearchBudget, SearchBudgetConfig } from './SearchBudget';
import type { SearchResult } from './Negamax';

export type AIMoveKind = 'win' | 'block' | 'search' | 'random' | 'mistake' | 'opening';
export type AIMove = { move: number; kind: AIMoveKind; search?: SearchResult };
/** One decision in progress: a cooperative generator plus the budget that limits it. */
export type AIPlan = { gen: Generator<void, AIMove>; budget: SearchBudget };

/** Everything that makes one difficulty level different from another. */
export type DifficultyProfile = {
  budget: SearchBudgetConfig;
  /** Lowest time (seconds of game clock) before the move is played, so the AI does not answer instantly. */
  minThinkSec: number;
  /** Chance of taking a move that wins at once when one exists. */
  winChance: number;
  /** Chance of stopping the rival's immediate win when no winning move of its own exists. */
  blockChance: number;
  /** Chance of playing one of the next-best moves instead of the best one (never overrides a win or a forced block). */
  mistakeRate: number;
  /** How many of the best moves a mistake may choose from. */
  mistakeTop: number;
  /** false = pick a random legal move (easy). */
  useSearch: boolean;
  /** Pick randomly among equally good moves so games differ. */
  randomTies: boolean;
  ttEntries: number;
};
