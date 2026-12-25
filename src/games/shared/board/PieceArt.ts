import { Skia, type SkCanvas } from '@shopify/react-native-skia';
import type { Painter } from '../rendering/Painter';
import { Gfx } from '../rendering/premium/Gfx';
import type { BoardTheme } from './BoardTheme';

const gfx = new Gfx();

export type PieceKind = 'solid' | 'metal' | 'neon' | 'wood' | 'crystal' | 'medal' | 'marble';

const KIND_OF: Record<string, PieceKind> = {
  classicSolid: 'solid', metallicCoin: 'metal', neonRing: 'neon', woodenToken: 'wood', crystalDisc: 'crystal', championshipMedal: 'medal',
  traditional: 'solid', marble: 'marble', metallic: 'metal', wooden: 'wood', crystal: 'crystal', neon: 'neon',
  classic: 'solid', starMoon: 'solid',
};
export const pieceKind = (styleId: string): PieceKind => KIND_OF[styleId] ?? 'solid';

export const lighten = (hex: string, amt: number): string => mix(hex, '#FFFFFF', amt);
export const darken = (hex: string, amt: number): string => mix(hex, '#000000', amt);
export function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16); const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
  const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
  const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1)}`;
}

const pieceColors = (th: BoardTheme, player: 1 | 2): { main: string; dark: string } => (player === 1 ? { main: th.p1, dark: th.p1Dark } : { main: th.p2, dark: th.p2Dark });

/**
 * A round playing piece (Connect Four disc / Five in a Row stone). Every style carries a mark that does not rely on colour:
 * player one has an inset ring, player two a centre diamond.
 */
export function drawRoundPiece(c: SkCanvas, p: Painter, x: number, y: number, r: number, kind: PieceKind, player: 1 | 2, th: BoardTheme, alpha = 1, mark = true): void {
  const { main, dark } = pieceColors(th, player);
  const hi = lighten(main, 0.5);
  const markColor = player === 1 ? lighten(main, 0.55) : darken(main, 0.45);
  switch (kind) {
    case 'solid':
      p.circle(c, x + r * 0.05, y + r * 0.1, r, '#000000', 0.25 * alpha);
      p.circle(c, x, y, r, dark, alpha);
      gfx.sphere(c, x - r * 0.02, y - r * 0.03, r * 0.9, main, alpha);
      p.ring(c, x, y, r * 0.66, r * 0.05, darken(main, 0.35), 0.35 * alpha);
      p.circle(c, x - r * 0.3, y - r * 0.34, r * 0.2, '#FFFFFF', 0.45 * alpha);
      break;
    case 'marble':
      p.circle(c, x + r * 0.05, y + r * 0.1, r, '#000000', 0.28 * alpha);
      p.circle(c, x, y, r, dark, alpha);
      gfx.sphere(c, x - r * 0.02, y - r * 0.02, r * 0.94, main, alpha);
      p.line(c, x - r * 0.5, y + r * 0.1, x + r * 0.1, y - r * 0.55, r * 0.07, hi, 0.5 * alpha);
      p.line(c, x - r * 0.1, y + r * 0.55, x + r * 0.5, y - r * 0.1, r * 0.05, hi, 0.35 * alpha);
      p.circle(c, x - r * 0.32, y - r * 0.34, r * 0.24, '#FFFFFF', 0.45 * alpha);
      break;
    case 'metal':
      p.circle(c, x + r * 0.05, y + r * 0.1, r, '#000000', 0.3 * alpha);
      p.circle(c, x, y, r, lighten(dark, 0.25), alpha);
      gfx.metalDisc(c, x, y, r * 0.97, lighten(main, 0.25));
      p.ring(c, x, y, r * 0.93, r * 0.07, hi, 0.7 * alpha);
      gfx.sphere(c, x, y, r * 0.76, main, 0.85 * alpha);
      p.circle(c, x, y, r * 0.55, dark, 0.28 * alpha);
      p.line(c, x - r * 0.55, y - r * 0.2, x + r * 0.2, y - r * 0.6, r * 0.1, '#FFFFFF', 0.4 * alpha);
      break;
    case 'neon':
      if (th.glow) { p.ring(c, x, y, r * 0.78, r * 0.55, main, 0.12 * alpha); p.ring(c, x, y, r * 0.78, r * 0.32, main, 0.2 * alpha); }
      p.circle(c, x, y, r * 0.98, '#05030F', 0.85 * alpha);
      p.ring(c, x, y, r * 0.7, r * 0.22, main, alpha);
      p.ring(c, x, y, r * 0.7, r * 0.08, '#FFFFFF', 0.85 * alpha);
      break;
    case 'wood':
      p.circle(c, x + r * 0.05, y + r * 0.1, r, '#000000', 0.28 * alpha);
      p.circle(c, x, y, r, dark, alpha);
      gfx.sphere(c, x, y, r * 0.92, main, alpha);
      for (let i = -2; i <= 2; i++) p.line(c, x - r * 0.62, y + i * r * 0.26, x + r * 0.62, y + i * r * 0.26 + r * 0.06, r * 0.05, dark, 0.32 * alpha);
      p.circle(c, x - r * 0.32, y - r * 0.34, r * 0.2, hi, 0.35 * alpha);
      break;
    case 'crystal':
      p.circle(c, x + r * 0.05, y + r * 0.1, r, '#000000', 0.22 * alpha);
      p.circle(c, x, y, r, dark, 0.95 * alpha);
      p.circle(c, x, y, r * 0.86, main, 0.8 * alpha);
      p.line(c, x - r * 0.8, y, x, y - r * 0.8, r * 0.06, hi, 0.55 * alpha);
      p.line(c, x, y - r * 0.8, x + r * 0.8, y, r * 0.06, hi, 0.35 * alpha);
      p.line(c, x - r * 0.4, y + r * 0.1, x + r * 0.4, y + r * 0.1, r * 0.05, hi, 0.4 * alpha);
      p.circle(c, x - r * 0.3, y - r * 0.36, r * 0.2, '#FFFFFF', 0.7 * alpha);
      break;
    case 'medal': {
      p.circle(c, x + r * 0.05, y + r * 0.1, r, '#000000', 0.3 * alpha);
      p.circle(c, x, y, r, lighten(dark, 0.2), alpha);
      p.ring(c, x, y, r * 0.9, r * 0.12, '#FFE9A8', 0.9 * alpha);
      gfx.sphere(c, x, y, r * 0.78, main, alpha);
      drawStar(c, p, x, y, r * 0.5, 5, 0.45, '#FFE9A8', 0.85 * alpha);
      break;
    }
  }
  if (mark && kind !== 'medal') {
    if (player === 1) p.ring(c, x, y, r * 0.46, Math.max(1.5, r * 0.09), markColor, 0.7 * alpha);
    else drawDiamond(c, p, x, y, r * 0.3, markColor, 0.75 * alpha);
  } else if (mark && player === 2) drawDiamond(c, p, x, y, r * 0.16, '#FFE9A8', 0.9 * alpha);
}

export function drawDiamond(c: SkCanvas, p: Painter, x: number, y: number, r: number, color: string, alpha = 1): void {
  const b = Skia.PathBuilder.Make();
  b.moveTo(x, y - r); b.lineTo(x + r, y); b.lineTo(x, y + r); b.lineTo(x - r, y); b.close();
  c.drawPath(b.detach(), p.fillPaint(color, alpha));
}

export function drawStar(c: SkCanvas, p: Painter, x: number, y: number, r: number, points: number, inner: number, color: string, alpha = 1): void {
  const b = Skia.PathBuilder.Make();
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 === 0 ? r : r * inner;
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    if (i === 0) b.moveTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); else b.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  b.close();
  c.drawPath(b.detach(), p.fillPaint(color, alpha));
}

function drawCrescent(c: SkCanvas, p: Painter, x: number, y: number, r: number, color: string, cut: string, alpha: number): void {
  p.circle(c, x, y, r, color, alpha);
  p.circle(c, x + r * 0.42, y - r * 0.18, r * 0.82, cut, 1);
}

/** A Tic Tac Toe mark. `t` (0..1) is how much of it has been drawn, so it can be drawn in as it is placed. Player one is an X (or a star), player two an O (or a crescent). */
export function drawTttMark(c: SkCanvas, p: Painter, x: number, y: number, r: number, style: string, player: 1 | 2, th: BoardTheme, t = 1, cutColor = th.surface): void {
  const { main, dark } = pieceColors(th, player);
  const k = Math.max(0, Math.min(1, t));
  if (k <= 0) return;
  if (th.id === 'arcadeFlat') { drawFlatTttMark(c, p, x, y, r, player, th, k); return; }
  const w = Math.max(4, r * 0.3);
  const strokeColor = style === 'metallic' ? (player === 1 ? '#C9D1DB' : '#D9894A') : style === 'wooden' ? (player === 1 ? '#5A3A1E' : '#9C5B2E') : main;
  if (style === 'starMoon') {
    if (player === 1) { drawStar(c, p, x, y, r * 1.02 * (0.5 + 0.5 * k), 5, 0.45, dark, 0.6 * k); drawStar(c, p, x, y, r * 0.92 * (0.5 + 0.5 * k), 5, 0.45, main, k); }
    else { drawCrescent(c, p, x, y, r * 0.95 * (0.6 + 0.4 * k), main, cutColor, k); }
    return;
  }
  const glow = style === 'neon' || th.glow;
  if (player === 1) {
    const a = r * 0.82;
    const e = k; // draw the first stroke over the first half, the second over the rest
    const s1 = Math.min(1, e * 2); const s2 = Math.max(0, e * 2 - 1);
    if (glow) { p.line(c, x - a, y - a, x - a + 2 * a * s1, y - a + 2 * a * s1, w * 2.4, strokeColor, 0.16); if (s2 > 0) p.line(c, x + a, y - a, x + a - 2 * a * s2, y - a + 2 * a * s2, w * 2.4, strokeColor, 0.16); }
    p.line(c, x - a, y - a + (style === 'classic' ? 0 : 0), x - a + 2 * a * s1, y - a + 2 * a * s1, w + (style === 'metallic' ? 2 : 0), dark, 0.5);
    p.line(c, x - a, y - a, x - a + 2 * a * s1, y - a + 2 * a * s1, w * 0.82, strokeColor, 1);
    if (s2 > 0) { p.line(c, x + a, y - a, x + a - 2 * a * s2, y - a + 2 * a * s2, w, dark, 0.5); p.line(c, x + a, y - a, x + a - 2 * a * s2, y - a + 2 * a * s2, w * 0.82, strokeColor, 1); }
    if (style === 'crystal') p.line(c, x - a * 0.4, y - a * 0.5, x - a * 0.1, y - a * 0.8, w * 0.25, '#FFFFFF', 0.7 * k);
    if (style === 'metallic' || style === 'wooden') p.line(c, x - a * 0.7, y - a * 0.75, x - a * 0.3, y - a * 0.35, w * 0.18, '#FFFFFF', 0.35 * k);
  } else {
    const rr = r * 0.78;
    const arc = 360 * k;
    const oval = { x: x - rr, y: y - rr, width: rr * 2, height: rr * 2 };
    const wide = Math.max(w, 4);
    if (glow) { const g = p.strokePaint(strokeColor, wide * 2.4, 0.16); c.drawArc(oval, -90, arc, false, g); }
    c.drawArc(oval, -90, arc, false, p.strokePaint(dark, wide, 0.5));
    c.drawArc(oval, -90, arc, false, p.strokePaint(strokeColor, wide * 0.82, 1));
    if (style === 'crystal') c.drawArc(oval, -150, Math.min(60, arc), false, p.strokePaint('#FFFFFF', wide * 0.22, 0.7));
    if (style === 'metallic' || style === 'wooden') c.drawArc(oval, -150, Math.min(50, arc), false, p.strokePaint('#FFFFFF', wide * 0.18, 0.35));
  }
}

/** Reference-style mark: thick ink outline under a solid colour stroke, with a hard offset shadow. */
function drawFlatTttMark(c: SkCanvas, p: Painter, x: number, y: number, r: number, player: 1 | 2, th: BoardTheme, k: number): void {
  const ink = '#0B0B0F';
  const col = player === 1 ? th.p1 : th.p2;
  const w = Math.max(6, r * 0.36);
  if (player === 1) {
    const a = r * 0.8;
    const s1 = Math.min(1, k * 2); const s2 = Math.max(0, k * 2 - 1);
    const segs: Array<[number, number, number, number]> = [[x - a, y - a, x - a + 2 * a * s1, y - a + 2 * a * s1]];
    if (s2 > 0) segs.push([x + a, y - a, x + a - 2 * a * s2, y - a + 2 * a * s2]);
    for (const [x1, y1, x2, y2] of segs) p.line(c, x1 + 4, y1 + 5, x2 + 4, y2 + 5, w + 8, '#000000', 0.22);
    for (const [x1, y1, x2, y2] of segs) p.line(c, x1, y1, x2, y2, w + 8, ink);
    for (const [x1, y1, x2, y2] of segs) p.line(c, x1, y1, x2, y2, w, col);
  } else {
    const rr = r * 0.72;
    const oval = { x: x - rr, y: y - rr, width: rr * 2, height: rr * 2 };
    const arc = 360 * k;
    c.drawArc({ x: oval.x + 4, y: oval.y + 5, width: oval.width, height: oval.height }, -90, arc, false, p.strokePaint('#000000', w + 8, 0.22));
    c.drawArc(oval, -90, arc, false, p.strokePaint(ink, w + 8));
    c.drawArc(oval, -90, arc, false, p.strokePaint(col, w));
    if (k >= 1) c.drawArc(oval, -90, 360, false, p.strokePaint(ink, w * 0.22));
  }
}
