/** Shared types for the Memory Match engine, AI and screen. Pure TypeScript, no React or Skia. */

export const MEMORY_MODES = ['versus', 'solo', 'timeAttack', 'limitedMoves', 'preview', 'progressive'] as const;
export type MemoryMode = (typeof MEMORY_MODES)[number];
export const BOARD_IDS = ['beginner', 'easy', 'medium', 'hard', 'expert'] as const;
export type BoardId = (typeof BOARD_IDS)[number];
export const AI_LEVELS = ['beginner', 'easy', 'medium', 'hard', 'expert'] as const;
export type AiLevel = (typeof AI_LEVELS)[number];
export const MOVE_RULES = ['relaxed', 'normal', 'tight'] as const;
export type MoveRule = (typeof MOVE_RULES)[number];
export type TurnRule = 'again' | 'alternate';

/** Player seat index: 0 = player one (the human in AI mode), 1 = player two or the computer. */
export type Seat = 0 | 1;

export interface BoardSpec { id: BoardId; rows: number; cols: number; pairs: number; label: string }

/** Everything the engine needs to build and run one game. */
export interface EngineConfig {
  rows: number;
  cols: number;
  /** 1 = solo (no opponent), 2 = two seats taking turns. */
  players: 1 | 2;
  turnRule: TurnRule;
  /** Milliseconds all cards stay face up before play starts (0 = no preview). */
  previewMs: number;
  /** Time Attack clock; null = no limit. */
  timeLimitMs: number | null;
  /** Maximum attempts (pairs of flips); null = no limit. */
  moveLimit: number | null;
  seed: number;
}

export type CardState = 'down' | 'up' | 'matched';
export interface Card { identity: number; state: CardState; /** Who collected the card, or -1. */ owner: -1 | Seat }

export type EnginePhase = 'preview' | 'playing' | 'over';
export type EndReason = 'complete' | 'timeout' | 'moves';

export type SelectRefusal = 'notPlaying' | 'resolving' | 'badIndex' | 'matched' | 'alreadyUp';
export type SelectResult =
  | { ok: false; reason: SelectRefusal }
  | { ok: true; stage: 'first' | 'second'; index: number; identity: number; pair: { a: number; b: number; match: boolean } | null };

export interface ResolveResult {
  match: boolean;
  a: number;
  b: number;
  seat: Seat;
  /** Seat that plays next (may equal `seat`). */
  next: Seat;
  /** Streak of consecutive matches by `seat` after this resolution. */
  streak: number;
  ended: EndReason | null;
}

export interface TickResult { previewEnded: boolean; ended: EndReason | null; /** Set when a timeout auto-resolved the pending pair. */ autoResolved: ResolveResult | null }

export interface MemorySaveData {
  v: 1;
  sig: string;
  config: EngineConfig;
  cards: Array<{ identity: number; state: 'down' | 'matched'; owner: -1 | Seat }>;
  current: Seat;
  scores: [number, number];
  attemptsBy: [number, number];
  streak: [number, number];
  longest: [number, number];
  attempts: number;
  clockMs: number;
  /** Remembered observations of the computer (index, identity, last seen turn). */
  ai: { turn: number; entries: Array<{ index: number; identity: number; seen: number }> } | null;
  challenge: number;
  savedAt: number;
}

/** What the final screen reports. */
export interface MemoryOutcome {
  winner: Seat | 'draw' | 'none';
  reason: EndReason;
  completed: boolean;
}
