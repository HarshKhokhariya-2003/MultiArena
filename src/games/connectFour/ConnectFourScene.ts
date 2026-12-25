import { createPicture, Skia, type SkCanvas, type SkPicture } from '@shopify/react-native-skia';
import { backdrop, BOARD_BOX, BOARD_H, BOARD_W, clamp01, drawBanner, drawDim, drawStatus, drawWinLine } from '../shared/board/BoardDraw';
import { findById } from '../shared/board/BoardTheme';
import { darken, drawRoundPiece, lighten, pieceKind } from '../shared/board/PieceArt';
import { Gfx } from '../shared/rendering/premium/Gfx';
import type { GameRenderer, RenderContext } from '../shared/core/GameTypes';
import { Painter } from '../shared/rendering/Painter';
import type { BoardGameState } from '../shared/turnBased/BoardGameTypes';
import { C4_THEMES } from './ConnectFourConfig';

const painter = new Painter();
const gfx = new Gfx();
const framePics = new Map<string, SkPicture>();
const piecePics = new Map<string, SkPicture>();

export type C4Geometry = { cell: number; frameX: number; frameY: number; w: number; h: number };
export function c4Geometry(w: number, h: number): C4Geometry {
  const cell = Math.min(BOARD_BOX.size / w, (BOARD_BOX.size - 70) / h);
  const content = cell * h + cell * 0.7;
  const pad = (BOARD_BOX.size - content) / 2;
  return { cell, frameX: BOARD_BOX.x + (BOARD_BOX.size - cell * w) / 2, frameY: BOARD_BOX.y + pad + cell * 0.7, w, h };
}
export const c4X = (g: C4Geometry, col: number): number => g.frameX + col * g.cell + g.cell / 2;
export const c4Y = (g: C4Geometry, row: number): number => g.frameY + row * g.cell + g.cell / 2;
export function c4CellXY(g: C4Geometry, cell: number): { x: number; y: number } { return { x: c4X(g, cell % g.w), y: c4Y(g, Math.floor(cell / g.w)) }; }
/** Column under a point, or -1 when the touch is nowhere near the board. */
export function c4ColumnAt(w: number, h: number, x: number, y: number): number {
  const g = c4Geometry(w, h);
  if (y < BOARD_BOX.y - 40 || y > g.frameY + g.cell * h + 150) return -1;
  const col = Math.floor((x - g.frameX) / g.cell);
  return col < 0 || col >= w ? -1 : col;
}
export function landingRow(board: Readonly<Int8Array>, w: number, h: number, col: number): number {
  for (let r = h - 1; r >= 0; r--) if (board[r * w + col] === 0) return r;
  return -1;
}

function framePicture(themeId: string, w: number, h: number): SkPicture {
  const key = `${themeId}|${w}x${h}`;
  const hit = framePics.get(key);
  if (hit) return hit;
  const th = findById(C4_THEMES, themeId, C4_THEMES[0]);
  const g = c4Geometry(w, h);
  const p = painter;
  const pic = createPicture(c => {
    const fw = g.cell * w; const fh = g.cell * h;
    p.roundRect(c, g.frameX - 10, g.frameY - 4, fw + 20, fh + 22, 26, '#000000', 0.3);
    gfx.vGradRRect(c, g.frameX - 12, g.frameY - 12, fw + 24, fh + 24, 26, [[0, lighten(th.edge, 0.35)], [0.5, th.edge], [1, darken(th.edge, 0.4)]]);
    gfx.dGradRRect(c, g.frameX - 4, g.frameY - 4, fw + 8, fh + 8, 22, [[0, lighten(th.surface, 0.22)], [0.5, th.surface], [1, darken(th.surface, 0.3)]]);
    p.roundRect(c, g.frameX, g.frameY, fw, 10, 5, '#FFFFFF', 0.1);
    p.roundRectOutline(c, g.frameX - 4, g.frameY - 4, fw + 8, fh + 8, 22, 2, '#FFFFFF', 0.18);
    for (let r = 0; r < h; r++) for (let col = 0; col < w; col++) {
      const x = c4X(g, col); const y = c4Y(g, r);
      const rad = g.cell * 0.4;
      p.circle(c, x, y + 2, rad + 2, '#000000', 0.18);
      p.circle(c, x, y, rad, th.glow ? '#05030F' : th.grid, 1);
      c.drawCircle(x, y, rad, gfx.radialPaint(x + rad * 0.2, y + rad * 0.45, rad * 1.4, [[0, '#00000000'], [0.7, '#00000040'], [1, '#00000090']]));
      p.circle(c, x, y + rad * 0.88, rad * 0.12, '#FFFFFF', 0.08);
      if (th.glow) p.ring(c, x, y, rad, 3, th.edge, 0.9);
      else p.ring(c, x, y, rad, 2.5, th.surfaceAlt, 0.9);
    }
  }, Skia.XYWHRect(0, 0, BOARD_W, BOARD_H));
  framePics.set(key, pic);
  return pic;
}

