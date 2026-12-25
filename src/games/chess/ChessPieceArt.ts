import { Skia, type SkCanvas, type SkPath } from '@shopify/react-native-skia';
import type { Painter } from '../shared/rendering/Painter';
import { Gfx, darken, lighten, type Stops } from '../shared/rendering/premium/Gfx';
import { BISHOP, KING, KNIGHT, PAWN, QUEEN, ROOK } from './ChessTypes';

/**
 * Original chess piece artwork, drawn with Skia vector paths (no fonts, no Unicode chess glyphs, no bitmaps). Each piece is a lathe-turned
 * silhouette (a profile mirrored around a vertical axis) plus a hand-drawn knight, shaded across its width so it reads as a rounded solid.
 * Coordinates are in "piece units": x in [-0.5,0.5], y = 0 at the base, negative upwards; one unit equals one board cell.
 */
export type PieceFinish = 'satin' | 'gloss' | 'metal' | 'marble' | 'wood' | 'crystal' | 'carved';

export interface PieceSide { base: string; hi: string; lo: string; edge: string; accent: string }
export interface ChessPieceStyle { id: string; name: string; description: string; finish: PieceFinish; light: PieceSide; dark: PieceSide }

export const CHESS_PIECE_STYLES: readonly ChessPieceStyle[] = [
  { id: 'staunton', name: 'Classic Staunton', description: 'Tournament ivory and ebony.', finish: 'satin',
    light: { base: '#F1E6CF', hi: '#FFFBF0', lo: '#B79F78', edge: '#6A5636', accent: '#D8C39A' }, dark: { base: '#3A2E2A', hi: '#6D5C54', lo: '#150F0D', edge: '#0A0605', accent: '#574540' } },
  { id: 'wooden', name: 'Polished Wooden', description: 'Boxwood and rosewood, lacquered.', finish: 'wood',
    light: { base: '#E2B878', hi: '#F8DDA6', lo: '#A8763B', edge: '#5E3C17', accent: '#C99556' }, dark: { base: '#6B3A24', hi: '#9A5E3E', lo: '#341808', edge: '#1D0C03', accent: '#84492C' } },
  { id: 'metallic', name: 'Royal Metallic', description: 'Gold and gunmetal.', finish: 'metal',
    light: { base: '#E8C255', hi: '#FFF1B0', lo: '#9C7418', edge: '#5A410A', accent: '#FFD971' }, dark: { base: '#5C6674', hi: '#C3CCD8', lo: '#252B34', edge: '#10141A', accent: '#8C98A8' } },
  { id: 'marble', name: 'Marble', description: 'Carrara white and nero marquina.', finish: 'marble',
    light: { base: '#EDEAE4', hi: '#FFFFFF', lo: '#B3AEA6', edge: '#6E6A63', accent: '#A9A39A' }, dark: { base: '#2B2B33', hi: '#5C5C69', lo: '#0E0E12', edge: '#050507', accent: '#C9B26A' } },
  { id: 'medieval', name: 'Medieval Kingdom', description: 'Carved stone and bronze.', finish: 'carved',
    light: { base: '#C9BFA6', hi: '#EBE3CE', lo: '#8B8068', edge: '#4A422F', accent: '#9F9478' }, dark: { base: '#6A4A33', hi: '#A07652', lo: '#2F1D10', edge: '#170C04', accent: '#8A6240' } },
  { id: 'crystal', name: 'Crystal', description: 'Clear ice and smoked glass.', finish: 'crystal',
    light: { base: '#CFEFFF', hi: '#FFFFFF', lo: '#7DB4D6', edge: '#386F93', accent: '#FFFFFF' }, dark: { base: '#4A3E7A', hi: '#9B8EE0', lo: '#1B1438', edge: '#0B0720', accent: '#C9B8FF' } },
];

export const findPieceStyle = (id: unknown): ChessPieceStyle => CHESS_PIECE_STYLES.find(s => s.id === id) ?? CHESS_PIECE_STYLES[0];

type Prof = ReadonlyArray<readonly [number, number]>; // right half: [x, y] bottom → top (y positive up, converted on build)

/** Smooth lathe silhouette from a right-half profile. */
function lathe(profile: Prof): SkPath {
  const b = Skia.PathBuilder.Make();
  const pts = profile.map(([x, y]) => ({ x, y: -y }));
  b.moveTo(-pts[0].x, pts[0].y);
  b.lineTo(pts[0].x, pts[0].y);
  const smooth = (list: Array<{ x: number; y: number }>) => {
    for (let i = 1; i < list.length - 1; i++) {
      const m = { x: (list[i].x + list[i + 1].x) / 2, y: (list[i].y + list[i + 1].y) / 2 };
      b.quadTo(list[i].x, list[i].y, m.x, m.y);
    }
    const last = list[list.length - 1];
    b.lineTo(last.x, last.y);
  };
  smooth(pts);
  const left = pts.map(q => ({ x: -q.x, y: q.y })).reverse();
  smooth(left);
  b.close();
  return b.build();
}

