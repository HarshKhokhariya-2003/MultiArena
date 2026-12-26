import type { Difficulty, MatchOptions } from '../registry/gameTypes';
import {
  AI_LEVELS, BOARD_IDS, MEMORY_MODES, MOVE_RULES,
  type AiLevel, type BoardId, type BoardSpec, type EngineConfig, type MemoryMode, type MoveRule, type TurnRule,
} from './MemoryTypes';
import { COLLECTION_IDS, ENV_IDS, type CollectionId, type EnvId } from './CardArtTypes';

export const BOARDS: Readonly<Record<BoardId, BoardSpec>> = {
  beginner: { id: 'beginner', rows: 2, cols: 3, pairs: 3, label: 'Beginner 2x3' },
  easy: { id: 'easy', rows: 3, cols: 4, pairs: 6, label: 'Easy 3x4' },
  medium: { id: 'medium', rows: 4, cols: 4, pairs: 8, label: 'Medium 4x4' },
  hard: { id: 'hard', rows: 4, cols: 6, pairs: 12, label: 'Hard 4x6' },
  expert: { id: 'expert', rows: 6, cols: 6, pairs: 18, label: 'Expert 6x6' },
};

/** Attempts allowed per pair for Limited Moves. */
export const MOVE_FACTOR: Readonly<Record<MoveRule, number>> = { relaxed: 2.6, normal: 2.0, tight: 1.5 };
export const MODE_LABEL: Readonly<Record<MemoryMode, string>> = {
  versus: 'Versus', solo: 'Solo', timeAttack: 'Time Attack', limitedMoves: 'Limited Moves', preview: 'Preview', progressive: 'Challenge ladder',
};
export const isSoloMode = (m: MemoryMode): boolean => m !== 'versus';

/** Attempts allowed for a board: never fewer than the number of pairs. */
export function moveAllowance(board: BoardId, rule: MoveRule): number {
  const pairs = BOARDS[board].pairs;
  return Math.max(pairs, Math.ceil(pairs * MOVE_FACTOR[rule]));
}

/** Time every card stays visible in Preview mode. */
export function previewMsFor(board: BoardId): number {
  return 1500 + BOARDS[board].pairs * 450;
}

export interface MemorySettings {
  mode: MemoryMode;
  board: BoardId;
  level: AiLevel;
  collection: CollectionId;
  env: EnvId;
  turnRule: TurnRule;
  timeLimitSec: number;
  moveLimit: MoveRule;
}

const pickOf = <T extends string>(list: readonly T[], v: unknown, fallback: T): T => (typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : fallback);
const DIFFICULTY_LEVEL: Record<Difficulty, AiLevel> = { easy: 'easy', medium: 'medium', hard: 'hard' };

/** Parses the generic setup options defensively; unknown or missing values fall back to defaults. */
export function parseMemoryOptions(options: MatchOptions | undefined, difficulty: Difficulty): MemorySettings {
  const o = options ?? {};
  const t = Number(o.timeLimit);
  return {
    mode: pickOf(MEMORY_MODES, o.mode, 'versus'),
    board: pickOf(BOARD_IDS, o.board, 'medium'),
    level: pickOf(AI_LEVELS, o.level, DIFFICULTY_LEVEL[difficulty] ?? 'medium'),
    collection: pickOf(COLLECTION_IDS, o.collection, 'animals'),
    env: pickOf(ENV_IDS, o.env, 'wood'),
    turnRule: pickOf(['again', 'alternate'] as const, o.turnRule, 'again'),
    timeLimitSec: Number.isFinite(t) && t >= 15 && t <= 600 ? Math.round(t) : 90,
    moveLimit: pickOf(MOVE_RULES, o.moveLimit, 'normal'),
  };
}

/** Builds the engine configuration for the chosen mode (the challenge ladder builds its own from MemoryChallenges). */
export function engineConfigFor(s: MemorySettings, seed: number): EngineConfig {
  const b = BOARDS[s.board];
  return {
    rows: b.rows, cols: b.cols, players: isSoloMode(s.mode) ? 1 : 2, turnRule: s.turnRule,
    previewMs: s.mode === 'preview' ? previewMsFor(s.board) : 0,
    timeLimitMs: s.mode === 'timeAttack' ? s.timeLimitSec * 1000 : null,
    moveLimit: s.mode === 'limitedMoves' ? moveAllowance(s.board, s.moveLimit) : null,
    seed,
  };
}