function piecesPicture(s: Readonly<BoardGameState>, exclude: number): SkPicture {
  const set = s.settings;
  const key = `${set.theme}|${set.style}|${set.width}x${set.height}|${s.revision}|${exclude}|${s.board.length}`;
  const hit = piecePics.get(key);
  if (hit) return hit;
  if (piecePics.size > 6) piecePics.clear();
  const th = findById(C4_THEMES, set.theme, C4_THEMES[0]);
  const g = c4Geometry(set.width, set.height);
  const kind = pieceKind(set.style);
  const pic = createPicture(c => {
    for (let i = 0; i < s.board.length; i++) {
      const v = s.board[i];
      if (v === 0 || i === exclude) continue;
      const { x, y } = c4CellXY(g, i);
      drawRoundPiece(c, painter, x, y, g.cell * 0.4, kind, v as 1 | 2, th);
    }
  }, Skia.XYWHRect(0, 0, BOARD_W, BOARD_H));
  piecePics.set(key, pic);
  return pic;
}

/** Falls with gravity-like acceleration, then settles with one small bounce. */
export function dropY(g: C4Geometry, row: number, u: number): number {
  const top = g.frameY - g.cell * 0.55; const target = c4Y(g, row);
  const fall = 0.74;
  if (u < fall) { const k = u / fall; return top + (target - top) * k * k; }
  const v = (u - fall) / (1 - fall);
  return target - Math.sin(Math.min(1, v) * Math.PI) * g.cell * 0.1 * (1 - v);
}

export const connectFourRenderer: GameRenderer<BoardGameState> = {
  draw(c: SkCanvas, s: Readonly<BoardGameState>, rc: RenderContext): void {
    const set = s.settings; const w = set.width; const h = set.height;
    const th = findById(C4_THEMES, set.theme, C4_THEMES[0]);
    const kind = pieceKind(set.style);
    const g = c4Geometry(w, h);
    const p = painter; const now = rc.time;
    c.drawPicture(backdrop(p, th));
    drawStatus(c, p, s as BoardGameState, th, (cv, x, y, r, pl) => drawRoundPiece(cv, p, x, y, r, kind, pl, th));
    drawBanner(c, p, s as BoardGameState, th);
    c.drawPicture(framePicture(th.id, w, h));
    const a = s.anim;
    const animating = a !== null && now < a.start + a.dur;
    c.drawPicture(piecesPicture(s, animating && a ? a.cell : -1));
    const over = s.result !== null;
    const won = new Set<number>(); s.result?.combos.forEach(cb => cb.cells.forEach(x => won.add(x)));
    if (over && won.size > 0) for (let i = 0; i < s.board.length; i++) if (s.board[i] !== 0 && !won.has(i)) { const q = c4CellXY(g, i); p.circle(c, q.x, q.y, g.cell * 0.4, th.surface, 0.4); }
    if (animating && a) drawRoundPiece(c, p, c4X(g, a.col), dropY(g, a.row, clamp01((now - a.start) / a.dur)), g.cell * 0.4, kind, a.player, th);
    // The preview and the landing spot for the column being aimed at.
    const col = s.ui.previewCol;
    if (!over && col >= 0 && col < w && (set.mode === 'local' || s.turn === 1) && s.restorePrompt === null) {
      const row = landingRow(s.board, w, h, col);
      p.rect(c, g.frameX + col * g.cell, g.frameY - g.cell * 0.2, g.cell, g.cell * h + g.cell * 0.2, '#FFFFFF', 0.1);
      if (row >= 0) {
        drawRoundPiece(c, p, c4X(g, col), g.frameY - g.cell * 0.55, g.cell * 0.36, kind, s.turn, th, 0.85);
        p.ring(c, c4X(g, col), c4Y(g, row), g.cell * 0.4, 4, th.accent, 0.85);
      }
    }
    if (s.invalidCell >= 0 && s.invalidCell < w && now - s.invalidAt < 0.45) {
      const k = 1 - (now - s.invalidAt) / 0.45;
      const shake = Math.sin((now - s.invalidAt) * 60) * 5 * k;
      p.rect(c, g.frameX + s.invalidCell * g.cell + shake, g.frameY - 6, g.cell, g.cell * h + 12, '#FF4D4D', 0.28 * k);
    }
    if (!over && !animating && s.lastCell >= 0) { const q = c4CellXY(g, s.lastCell); p.ring(c, q.x, q.y, g.cell * 0.2, 4, th.accent, 0.95); }
    const hn = s.hint;
    if (hn && hn.task === null && hn.move >= 0 && hn.revision === s.revision) {
      const row = landingRow(s.board, w, h, hn.move);
      const pulse = 0.55 + 0.45 * Math.sin(now * 6);
      if (row >= 0) { p.ring(c, c4X(g, hn.move), c4Y(g, row), g.cell * 0.44, 6, th.accent, pulse); drawRoundPiece(c, p, c4X(g, hn.move), c4Y(g, row), g.cell * 0.36, kind, s.turn, th, 0.4); }
      p.text(c, '▼', c4X(g, hn.move), g.frameY - g.cell * 0.55, 34, th.accent, 'center', pulse);
    }
    if (over) drawWinLine(c, p, s.result, i => c4CellXY(g, i), Math.max(0, now - s.endAt), th, Math.max(5, g.cell * 0.09), g.cell * 0.44);
    if (s.restorePrompt) drawDim(c, p);
  },
  dispose(): void { painter.dispose(); framePics.clear(); piecePics.clear(); },
};
