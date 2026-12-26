import { Skia, StrokeCap, StrokeJoin, PaintStyle, type SkCanvas, type SkPaint, type SkPath } from '@shopify/react-native-skia';
import type { Painter } from '../../shared/rendering/Painter';
import { darken, lighten, type Gfx } from '../../shared/rendering/premium/Gfx';
import type { CardFace } from '../CardArtTypes';

/** Dark sticker outline shared by every face (matches the app's flat outlined art style). */
export const OUT = '#2B1B3A';
/** Default outline width in face units (a face is drawn in a -50..50 square). */
export const LW = 3.4;

export interface ShapeOpts {
  /** Outline width (0 = none). */
  w?: number;
  /** Outline colour override. */
  out?: string;
  /** Skip the soft top-to-bottom lighting gradient. */
  flat?: boolean;
  alpha?: number;
}

const pathCache = new Map<string, SkPath | null>();
/** SVG path strings are parsed once and memoised, so redrawing a face allocates no geometry. */
export function svgPath(d: string): SkPath | null {
  let v = pathCache.get(d);
  if (v === undefined) { v = Skia.Path.MakeFromSVGString(d); pathCache.set(d, v); }
  return v;
}

const strokeCache = new Map<string, SkPaint>();
function roundStroke(color: string, width: number, alpha: number, cap: StrokeCap): SkPaint {
  const key = `${color}|${width}|${alpha}|${cap}`;
  let s = strokeCache.get(key);
  if (!s) {
    s = Skia.Paint();
    s.setAntiAlias(true);
    s.setStyle(PaintStyle.Stroke);
    s.setStrokeWidth(width);
    s.setStrokeJoin(StrokeJoin.Round);
    s.setStrokeCap(cap);
    s.setColor(Skia.Color(color));
    if (alpha < 1) s.setAlphaf(alpha);
    strokeCache.set(key, s);
  }
  return s;
}

/** Drawing toolkit for face illustrations. One shared instance; faces call it synchronously so it is never re-entered. */
export class Ink {
  c!: SkCanvas;
  p!: Painter;
  g!: Gfx;

  private fillFor(color: string, o?: ShapeOpts): SkPaint {
    const a = o?.alpha ?? 1;
    if (o?.flat) return this.p.fillPaint(color, a);
    return this.g.linearPaint(0, -50, 0, 50, [[0, lighten(color, 0.24)], [0.5, color], [1, darken(color, 0.2)]], a);
  }
  private outline(o?: ShapeOpts): number { return o?.w ?? LW; }

