import { createPicture, Skia, type SkCanvas, type SkPicture } from '@shopify/react-native-skia';
import { backdrop, BOARD_BOX, BOARD_H, BOARD_W, clamp01, drawBanner, drawDim, drawStatus, drawWinLine, easeOutCubic } from '../shared/board/BoardDraw';
import { findById } from '../shared/board/BoardTheme';
import { drawTttMark } from '../shared/board/PieceArt';
import type { GameRenderer, RenderContext } from '../shared/core/GameTypes';
import { Painter } from '../shared/rendering/Painter';
import type { BoardGameState } from '../shared/turnBased/BoardGameTypes';
import { TTT_THEMES } from './TicTacToeConfig';

const painter = new Painter();
const cache = new Map<string, SkPicture>();

export const tttCell = (n: number): number => BOARD_BOX.size / n;
export const tttCenter = (n: number, cell: number): { x: number; y: number } => {
  const s = tttCell(n);
  return { x: BOARD_BOX.x + (cell % n) * s + s / 2, y: BOARD_BOX.y + Math.floor(cell / n) * s + s / 2 };
};
/** Square under a point (logical coordinates), or -1. */
export function tttCellAt(n: number, x: number, y: number): number {
  const s = tttCell(n);
  const c = Math.floor((x - BOARD_BOX.x) / s); const r = Math.floor((y - BOARD_BOX.y) / s);
  return c < 0 || c >= n || r < 0 || r >= n ? -1 : r * n + c;
}

function boardPicture(themeId: string, n: number): SkPicture {
  const key = `${themeId}|${n}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const th = findById(TTT_THEMES, themeId, TTT_THEMES[0]);
  const { x, y, size } = BOARD_BOX;
  const pic = createPicture(c => {
    if (th.id === 'arcadeFlat') {
      const inset = size * 0.04;
      for (let i = 1; i < n; i++) {
        const o = (size / n) * i;
        painter.line(c, x + o + 5, y + inset + 7, x + o + 5, y + size - inset + 7, 13, '#000000', 0.2);
        painter.line(c, x + inset + 5, y + o + 7, x + size - inset + 5, y + o + 7, 13, '#000000', 0.2);
        painter.line(c, x + o, y + inset, x + o, y + size - inset, 13, th.grid, 1);
        painter.line(c, x + inset, y + o, x + size - inset, y + o, 13, th.grid, 1);
      }
      return;
    }
    painter.roundRect(c, x - 14, y - 10, size + 28, size + 30, 30, '#000000', 0.28);
    painter.roundRect(c, x - 14, y - 14, size + 28, size + 28, 30, th.edge);
    painter.roundRect(c, x - 6, y - 6, size + 12, size + 12, 24, th.surface);
    for (let i = 1; i < n; i++) {
      const o = (size / n) * i;
      if (th.glow) { painter.line(c, x + o, y + 16, x + o, y + size - 16, 14, th.grid, 0.18); painter.line(c, x + 16, y + o, x + size - 16, y + o, 14, th.grid, 0.18); }
      painter.line(c, x + o, y + 16, x + o, y + size - 16, 6, th.grid, 1);
      painter.line(c, x + 16, y + o, x + size - 16, y + o, 6, th.grid, 1);
    }
  }, Skia.XYWHRect(0, 0, BOARD_W, BOARD_H));
  cache.set(key, pic);
  return pic;
}

export const tttRenderer: GameRenderer<BoardGameState> = {
  draw(c: SkCanvas, s: Readonly<BoardGameState>, rc: RenderContext): void {
    const set = s.settings; const n = set.width;
    const th = findById(TTT_THEMES, set.theme, TTT_THEMES[0]);
    const p = painter;
    const now = rc.time;
    c.drawPicture(backdrop(p, th));
    drawStatus(c, p, s as BoardGameState, th, (cv, x, y, r, pl) => drawTttMark(cv, p, x, y, r, set.style, pl, th, 1, th.bgBottom));
    drawBanner(c, p, s as BoardGameState, th);
    c.drawPicture(boardPicture(th.id, n));
    const cell = tttCell(n); const r = cell * 0.3;
    const won = new Set<number>(); s.result?.combos.forEach(cb => cb.cells.forEach(x => won.add(x)));
    const over = s.result !== null;
    for (let i = 0; i < s.board.length; i++) {
      const v = s.board[i];
      if (v === 0) continue;
      const { x, y } = tttCenter(n, i);
      const a = s.anim && s.anim.cell === i ? clamp01((now - s.anim.start) / s.anim.dur) : 1;
      const dim = over && won.size > 0 && !won.has(i);
      const sc = a < 1 ? 0.8 + 0.2 * easeOutCubic(a) : 1;
      drawTttMark(c, p, x, y, r * sc, set.style, v as 1 | 2, th, a < 1 ? easeOutCubic(a) : 1, th.surface);
      if (dim) p.roundRect(c, x - cell / 2 + 8, y - cell / 2 + 8, cell - 16, cell - 16, 14, th.surface, 0.55);
    }
    if (!over && s.lastCell >= 0) { const { x, y } = tttCenter(n, s.lastCell); p.circle(c, x + cell * 0.36, y + cell * 0.36, Math.max(4, cell * 0.04), th.accent, 0.95); }
    if (s.invalidCell >= 0 && now - s.invalidAt < 0.4 && s.invalidCell < n * n) {
      const { x, y } = tttCenter(n, s.invalidCell);
      p.roundRect(c, x - cell / 2 + 6, y - cell / 2 + 6, cell - 12, cell - 12, 14, '#FF4D4D', 0.4 * (1 - (now - s.invalidAt) / 0.4));
    }
    const h = s.hint;
    if (h && h.task === null && h.move >= 0 && h.revision === s.revision) {
      const { x, y } = tttCenter(n, h.move);
      const pulse = 0.6 + 0.4 * Math.sin(now * 6);
      p.roundRectOutline(c, x - cell / 2 + 10, y - cell / 2 + 10, cell - 20, cell - 20, 16, 5, th.accent, pulse);
      drawTttMark(c, p, x, y, r, set.style, s.turn, th, 1, th.surface);
      p.roundRect(c, x - cell / 2 + 10, y - cell / 2 + 10, cell - 20, cell - 20, 16, th.surface, 0.45);
    }
    if (over) drawWinLine(c, p, s.result, i => tttCenter(n, i), Math.max(0, now - s.endAt), th, Math.max(6, cell * 0.07), cell * 0.36);
    if (s.restorePrompt) drawDim(c, p);
  },
  dispose(): void { painter.dispose(); cache.clear(); },
};
