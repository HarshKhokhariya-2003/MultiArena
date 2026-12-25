import { findLinesThrough } from './LineScan';
import type { BoardConfiguration, BoardGameResult, BoardRules, PlayerNo } from './BoardTypes';

/** Cells ordered from the centre outwards, so move generation tries the strongest-looking squares first. */
function centreOrder(w: number, h: number): number[] {
  const cx = (w - 1) / 2; const cy = (h - 1) / 2;
  return Array.from({ length: w * h }, (_, i) => i).sort((a, b) => {
    const da = Math.hypot(Math.floor(a / w) - cy, (a % w) - cx);
    const db = Math.hypot(Math.floor(b / w) - cy, (b % w) - cx);
    return da - db || a - b;
  });
}

function resultFor(cfg: BoardConfiguration, board: Readonly<Int8Array>, cell: number, player: PlayerNo, full: boolean): BoardGameResult | null {
  const combos = findLinesThrough(board, cfg.width, cfg.height, cell, cfg.winLength, cfg.exact);
  if (combos.length > 0) return { winner: player, combos, reason: 'line' };
  return full ? { winner: 0, combos: [], reason: 'full' } : null;
}

/** Marks go on any empty square (Tic Tac Toe, Five in a Row). */
export function createFreePlacementRules(config: BoardConfiguration): BoardRules {
  const cells = config.width * config.height;
  const order = centreOrder(config.width, config.height);
  return {
    config,
    emptyBoard: () => new Int8Array(cells),
    legalMoves: board => order.filter(c => board[c] === 0),
    isLegal: (board, move) => Number.isInteger(move) && move >= 0 && move < cells && board[move] === 0,
    place(board, move, player) { board[move] = player; return move; },
    remove(board, cell) { board[cell] = 0; },
    result(board, cell, player) {
      let filled = true;
      for (let i = 0; i < cells; i++) if (board[i] === 0) { filled = false; break; }
      return resultFor(config, board, cell, player, filled);
    },
  };
}

/** Discs drop to the lowest free square of a column (Connect Four). A move is a column number. */
export function createGravityRules(config: BoardConfiguration): BoardRules {
  const { width: w, height: h } = config;
  const cells = w * h;
  const cols = Array.from({ length: w }, (_, i) => i).sort((a, b) => Math.abs(a - (w - 1) / 2) - Math.abs(b - (w - 1) / 2) || a - b);
  const landing = (board: Readonly<Int8Array>, col: number): number => {
    for (let r = h - 1; r >= 0; r--) if (board[r * w + col] === 0) return r * w + col;
    return -1;
  };
  return {
    config,
    emptyBoard: () => new Int8Array(cells),
    legalMoves: board => cols.filter(c => board[c] === 0),
    isLegal: (board, move) => Number.isInteger(move) && move >= 0 && move < w && board[move] === 0,
    place(board, move, player) { const cell = landing(board, move); board[cell] = player; return cell; },
    remove(board, cell) { board[cell] = 0; },
    result(board, cell, player) {
      let full = true;
      for (let c = 0; c < w; c++) if (board[c] === 0) { full = false; break; }
      return resultFor(config, board, cell, player, full);
    },
  };
}
