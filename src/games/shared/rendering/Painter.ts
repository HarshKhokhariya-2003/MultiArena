import { PaintStyle, Skia, matchFont, type SkCanvas, type SkFont, type SkPaint } from '@shopify/react-native-skia';
import { Platform } from 'react-native';

/** Alpha snapped to 1/32 steps so fading effects reuse a bounded set of cached paints instead of growing the cache every frame. */
export const quantizeAlpha = (a: number): number => (a >= 1 ? 1 : a <= 0 ? 0 : Math.round(a * 32) / 32);

/**
 * Cached Skia drawing helpers. Paints and fonts are created once per colour/size and reused every frame, so the
 * render path allocates only what Skia itself needs for geometry.
 */
export class Painter {
  private fills = new Map<string, SkPaint>();
  private strokes = new Map<string, SkPaint>();
  private fonts = new Map<number, SkFont>();

  fillPaint(color: string, rawAlpha = 1): SkPaint {
    const alpha = quantizeAlpha(rawAlpha);
    const key = `${color}|${alpha}`;
    let p = this.fills.get(key);
    if (!p) {
      p = Skia.Paint();
      p.setAntiAlias(true);
      p.setColor(Skia.Color(color));
      if (alpha < 1) p.setAlphaf(alpha);
      this.fills.set(key, p);
    }
    return p;
  }

  strokePaint(color: string, width: number, rawAlpha = 1): SkPaint {
    const alpha = quantizeAlpha(rawAlpha);
    const key = `${color}|${width}|${alpha}`;
    let p = this.strokes.get(key);
    if (!p) {
      p = Skia.Paint();
      p.setAntiAlias(true);
      p.setStyle(PaintStyle.Stroke);
      p.setStrokeWidth(width);
      p.setColor(Skia.Color(color));
      if (alpha < 1) p.setAlphaf(alpha);
      this.strokes.set(key, p);
    }
    return p;
  }

  font(size: number): SkFont {
    const s = Math.round(size);
    let f = this.fonts.get(s);
    if (!f) {
      f = matchFont({ fontFamily: Platform.select({ ios: 'Helvetica', default: 'sans-serif' }), fontWeight: 'bold', fontSize: s });
      this.fonts.set(s, f);
    }
    return f;
  }

  circle(c: SkCanvas, x: number, y: number, r: number, color: string, alpha = 1): void {
    c.drawCircle(x, y, r, this.fillPaint(color, alpha));
  }
  ring(c: SkCanvas, x: number, y: number, r: number, width: number, color: string, alpha = 1): void {
    c.drawCircle(x, y, r, this.strokePaint(color, width, alpha));
  }
  rect(c: SkCanvas, x: number, y: number, w: number, h: number, color: string, alpha = 1): void {
    c.drawRect(Skia.XYWHRect(x, y, w, h), this.fillPaint(color, alpha));
  }
  rectOutline(c: SkCanvas, x: number, y: number, w: number, h: number, width: number, color: string, alpha = 1): void {
    c.drawRect(Skia.XYWHRect(x, y, w, h), this.strokePaint(color, width, alpha));
  }
  roundRect(c: SkCanvas, x: number, y: number, w: number, h: number, r: number, color: string, alpha = 1): void {
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, y, w, h), r, r), this.fillPaint(color, alpha));
  }
  roundRectOutline(c: SkCanvas, x: number, y: number, w: number, h: number, r: number, width: number, color: string, alpha = 1): void {
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, y, w, h), r, r), this.strokePaint(color, width, alpha));
  }
  line(c: SkCanvas, x1: number, y1: number, x2: number, y2: number, width: number, color: string, alpha = 1): void {
    c.drawLine(x1, y1, x2, y2, this.strokePaint(color, width, alpha));
  }
  text(c: SkCanvas, str: string, x: number, y: number, size: number, color: string, align: 'left' | 'center' = 'left', alpha = 1): void {
    const f = this.font(Math.max(1, Math.round(size)));
    const ox = align === 'center' ? -f.measureText(str).width / 2 : 0;
    c.drawText(str, x + ox, y, this.fillPaint(color, alpha), f);
  }

  dispose(): void {
    this.fills.clear();
    this.strokes.clear();
    this.fonts.clear();
  }
}
