import { BOARD_BOX } from '../shared/board/BoardDraw';
import type { BoardUi } from '../shared/turnBased/BoardGameTypes';

export const MAX_ZOOM = 3.6;
/** Spacing between lines in board units (the board is BOARD_BOX.size wide at zoom 1). */
export const spacing = (n: number): number => BOARD_BOX.size / n;
/** Position of an intersection in board-local units. */
export const localXY = (n: number, cell: number): { x: number; y: number } => {
  const s = spacing(n);
  return { x: ((cell % n) + 0.5) * s, y: (Math.floor(cell / n) + 0.5) * s };
};

/** Keep the board covering the viewport. */
export function clampView(ui: BoardUi): void {
  const min = BOARD_BOX.size - ui.scale * BOARD_BOX.size;
  ui.ox = Math.min(0, Math.max(min, ui.ox));
  ui.oy = Math.min(0, Math.max(min, ui.oy));
}

export function resetView(ui: BoardUi): void { ui.scale = 1; ui.ox = 0; ui.oy = 0; }

/** Zoom by `factor` keeping the point (fx, fy) (screen coordinates) fixed under the fingers. */
export function zoomAt(ui: BoardUi, factor: number, fx: number, fy: number, now: number): void {
  const next = Math.min(MAX_ZOOM, Math.max(1, ui.scale * factor));
  const k = next / ui.scale;
  const lx = fx - BOARD_BOX.x; const ly = fy - BOARD_BOX.y;
  ui.ox = lx - (lx - ui.ox) * k;
  ui.oy = ly - (ly - ui.oy) * k;
  ui.scale = next;
  ui.zoomT = now;
  clampView(ui);
}

export const insideBox = (x: number, y: number): boolean => x >= BOARD_BOX.x && x <= BOARD_BOX.x + BOARD_BOX.size && y >= BOARD_BOX.y && y <= BOARD_BOX.y + BOARD_BOX.size;

/** The intersection nearest to a touch point, or -1 when the touch is outside the board or too far from any intersection. */
export function cellAtPoint(ui: BoardUi, n: number, x: number, y: number): number {
  if (!insideBox(x, y)) return -1;
  const sp = spacing(n);
  const bx = (x - BOARD_BOX.x - ui.ox) / ui.scale; const by = (y - BOARD_BOX.y - ui.oy) / ui.scale;
  const col = Math.round(bx / sp - 0.5); const row = Math.round(by / sp - 0.5);
  if (col < 0 || col >= n || row < 0 || row >= n) return -1;
  const dx = bx - (col + 0.5) * sp; const dy = by - (row + 0.5) * sp;
  return Math.hypot(dx, dy) <= sp * 0.72 ? row * n + col : -1;
}

export const screenXY = (ui: BoardUi, n: number, cell: number): { x: number; y: number } => {
  const l = localXY(n, cell);
  return { x: BOARD_BOX.x + ui.ox + l.x * ui.scale, y: BOARD_BOX.y + ui.oy + l.y * ui.scale };
};
