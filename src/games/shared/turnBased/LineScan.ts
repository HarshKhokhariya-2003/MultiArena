import { AXES, type WinningCombination } from './BoardTypes';

/**
 * Every sequence of at least `k` (or exactly `k`) of the same player's pieces that passes through `cell`.
 * Looks along the four axes in both directions, so a win is found wherever on the board it happens.
 */
export function findLinesThrough(board: Readonly<Int8Array>, w: number, h: number, cell: number, k: number, exact: boolean): WinningCombination[] {
  const player = board[cell] as 1 | 2;
  const out: WinningCombination[] = [];
  if (player !== 1 && player !== 2) return out;
  const r0 = Math.floor(cell / w);
  const c0 = cell % w;
  for (const { dir, dr, dc } of AXES) {
    let back = 0;
    for (let r = r0 - dr, c = c0 - dc; r >= 0 && r < h && c >= 0 && c < w && board[r * w + c] === player; r -= dr, c -= dc) back++;
    let fwd = 0;
    for (let r = r0 + dr, c = c0 + dc; r >= 0 && r < h && c >= 0 && c < w && board[r * w + c] === player; r += dr, c += dc) fwd++;
    const len = back + fwd + 1;
    if (exact ? len !== k : len < k) continue;
    const cells: number[] = [];
    for (let i = -back; i <= fwd; i++) cells.push((r0 + dr * i) * w + (c0 + dc * i));
    out.push({ player, cells, direction: dir, length: len });
  }
  return out;
}

/** Scan the whole board. Used to validate a restored position, not during play. */
export function findAllLines(board: Readonly<Int8Array>, w: number, h: number, k: number, exact: boolean): WinningCombination[] {
  const out: WinningCombination[] = [];
  for (const { dir, dr, dc } of AXES) {
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        const p = board[r * w + c];
        if (p === 0) continue;
        const pr = r - dr; const pc = c - dc;
        if (pr >= 0 && pr < h && pc >= 0 && pc < w && board[pr * w + pc] === p) continue; // not the start of a run
        const cells: number[] = [];
        for (let rr = r, cc = c; rr >= 0 && rr < h && cc >= 0 && cc < w && board[rr * w + cc] === p; rr += dr, cc += dc) cells.push(rr * w + cc);
        if (exact ? cells.length === k : cells.length >= k) out.push({ player: p as 1 | 2, cells, direction: dir, length: cells.length });
      }
    }
  }
  return out;
}
