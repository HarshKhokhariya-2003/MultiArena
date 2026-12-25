import type { PlayerId } from '../core/GameTypes';

/** Players on a board are numbered 1 and 2 (cell value 0 is empty); PlayerId ('p1' / 'p2') is used at the session boundary. */
export type PlayerNo = 1 | 2;
export type BoardCell = 0 | 1 | 2;
export const toPlayerNo = (p: PlayerId): PlayerNo => (p === 'p1' ? 1 : 2);
export const toPlayerId = (n: PlayerNo): PlayerId => (n === 1 ? 'p1' : 'p2');
export const otherNo = (n: PlayerNo): PlayerNo => (n === 1 ? 2 : 1);

export type BoardPosition = { row: number; col: number };
export type Direction = 'horizontal' | 'vertical' | 'diagonal' | 'antiDiagonal';
/** dr/dc are the step for each axis. `diagonal` runs down-right, `antiDiagonal` runs down-left. */
export const AXES: readonly { dir: Direction; dr: number; dc: number }[] = [
  { dir: 'horizontal', dr: 0, dc: 1 },
  { dir: 'vertical', dr: 1, dc: 0 },
  { dir: 'diagonal', dr: 1, dc: 1 },
  { dir: 'antiDiagonal', dr: 1, dc: -1 },
];
export const DIRECTION_CODE: Record<Direction, number> = { horizontal: 1, vertical: 2, diagonal: 3, antiDiagonal: 4 };

/** Static description of a board. `winLength` is the sequence needed; `exact` means longer sequences do not win. */
export type BoardConfiguration = {
  width: number;
  height: number;
  winLength: number;
  /** Discs fall to the lowest free cell of a column (Connect Four). Moves are column numbers. */
  gravity: boolean;
  exact: boolean;
};

/** One move taken. Compact on purpose: full boards are rebuilt by replaying these. */
export type BoardMove = {
  id: number;
  player: PlayerNo;
  /** 1-based turn number within the round. */
  turn: number;
  /** The game's own move code (a cell index, or a column for gravity boards). */
  move: number;
  row: number;
  col: number;
  /** Seconds since the round started. */
  t: number;
};

export type WinningCombination = { player: PlayerNo; cells: number[]; direction: Direction; length: number };
export type BoardGameResult = { winner: PlayerNo | 0; combos: WinningCombination[]; reason: 'line' | 'full' | 'timeout' };

/** The rules every board game implements. Pure: the same board and move always give the same answer. */
export interface BoardRules {
  readonly config: BoardConfiguration;
  emptyBoard(): Int8Array;
  /** Legal moves in a sensible default order (best-looking first). */
  legalMoves(board: Readonly<Int8Array>): number[];
  isLegal(board: Readonly<Int8Array>, move: number): boolean;
  /** Put a piece down and return the cell index it landed on. The move must be legal. */
  place(board: Int8Array, move: number, player: PlayerNo): number;
  /** Take back the piece at a cell (undo, or search backtracking). */
  remove(board: Int8Array, cell: number): void;
  /** Outcome after `player` placed at `cell`, or null while the round goes on. */
  result(board: Readonly<Int8Array>, cell: number, player: PlayerNo): BoardGameResult | null;
}

export type TurnPhase =
  | 'initializing' | 'ready' | 'playerTurn' | 'aiThinking' | 'animatingMove'
  | 'evaluatingResult' | 'roundOver' | 'paused' | 'matchOver' | 'disposed';

export const cellRow = (cell: number, width: number): number => Math.floor(cell / width);
export const cellCol = (cell: number, width: number): number => cell % width;
