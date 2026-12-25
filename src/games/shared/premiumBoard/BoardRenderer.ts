import { Skia, type SkCanvas, type SkPath } from '@shopify/react-native-skia';
import type { Painter } from '../rendering/Painter';
import { Gfx, darken, lighten, mix } from '../rendering/premium/Gfx';
import type { Projection, Pt } from './BoardProjection';
import type { BoardTheme } from './BoardThemes';

const quadPath = (pts: Pt[]): SkPath => {
  const b = Skia.PathBuilder.Make();
  b.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) b.lineTo(pts[i].x, pts[i].y);
  b.close();
  return b.build();
};
const cellQuad = (proj: Projection, c0: number, r0: number, c1 = c0 + 1, r1 = r0 + 1): Pt[] =>
  [proj.point(c0, r0), proj.point(c1, r0), proj.point(c1, r1), proj.point(c0, r1)];

/** Deterministic pseudo-random in [0,1) from integers, so textures never shimmer between frames. */
const rnd = (a: number, b: number, c = 0): number => {
  let h = Math.imul(a + 374761393, 668265263) ^ Math.imul(b + 1274126177, 2246822519) ^ Math.imul(c + 97, 3266489917);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export interface BoardArt {
  /** Draw the static board (shadow, frame, squares, texture, coordinates). */
  drawBase(c: SkCanvas, proj: Projection, theme: BoardTheme, labels: { files: string[]; ranks: string[] } | null): void;
}

export const fillPath = (c: SkCanvas, p: Painter, path: SkPath, color: string, alpha = 1): void => c.drawPath(path, p.fillPaint(color, alpha));
export const strokeLine = (c: SkCanvas, p: Painter, a: Pt, b: Pt, w: number, color: string, alpha = 1): void => p.line(c, a.x, a.y, b.x, b.y, w, color, alpha);

/** Tints one board square (highlights). */
export function tintSquare(c: SkCanvas, p: Painter, proj: Projection, col: number, row: number, color: string, alpha: number): void {
  fillPath(c, p, quadPath(cellQuad(proj, col, row)), color, alpha);
}

/** A filled dot on a square (legal move marker). */
export function dotOnSquare(c: SkCanvas, p: Painter, proj: Projection, col: number, row: number, color: string, alpha: number, radiusCells = 0.17): void {
  const pt = proj.point(col + 0.5, row + 0.5);
  const s = proj.scaleAt(row + 0.5) * proj.cell;
  c.drawOval(Skia.XYWHRect(pt.x - s * radiusCells, pt.y - s * radiusCells * (proj.mode === 'top' ? 1 : 0.7), s * radiusCells * 2, s * radiusCells * 2 * (proj.mode === 'top' ? 1 : 0.7)), p.fillPaint(color, alpha));
}

/** A ring around a square's centre (capture marker). */
export function ringOnSquare(c: SkCanvas, p: Painter, proj: Projection, col: number, row: number, color: string, alpha: number, radiusCells = 0.44, width = 4): void {
  const pt = proj.point(col + 0.5, row + 0.5);
  const s = proj.scaleAt(row + 0.5) * proj.cell;
  const sq = proj.mode === 'top' ? 1 : 0.7;
  c.drawOval(Skia.XYWHRect(pt.x - s * radiusCells, pt.y - s * radiusCells * sq, s * radiusCells * 2, s * radiusCells * 2 * sq), p.strokePaint(color, width * proj.scaleAt(row + 0.5), alpha));
}

export function drawBoardBase(c: SkCanvas, p: Painter, g: Gfx, proj: Projection, theme: BoardTheme, labels: { files: string[]; ranks: string[] } | null, lowQuality = false): void {
  const n = proj.n;
  const [tl, tr, br, bl] = proj.frame;
  const th = proj.thickness;

  // ---- ground shadow ----
  if (!lowQuality) {
    const sh = quadPath([{ x: tl.x + 6, y: tl.y + th + 10 }, { x: tr.x + 6, y: tr.y + th + 10 }, { x: br.x + 8, y: br.y + th + 14 }, { x: bl.x - 2, y: bl.y + th + 14 }]);
    c.drawPath(sh, g.blurPaint('#000000', 10, 0.55));
  }

  // ---- thickness (front face) ----
  const front = quadPath([bl, br, { x: br.x, y: br.y + th }, { x: bl.x, y: bl.y + th }]);
  c.drawPath(front, g.linearPaint(0, bl.y, 0, bl.y + th, [[0, theme.frame[2]], [1, darken(theme.frame[2], 0.5)]]));
  fillPath(c, p, quadPath([bl, { x: bl.x, y: bl.y + th }, { x: bl.x + 3, y: bl.y + th }, { x: bl.x + 3, y: bl.y }]), '#000000', 0.2);

  // ---- frame ----
  const frame = quadPath([tl, tr, br, bl]);
  c.drawPath(frame, g.linearPaint(0, tl.y, 0, bl.y, [[0, theme.frame[0]], [0.5, theme.frame[1]], [1, theme.frame[2]]]));
  if (theme.material === 'wood') {
    for (let i = 0; i < 22; i++) {
      const y = tl.y + (bl.y - tl.y) * (i / 22) + rnd(i, 3) * 3;
      p.line(c, tl.x + 2, y, tr.x - 2, y + (rnd(i, 4) - 0.5) * 3, 0.8 + rnd(i, 5), '#000000', 0.06 + rnd(i, 6) * 0.06);
    }
  }
  // bevel: light top/left, dark bottom/right
  strokeLine(c, p, tl, tr, 1.6, lighten(theme.frame[0], 0.5), 0.8);
  strokeLine(c, p, tl, bl, 1.4, lighten(theme.frame[0], 0.35), 0.6);
  strokeLine(c, p, bl, br, 1.6, darken(theme.frame[2], 0.4), 0.9);
  strokeLine(c, p, tr, br, 1.4, darken(theme.frame[2], 0.3), 0.7);

  // ---- squares ----
  for (let r = 0; r < n; r++) {
    for (let col = 0; col < n; col++) {
      const light = (r + col) % 2 === 0;
      const base = light ? theme.lightSquare : theme.darkSquare;
      const tone = mix(base, rnd(r, col) > 0.5 ? '#FFFFFF' : '#000000', 0.03 + rnd(col, r, 1) * 0.04);
      const q = quadPath(cellQuad(proj, col, r));
      fillPath(c, p, q, tone);
      if (lowQuality) continue;
      const a = proj.point(col, r); const b = proj.point(col + 1, r); const d = proj.point(col, r + 1);
      switch (theme.material) {
        case 'wood': {
          for (let i = 0; i < 3; i++) {
            const v = (i + 0.5 + (rnd(r, col, i) - 0.5) * 0.5) / 3;
            const p0 = proj.point(col + 0.04, r + v); const p1 = proj.point(col + 0.96, r + v + (rnd(col, r, i + 7) - 0.5) * 0.12);
            p.line(c, p0.x, p0.y, p1.x, p1.y, 1, '#000000', light ? 0.07 : 0.16);
          }
          break;
        }
        case 'marble': {
          const x0 = rnd(r, col, 2); const x1 = rnd(r, col, 3);
          const p0 = proj.point(col + x0, r); const p1 = proj.point(col + x1, r + 1);
          const mid = proj.point(col + (x0 + x1) / 2 + (rnd(r, col, 4) - 0.5) * 0.5, r + 0.5);
          const b2 = Skia.PathBuilder.Make(); b2.moveTo(p0.x, p0.y); b2.quadTo(mid.x, mid.y, p1.x, p1.y);
          c.drawPath(b2.build(), p.strokePaint(light ? '#8D8A86' : '#C9B26A', 0.9, light ? 0.35 : 0.3));
          break;
        }
        case 'stone':
          for (let i = 0; i < 7; i++) { const pt = proj.point(col + rnd(r, col, 10 + i), r + rnd(col, r, 20 + i)); p.circle(c, pt.x, pt.y, 0.8 + rnd(i, r, col) * 1.2, '#000000', 0.12); }
          break;
        case 'metal':
          for (let i = 0; i < 4; i++) { const v = (i + 0.5) / 4; const p0 = proj.point(col, r + v); const p1 = proj.point(col + 1, r + v); p.line(c, p0.x, p0.y, p1.x, p1.y, 0.7, '#FFFFFF', light ? 0.22 : 0.1); }
          break;
        case 'neon':
          p.line(c, a.x, a.y, b.x, b.y, 1.4, theme.ink, 0.25); p.line(c, a.x, a.y, d.x, d.y, 1.4, theme.ink, 0.25);
          break;
        case 'glass':
          p.line(c, a.x + 1, a.y + 1, b.x - 1, b.y + 1, 1.2, '#FFFFFF', 0.3);
          break;
        default: break;
      }
    }
  }
  // engraved grid boundary
  const innerTL = proj.point(0, 0); const innerTR = proj.point(n, 0); const innerBR = proj.point(n, n); const innerBL = proj.point(0, n);
  const inner = quadPath([innerTL, innerTR, innerBR, innerBL]);
  c.drawPath(inner, p.strokePaint('#000000', 2.4, 0.55));
  strokeLine(c, p, { x: innerBL.x, y: innerBL.y + 1.5 }, { x: innerBR.x, y: innerBR.y + 1.5 }, 1, lighten(theme.frame[0], 0.6), 0.4);
  if (theme.material === 'neon') c.drawPath(inner, p.strokePaint(theme.ink, 2, 0.8));

  // ---- gloss across the playing surface ----
  if (!lowQuality) {
    const gloss = theme.material === 'glass' ? 0.26 : theme.material === 'marble' || theme.material === 'metal' ? 0.16 : 0.09;
    c.save();
    c.clipPath(inner, 1, true);
    c.drawPath(quadPath([innerTL, { x: innerTL.x + (innerTR.x - innerTL.x) * 0.7, y: innerTL.y }, { x: innerTL.x, y: innerTL.y + (innerBL.y - innerTL.y) * 0.55 }]),
      g.linearPaint(innerTL.x, innerTL.y, innerBR.x, innerBR.y, [[0, '#FFFFFF'], [1, '#FFFFFF00']], gloss));
    c.restore();
  }

  // ---- engraved coordinates ----
  if (labels) {
    const fs = Math.max(8, proj.cell * 0.3);
    for (let i = 0; i < n; i++) {
      const bot = proj.point(i + 0.5, n + (proj.frameWidth / proj.cell) * 0.5);
      const left = proj.point(-(proj.frameWidth / proj.cell) * 0.5, i + 0.5);
      const f = Math.max(8, fs * proj.scaleAt(n));
      const f2 = Math.max(8, fs * proj.scaleAt(i + 0.5));
      p.text(c, labels.files[i] ?? '', bot.x, bot.y + f * 0.35 + 1, f, '#000000', 'center', 0.5);
      p.text(c, labels.files[i] ?? '', bot.x, bot.y + f * 0.35, f, theme.ink, 'center', 0.85);
      p.text(c, labels.ranks[i] ?? '', left.x, left.y + f2 * 0.35 + 1, f2, '#000000', 'center', 0.5);
      p.text(c, labels.ranks[i] ?? '', left.x, left.y + f2 * 0.35, f2, theme.ink, 'center', 0.85);
    }
  }
}
