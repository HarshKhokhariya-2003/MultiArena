import type { ComponentType } from 'react';
import type { GameRenderer } from '../core/GameTypes';
import type { GameId, MatchOptions } from '../../registry/gameTypes';
import type { SeededRandom } from '../ai/SeededRandom';
import type { SoundId } from '../audio/SoundIds';
import type { ControlZone } from '../input/InputTypes';
import type { AIPlan, DifficultyProfile } from '../strategyAI/AIPlan';
import type { SearchResult } from '../strategyAI/Negamax';
import type { SearchTask } from '../strategyAI/SearchTask';
import type { TranspositionTable } from '../strategyAI/TranspositionTable';
import type { ControlsProps, EngineContext, GameConfiguration, GameInput, PlayerId } from '../core/GameTypes';
import type { SavedMatch } from '../../../stores/useBoardGameStore';
import type { BoardMoveHistory } from './BoardMoveHistory';
import type { BoardGameResult, BoardRules, PlayerNo, TurnPhase } from './BoardTypes';
import type { TurnTimer } from './TurnTimer';

/** Validated, game-independent settings shared by all strategy games. */
export type BoardGameSettings = {
  gameId: GameId;
  mode: 'ai' | 'local';
  difficulty: 'easy' | 'medium' | 'hard';
  seed: number;
  boardId: string;
  width: number; height: number; winLength: number; exact: boolean; gravity: boolean;
  bestOf: number;
  /** Seconds per turn, 0 = no limit. */
  turnLimit: number;
  practice: boolean;
  /** Undo allowed (practice always allows it). */
  undo: boolean;
  hints: boolean;
  /** Piece style id and board theme id. */
  style: string;
  theme: string;
  /** Gomoku: ask for confirmation before a stone is placed. */
  confirm: boolean;
  /** Gomoku rule variant: 'freestyle' | 'exact'. */
  variant: string;
  names: [string, string];
};

export type MoveAnim = { cell: number; row: number; col: number; player: PlayerNo; start: number; dur: number; fromRow: number; landed: boolean };
export type HintState = { revision: number; task: SearchTask<{ move: number; search?: SearchResult }> | null; move: number; text: string; threat: boolean };

/** Everything the screen needs to draw, plus per-game transient UI (zoom, preview column…) that never affects the rules. */
export type BoardUi = {
  previewCol: number;
  /** Gomoku view: 1 = whole board; offsets are in logical pixels. */
  scale: number; ox: number; oy: number;
  /** Gomoku: cell waiting for confirmation (-1 none). */
  pending: number;
  /** Active touches, for pan / pinch / tap detection. */
  touches: { id: number; x: number; y: number; sx: number; sy: number; t0: number }[];
  /** A second finger touched during this gesture, so it can never end as a tap. */
  multi: boolean;
  pinchDist: number;
  /** When the view was last zoomed, so a tap right after a pinch is never read as a placement. */
  zoomT: number;
};

export type BoardStats = {
  won: [number, number]; draws: number;
  moves: [number, number]; moveTime: [number, number];
  hints: number; undos: number; timeouts: number;
  fastestWin: number; longestRound: number; winLength: number; winDir: number;
};

export type RoundLog = { starter: PlayerNo; moves: ReturnType<BoardMoveHistory['toCompact']>; winner: PlayerNo | 0; combos: BoardGameResult['combos']; reason: string };

export type BoardGameState = {
  settings: BoardGameSettings;
  rules: BoardRules;
  board: Int8Array;
  phase: TurnPhase;
  /** Bumped by every change to the position (move, undo, redo, new round); stale AI results compare against it. */
  revision: number;
  round: number;
  starter: PlayerNo;
  turn: PlayerNo;
  history: BoardMoveHistory;
  filled: number;
  result: BoardGameResult | null;
  lastCell: number;
  now: number;
  roundStart: number;
  turnStart: number;
  timer: TurnTimer;
  reminded: boolean;
  anim: MoveAnim | null;
  endAt: number;
  hint: HintState | null;
  undoRequest: PlayerNo | null;
  invalidAt: number; invalidCell: number;
  bannerText: string; bannerAt: number;
  ui: BoardUi;
  stats: BoardStats;
  rounds: RoundLog[];
  tt: TranspositionTable;
  matchOver: boolean;
  restored: boolean;
  /** A saved match waiting for the player to continue it or start fresh. */
  restorePrompt: SavedMatch | null;
  lastMoveAt: number;
  /** Moves that were thrown away by undo this round, kept only so the stats can count them. */
  notice: string;
};

export type BoardEvent =
  | { type: 'moved'; player: PlayerId; row: number; col: number }
  | { type: 'invalid' }
  | { type: 'hint'; text: string }
  | { type: 'undo' }
  | { type: 'roundEnd'; winner: PlayerId | 'draw'; reason: string }
  | { type: 'reminder' };

/** The result of translating a touch into intent. move >= 0 asks to play it; INVALID_TAP gives "no" feedback. */
export const NO_MOVE = -1;
export const INVALID_TAP = -2;

export type ExplainArgs = { rules: BoardRules; board: Readonly<Int8Array>; settings: BoardGameSettings; move: number; player: PlayerNo; search?: SearchResult };

/** Everything one strategy game provides to the shared board-game engine. */
export interface BoardGameDef {
  id: GameId;
  logicalSize: { width: number; height: number };
  resolve(config: GameConfiguration): BoardGameSettings;
  validate(options: MatchOptions): string | null;
  createRules(s: BoardGameSettings): BoardRules;
  profile(s: BoardGameSettings, difficulty: 'easy' | 'medium' | 'hard'): DifficultyProfile;
  plan(a: { rules: BoardRules; board: Readonly<Int8Array>; toMove: PlayerNo; profile: DifficultyProfile; rng: SeededRandom; tt: TranspositionTable; settings: BoardGameSettings }): AIPlan;
  explain(a: ExplainArgs): string;
  /** Touch → move. `canMove` is false while it is not a human's turn (pan/zoom may still work). */
  pointer(state: BoardGameState, input: Extract<GameInput, { type: 'drag' | 'tap' }>, ctx: EngineContext<BoardEvent>, canMove: boolean): number;
  /** Optional handler for UI buttons specific to a game (confirm, reset zoom…); returns a move or NO_MOVE. */
  uiButton?(state: BoardGameState, id: string): number;
  /** Seconds the placement animation takes (the rules never wait for it). */
  animDuration(state: BoardGameState, row: number): number;
  /** A threat the player should know about after the AI moved (Gomoku); only used when hints are on. */
  threatAfterMove?(state: BoardGameState): boolean;
  winHold: number;
  sounds: { place: SoundId; invalid: SoundId; turn: SoundId; win: SoundId; draw: SoundId; victory: SoundId; land?: SoundId; drop?: SoundId; select?: SoundId; threat?: SoundId };
  renderer(): GameRenderer<BoardGameState>;
  zones(): ControlZone[];
  Controls?: ComponentType<ControlsProps>;
}