const BASE: Prof = [[0.38, 0], [0.38, 0.035], [0.34, 0.06], [0.34, 0.075], [0.26, 0.11]];

interface Shape { body: SkPath; head?: { y: number; r: number }; height: number; bands: number[]; detail?: SkPath; slit?: SkPath }
const shapes = new Map<number, Shape>();

function build(type: number): Shape {
  const stroke = (f: (b: ReturnType<typeof Skia.PathBuilder.Make>) => void): SkPath => { const b = Skia.PathBuilder.Make(); f(b); return b.build(); };
  switch (type) {
    case PAWN:
      return { body: lathe([...BASE, [0.17, 0.2], [0.12, 0.36], [0.2, 0.4], [0.2, 0.44], [0.11, 0.47], [0.1, 0.5]]), head: { y: -0.64, r: 0.18 }, height: 0.82, bands: [0.4] };
    case ROOK: {
      const body = lathe([...BASE, [0.2, 0.2], [0.17, 0.45], [0.26, 0.55], [0.26, 0.62], [0.3, 0.66], [0.3, 0.82], [0.2, 0.82], [0.2, 0.76], [0.1, 0.76], [0.1, 0.82], [0, 0.82]]);
      return { body, height: 0.84, bands: [0.55, 0.64], detail: stroke(b => { b.moveTo(-0.3, -0.66); b.lineTo(0.3, -0.66); }) };
    }
    case BISHOP:
      return { body: lathe([...BASE, [0.2, 0.2], [0.13, 0.4], [0.22, 0.46], [0.22, 0.5], [0.12, 0.53], [0.17, 0.66], [0.15, 0.82], [0.07, 0.93], [0.03, 0.97], [0, 0.97]]), head: { y: -1.01, r: 0.055 }, height: 1.06, bands: [0.48],
        slit: stroke(b => { b.moveTo(0.02, -0.84); b.lineTo(0.12, -0.7); }) };
    case QUEEN: {
      const body = lathe([...BASE, [0.22, 0.2], [0.14, 0.45], [0.24, 0.52], [0.24, 0.56], [0.14, 0.6], [0.2, 0.78], [0.3, 0.98], [0.2, 0.93], [0.14, 1.05], [0.1, 0.95], [0, 1.08]]);
      return { body, head: { y: -1.17, r: 0.07 }, height: 1.24, bands: [0.54] };
    }
    case KING: {
      const body = lathe([...BASE, [0.22, 0.2], [0.14, 0.45], [0.24, 0.52], [0.24, 0.56], [0.14, 0.6], [0.2, 0.8], [0.27, 0.98], [0.2, 1.04], [0.08, 1.04], [0, 1.04]]);
      return { body, height: 1.34, bands: [0.54],
        detail: stroke(b => { b.moveTo(0, -1.04); b.lineTo(0, -1.3); b.moveTo(-0.09, -1.2); b.lineTo(0.09, -1.2); }) };
    }
    default: { // KNIGHT: carved horse head on a turned plinth
      const b = Skia.PathBuilder.Make();
      b.moveTo(-0.36, 0); b.lineTo(0.36, 0); b.lineTo(0.36, -0.04); b.lineTo(0.3, -0.1); b.lineTo(0.26, -0.13);
      b.cubicTo(0.3, -0.3, 0.3, -0.5, 0.22, -0.62);
      b.cubicTo(0.34, -0.74, 0.3, -0.92, 0.12, -1.04);
      b.lineTo(0.08, -1.1); b.lineTo(0.0, -1.06); // ear
      b.cubicTo(-0.1, -1.04, -0.2, -0.96, -0.3, -0.8);
      b.cubicTo(-0.4, -0.7, -0.46, -0.6, -0.42, -0.54); // muzzle
      b.cubicTo(-0.4, -0.5, -0.32, -0.5, -0.26, -0.55);
      b.cubicTo(-0.2, -0.56, -0.14, -0.58, -0.1, -0.56);
      b.cubicTo(-0.22, -0.4, -0.3, -0.25, -0.26, -0.13);
      b.lineTo(-0.3, -0.1); b.lineTo(-0.36, -0.04); b.close();
      return { body: b.build(), height: 1.12, bands: [],
        detail: stroke(s => { s.moveTo(0.14, -1.0); s.cubicTo(0.2, -0.85, 0.2, -0.7, 0.12, -0.55); s.moveTo(0.18, -0.95); s.cubicTo(0.26, -0.8, 0.26, -0.66, 0.2, -0.52); }) };
    }
  }
}
const shape = (t: number): Shape => { let s = shapes.get(t); if (!s) { s = build(t); shapes.set(t, s); } return s; };

const bodyStops = (s: PieceSide, f: PieceFinish): Stops => {
  switch (f) {
    case 'metal': return [[0, s.lo], [0.18, s.base], [0.32, s.hi], [0.42, s.base], [0.7, s.lo], [0.86, darken(s.lo, 0.2)], [1, s.base]];
    case 'gloss': case 'wood': return [[0, s.lo], [0.3, s.base], [0.42, s.hi], [0.6, s.base], [1, s.lo]];
    case 'crystal': return [[0, s.lo], [0.25, s.base], [0.45, s.hi], [0.6, s.base], [1, s.lo]];
    default: return [[0, s.lo], [0.34, s.hi], [0.55, s.base], [1, s.lo]];
  }
};

