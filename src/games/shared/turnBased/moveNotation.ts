import type { GameId } from '../../registry/gameTypes';

const GOMOKU_LETTERS = 'ABCDEFGHJKLMNOPQRST'; // no I, so it is never mistaken for 1

/** Human-readable move name: B2 for Tic Tac Toe, "Column 4" for Connect Four, H8 for Five in a Row. */
export function moveNotation(gameId: GameId | string, row: number, col: number, height: number): string {
  if (gameId === 'connectFour') return `Column ${col + 1}`;
  if (gameId === 'fiveInARow') return `${GOMOKU_LETTERS[col] ?? '?'}${height - row}`;
  return `${String.fromCharCode(65 + col)}${row + 1}`;
}