  path(d: string, fill: string, o?: ShapeOpts): void {
    const sp = svgPath(d);
    if (!sp) return;
    this.c.drawPath(sp, this.fillFor(fill, o));
    const w = this.outline(o);
    if (w > 0) this.c.drawPath(sp, roundStroke(o?.out ?? OUT, w, o?.alpha ?? 1, StrokeCap.Round));
  }
  /** Open stroked curve (whiskers, smiles, stems). */
  open(d: string, color: string, w = LW, cap: StrokeCap = StrokeCap.Round): void {
    const sp = svgPath(d);
    if (sp) this.c.drawPath(sp, roundStroke(color, w, 1, cap));
  }
  circle(x: number, y: number, r: number, fill: string, o?: ShapeOpts): void {
    this.c.drawCircle(x, y, r, this.fillFor(fill, o));
    const w = this.outline(o);
    if (w > 0) this.c.drawCircle(x, y, r, roundStroke(o?.out ?? OUT, w, o?.alpha ?? 1, StrokeCap.Round));
  }
  oval(x: number, y: number, rx: number, ry: number, fill: string, o?: ShapeOpts): void {
    const r = Skia.XYWHRect(x - rx, y - ry, rx * 2, ry * 2);
    this.c.drawOval(r, this.fillFor(fill, o));
    const w = this.outline(o);
    if (w > 0) this.c.drawOval(r, roundStroke(o?.out ?? OUT, w, o?.alpha ?? 1, StrokeCap.Round));
  }
  /** Outline only (re-inks a silhouette after overlapping details were drawn inside it). */
  strokeOval(x: number, y: number, rx: number, ry: number, w = LW): void {
    this.c.drawOval(Skia.XYWHRect(x - rx, y - ry, rx * 2, ry * 2), roundStroke(OUT, w, 1, StrokeCap.Round));
  }
  /** Rounded rectangle from its top-left corner. */
  rect(x: number, y: number, w: number, h: number, r: number, fill: string, o?: ShapeOpts): void {
    const rr = Skia.RRectXY(Skia.XYWHRect(x, y, w, h), r, r);
    this.c.drawRRect(rr, this.fillFor(fill, o));
    const lw = this.outline(o);
    if (lw > 0) this.c.drawRRect(rr, roundStroke(o?.out ?? OUT, lw, o?.alpha ?? 1, StrokeCap.Round));
  }
  /** Closed polygon from a flat [x0, y0, x1, y1, ...] list. */
  poly(pts: readonly number[], fill: string, o?: ShapeOpts): void {
    let d = '';
    for (let i = 0; i < pts.length; i += 2) d += `${i === 0 ? 'M' : 'L'}${pts[i]} ${pts[i + 1]}`;
    this.path(`${d}Z`, fill, o);
  }
  star(x: number, y: number, r: number, inner: number, n: number, fill: string, o?: ShapeOpts, rot = -Math.PI / 2): void {
    const pts: number[] = [];
    for (let i = 0; i < n * 2; i++) {
      const rad = i % 2 === 0 ? r : r * inner;
      const a = rot + (i * Math.PI) / n;
      pts.push(+(x + Math.cos(a) * rad).toFixed(2), +(y + Math.sin(a) * rad).toFixed(2));
    }
    this.poly(pts, fill, o);
  }
  line(x1: number, y1: number, x2: number, y2: number, color: string, w = LW): void {
    this.c.drawLine(x1, y1, x2, y2, roundStroke(color, w, 1, StrokeCap.Round));
  }
  ring(x: number, y: number, r: number, w: number, color: string, alpha = 1): void {
    this.c.drawCircle(x, y, r, roundStroke(color, w, alpha, StrokeCap.Round));
  }
  /** Small cartoon eye with a highlight. */
  eye(x: number, y: number, r = 3.4): void {
    this.c.drawCircle(x, y, r, this.p.fillPaint(OUT));
    this.c.drawCircle(x - r * 0.3, y - r * 0.35, r * 0.38, this.p.fillPaint('#FFFFFF'));
  }
  /** Soft white highlight blob (no outline). */
  shine(x: number, y: number, rx: number, ry: number, alpha = 0.55): void {
    this.c.drawOval(Skia.XYWHRect(x - rx, y - ry, rx * 2, ry * 2), this.p.fillPaint('#FFFFFF', alpha));
  }
  /** Flat dark spot (pupils, nostrils, pips). */
  dot(x: number, y: number, r: number, color = OUT, alpha = 1): void {
    this.c.drawCircle(x, y, r, this.p.fillPaint(color, alpha));
  }
  /** Runs `fn` with the canvas rotated by `deg` around (cx, cy). */
  rot(deg: number, cx: number, cy: number, fn: () => void): void {
    this.c.save();
    this.c.rotate(deg, cx, cy);
    fn();
    this.c.restore();
  }
}

export const ink = new Ink();

/** Builds a card face. `fn` paints in a -50..50 square; a soft ground shadow is added under it. */
export function face(id: string, name: string, fn: (d: Ink) => void): CardFace {
  return {
    id,
    name,
    draw: (c, p, g, cx, cy, size) => {
      ink.c = c; ink.p = p; ink.g = g;
      c.save();
      c.translate(cx, cy);
      const s = size / 100;
      c.scale(s, s);
      g.shadow(c, 0, 45, 30, 4.5, 3, 0.26);
      fn(ink);
      c.restore();
    },
  };
}