export interface PieceDrawOptions { alpha?: number; lowQuality?: boolean; squash?: number }

/** Draws one piece standing on (cx, baseY). `size` is one board cell in pixels at the piece's depth. */
export function drawChessPiece(c: SkCanvas, p: Painter, g: Gfx, type: number, white: boolean, style: ChessPieceStyle, cx: number, baseY: number, size: number, opts: PieceDrawOptions = {}): void {
  const s = shape(type);
  const side = white ? style.light : style.dark;
  const alpha = opts.alpha ?? 1;
  const low = opts.lowQuality === true;
  c.save();
  c.translate(cx, baseY);
  c.scale(size, size);
  if (opts.squash && opts.squash !== 1) c.scale(1, opts.squash);
  // soft contact shadow drawn by caller (needs the ground plane); here only the object.
  const stroke = Math.max(0.012, 1.4 / size);
  const fillP = g.linearPaint(-0.42, 0, 0.42, 0, bodyStops(side, style.finish), alpha);
  c.drawPath(s.body, fillP);
  if (s.head) {
    c.save(); c.translate(0, s.head.y);
    c.drawCircle(0, 0, s.head.r, g.radialPaint(-s.head.r * 0.35, -s.head.r * 0.4, s.head.r * 1.7, [[0, side.hi], [0.45, side.base], [1, side.lo]], alpha));
    c.drawCircle(0, 0, s.head.r, p.strokePaint(side.edge, stroke, alpha * 0.9));
    c.restore();
  }
  c.drawPath(s.body, p.strokePaint(side.edge, stroke, alpha * 0.9));
  // turned collar rings
  for (const y of s.bands) {
    const w = type === ROOK ? 0.27 : 0.22;
    c.drawLine(-w, -y, w, -y, p.strokePaint(side.edge, stroke, alpha * 0.55));
    c.drawLine(-w * 0.92, -y - 0.012, w * 0.92, -y - 0.012, p.strokePaint(side.hi, stroke, alpha * 0.35));
  }
  if (s.detail) c.drawPath(s.detail, p.strokePaint(type === KING ? side.edge : side.accent, type === KING ? 0.06 : stroke * 1.4, alpha * (type === KING ? 1 : 0.7)));
  if (s.detail && type === KING) c.drawPath(s.detail, p.strokePaint(side.accent, 0.035, alpha));
  if (s.slit) c.drawPath(s.slit, p.strokePaint(side.edge, 0.028, alpha * 0.85));
  if (type === KNIGHT) {
    c.drawCircle(-0.06, -0.86, 0.022, p.fillPaint(side.edge, alpha));
    c.drawCircle(-0.36, -0.545, 0.012, p.fillPaint(side.edge, alpha * 0.8));
  }
  if (!low) {
    // vertical specular streak (strong on gloss/metal/crystal, faint on satin/carved)
    const k = style.finish === 'metal' || style.finish === 'crystal' ? 0.6 : style.finish === 'gloss' || style.finish === 'wood' || style.finish === 'marble' ? 0.4 : 0.18;
    c.save();
    c.clipPath(s.body, 1, true);
    c.drawRect(Skia.XYWHRect(-0.2, -s.height, 0.07, s.height), p.fillPaint('#FFFFFF', alpha * k));
    if (style.finish === 'marble') {
      for (let i = 0; i < 3; i++) c.drawLine(-0.3 + i * 0.22, -0.1, -0.1 + i * 0.2, -s.height * (0.5 + i * 0.15), p.strokePaint(white ? '#8D8A86' : side.accent, 0.012, alpha * 0.5));
    } else if (style.finish === 'wood') {
      for (let i = 0; i < 4; i++) c.drawLine(-0.3 + i * 0.16, 0, -0.28 + i * 0.16, -s.height, p.strokePaint(darken(side.base, 0.4), 0.008, alpha * 0.25));
    } else if (style.finish === 'carved') {
      c.drawLine(-0.4, -0.26, 0.4, -0.26, p.strokePaint(side.edge, 0.012, alpha * 0.5));
      for (let i = 0; i < 6; i++) c.drawCircle(-0.25 + i * 0.1, -0.12, 0.011, p.fillPaint(side.edge, alpha * 0.5));
    } else if (style.finish === 'crystal') {
      c.drawLine(-0.3, 0, 0.1, -s.height, p.strokePaint('#FFFFFF', 0.012, alpha * 0.5));
      c.drawLine(0.25, 0, -0.05, -s.height * 0.8, p.strokePaint('#FFFFFF', 0.01, alpha * 0.35));
    } else if (style.finish === 'metal') {
      c.drawRect(Skia.XYWHRect(0.12, -s.height, 0.05, s.height), p.fillPaint(lighten(side.hi, 0.2), alpha * 0.25));
    }
    c.restore();
  }
  c.restore();
}
