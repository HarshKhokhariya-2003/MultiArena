import { createPicture, Skia, type SkCanvas, type SkPicture } from '@shopify/react-native-skia';
import { backdrop, BOARD_BOX, clamp01, drawBanner, drawDim, drawStatus, drawWinLine, easeOutCubic } from '../shared/board/BoardDraw';
import { findById } from '../shared/board/BoardTheme';
import { drawRoundPiece, pieceKind } from '../shared/board/PieceArt';
import type { GameRenderer, RenderContext } from '../shared/core/GameTypes';
import { Painter } from '../shared/rendering/Painter';
import type { BoardGameState } from '../shared/turnBased/BoardGameTypes';
import { GOMOKU_THEMES } from './GomokuConfig';
import { localXY, spacing } from './GomokuView';

const painter = new Painter();
const boardPics = new Map<string, SkPicture>();
const stonePics = new Map<string, SkPicture>();
const SIZE = BOARD_BOX.size;

function starPoints(n: number): number[] {
  const m = n <= 9 ? [2, 4, 6] : n <= 15 ? [3, 7, 11] : [3, 9, 15];
  const out: number[] = [];
  for (const r of m) for (const c of m) out.push(r * n + c);
  return out;
}

function boardPicture(themeId: string, n: number): SkPicture {
  const key = `${themeId}|${n}`;
  const hit = boardPics.get(key);
  if (hit) return hit;
  const th = findById(GOMOKU_THEMES, themeId, GOMOKU_THEMES[0]);
  const sp = spacing(n);
  const pic = createPicture(c => {
    painter.rect(c, 0, 0, SIZE, SIZE, th.surface);
    // A little grain so the board does not look flat.
    for (let i = 0; i < 18; i++) painter.rect(c, 0, (i * SIZE) / 18, SIZE, SIZE / 36, th.surfaceAlt, 0.55);
    const lw = Math.max(1.4, 3.2 - n * 0.08);
    for (let i = 0; i < n; i++) {
      const o = (i + 0.5) * sp;
      if (th.glow) { painter.line(c, o, sp / 2, o, SIZE - sp / 2, lw * 4, th.grid, 0.18); painter.line(c, sp / 2, o, SIZE - sp / 2, o, lw * 4, th.grid, 0.18); }
      painter.line(c, o, sp / 2, o, SIZE - sp / 2, lw, th.grid, 1);
      painter.line(c, sp / 2, o, SIZE - sp / 2, o, lw, th.grid, 1);
    }
    for (const cell of starPoints(n)) { const q = localXY(n, cell); painter.circle(c, q.x, q.y, Math.max(3, sp * 0.11), th.grid, 1); }
  }, Skia.XYWHRect(0, 0, SIZE, SIZE));
  boardPics.set(key, pic);
  return pic;
}

function stonesPicture(s: Readonly<BoardGameState>, exclude: number): SkPicture {
  const set = s.settings; const n = set.width;
  const key = `${set.theme}|${set.style}|${n}|${s.revision}|${exclude}`;
  const hit = stonePics.get(key);
  if (hit) return hit;
  if (stonePics.size > 6) stonePics.clear();
  const th = findById(GOMOKU_THEMES, set.theme, GOMOKU_THEMES[0]);
  const kind = pieceKind(set.style); const r = spacing(n) * 0.46;
  const pic = createPicture(c => {
    for (let i = 0; i < s.board.length; i++) {
      const v = s.board[i];
      if (v === 0 || i === exclude) continue;
      const q = localXY(n, i);
      drawRoundPiece(c, painter, q.x, q.y, r, kind, v as 1 | 2, th);
    }
  }, Skia.XYWHRect(0, 0, SIZE, SIZE));
  stonePics.set(key, pic);
  return pic;
}

