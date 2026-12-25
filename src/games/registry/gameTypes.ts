import type { GameRoster } from '../shared/characters/Roster';
import type { ComponentType } from 'react';
import type { PlayerConfig } from '../../utils/playerConfig';

export const GAME_IDS = [
  'pingPong', 'airHockey', 'spinnerBattle', 'pool', 'ticTacToe', 'snakeBattle', 'penaltyShootout',
  'sumoBattle', 'chess', 'connectFour', 'miniGolf', 'racingCars', 'checkers', 'basketball',
  'rockPaperScissors', 'quickTap', 'memoryMatch', 'dotsAndBoxes', 'navalBattle', 'fiveInARow',
  'hungryHippos', 'barrierBattle', 'tripleMatch', 'numberClash', 'lineThemUp', 'swordDuel', 'tugOfWar',
] as const;

export type GameId = (typeof GAME_IDS)[number];

export type GameCategory = 'sports' | 'action' | 'strategy' | 'puzzle' | 'reaction' | 'board';
export type GameMode = 'ai' | 'local';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type GameTiming = 'real-time' | 'turn-based';
export type GameAvailability = 'available' | 'in-development';
export type GameOrientation = 'portrait' | 'landscape' | 'any';

export type MatchOptionValue = number | string;

/** A game-specific match setting rendered generically by the Player Setup screen. */
export type MatchOption = {
  key: string;
  label: string;
  choices: ReadonlyArray<{ value: MatchOptionValue; label: string }>;
  defaultValue: MatchOptionValue;
};

export type MatchOptions = Record<string, MatchOptionValue>;

/** What a finished match reports to the host (result screen and match history). */
export type MatchSummary = {
  winner: 'p1' | 'p2' | 'draw';
  /** Total points across all rounds. */
  scores: readonly [number, number];
  roundsWon: readonly [number, number];
  roundCount: number;
  durationSec: number;
  reason: 'score' | 'rounds' | 'time' | 'forfeit';
  /** Game-specific statistics, keyed as declared in games/registry/gameStats.ts. */
  stats: Readonly<Record<string, number>>;
};

export type GameScreenProps = {
  gameId: GameId;
  mode: GameMode;
  difficulty: Difficulty;
  options: MatchOptions;
  player1: PlayerConfig;
  player2: PlayerConfig;
  onExit: () => void;
  /** Called once when the match is decided, so the host can show the result screen. */
  onFinish?: (outcome: 'p1' | 'p2' | 'draw', summary: MatchSummary) => void;
};

/** Future gameplay registration. `null` means no engine exists yet. */
export type GameComponentLoader = () => Promise<{ default: ComponentType<GameScreenProps> }>;

export type GameDefinition = {
  id: GameId;
  number: number;
  title: string;
  shortDescription: string;
  instructions: readonly string[];
  rules: readonly string[];
  winCondition: string;
  category: GameCategory;
  accent: string;
  background: readonly [string, string];
  modes: readonly GameMode[];
  difficulties: readonly Difficulty[];
  durationMinutes: { min: number; max: number };
  minPlayers: number;
  maxPlayers: number;
  timing: GameTiming;
  orientation: GameOrientation;
  availability: GameAvailability;
  matchOptions: readonly MatchOption[];
  /** Characters and arenas to choose from before the match (games with a character-selection step), else null. */
  roster: GameRoster | null;
  loadGameComponent: GameComponentLoader | null;
};

export type CategoryFilter = 'all' | GameCategory;