export const gomokuRenderer: GameRenderer<BoardGameState> = {
  draw(c: SkCanvas, s: Readonly<BoardGameState>, rc: RenderContext): void {
    const set = s.settings; const n = set.width;
    const th = findById(GOMOKU_THEMES, set.theme, GOMOKU_THEMES[0]);
    const kind = pieceKind(set.style);
    const p = painter; const now = rc.time; const ui = s.ui;
    const sp = spacing(n); const r = sp * 0.46;
    c.drawPicture(backdrop(p, th));
    drawStatus(c, p, s as BoardGameState, th, (cv, x, y, rad, pl) => drawRoundPiece(cv, p, x, y, rad, kind, pl, th));
    drawBanner(c, p, s as BoardGameState, th);
    const bx = BOARD_BOX.x; const by = BOARD_BOX.y;
    p.roundRect(c, bx - 12, by - 6, SIZE + 24, SIZE + 28, 24, '#000000', 0.3);
    p.roundRect(c, bx - 14, by - 14, SIZE + 28, SIZE + 28, 24, th.edge);
    c.save();
    c.clipRect({ x: bx, y: by, width: SIZE, height: SIZE }, 1, false);
    c.translate(bx + ui.ox, by + ui.oy);
    c.scale(ui.scale, ui.scale);
    c.drawPicture(boardPicture(th.id, n));
    const a = s.anim;
    const animating = a !== null && now < a.start + a.dur;
    c.drawPicture(stonesPicture(s, animating && a ? a.cell : -1));
    const over = s.result !== null;
    if (animating && a) {
      const k = easeOutCubic(clamp01((now - a.start) / a.dur)); const q = localXY(n, a.cell);
      drawRoundPiece(c, p, q.x, q.y - (1 - k) * sp * 0.5, r * (0.7 + 0.3 * k), kind, a.player, th, 0.4 + 0.6 * k);
    }
    if (!over && !animating && s.lastCell >= 0) { const q = localXY(n, s.lastCell); p.ring(c, q.x, q.y, r * 0.5, Math.max(2, sp * 0.08), th.accent, 1); }
    if (ui.pending >= 0 && !over) {
      const q = localXY(n, ui.pending);
      drawRoundPiece(c, p, q.x, q.y, r, kind, s.turn, th, 0.55);
      p.ring(c, q.x, q.y, r * 1.15, Math.max(2, sp * 0.08), th.accent, 0.5 + 0.4 * Math.sin(now * 8));
    }
    if (s.invalidCell >= 0 && s.invalidCell < n * n && now - s.invalidAt < 0.4) {
      const q = localXY(n, s.invalidCell); p.ring(c, q.x, q.y, r * 1.1, Math.max(3, sp * 0.1), '#FF4D4D', 1 - (now - s.invalidAt) / 0.4);
    }
    const h = s.hint;
    if (h && h.task === null && h.move >= 0 && h.revision === s.revision) {
      const q = localXY(n, h.move);
      drawRoundPiece(c, p, q.x, q.y, r, kind, s.turn, th, 0.45);
      p.ring(c, q.x, q.y, r * 1.2, Math.max(2.5, sp * 0.1), th.accent, 0.5 + 0.45 * Math.sin(now * 6));
    }
    if (over) {
      const won = new Set<number>(); s.result?.combos.forEach(cb => cb.cells.forEach(x => won.add(x)));
      if (won.size > 0) for (let i = 0; i < s.board.length; i++) if (s.board[i] !== 0 && !won.has(i)) { const q = localXY(n, i); p.circle(c, q.x, q.y, r, th.surface, 0.45); }
      drawWinLine(c, p, s.result, i => localXY(n, i), Math.max(0, now - s.endAt), th, Math.max(3, sp * 0.1), r * 1.1);
    }
    c.restore();
    if (ui.scale > 1.02) p.text(c, `${ui.scale.toFixed(1)}×`, bx + SIZE - 36, by + 30, 22, th.text, 'center', 0.8);
    if (s.restorePrompt) drawDim(c, p);
  },
  dispose(): void { painter.dispose(); boardPics.clear(); stonePics.clear(); },
};
