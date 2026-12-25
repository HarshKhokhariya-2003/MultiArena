import { BlurStyle, Skia, TileMode, createPicture, type SkCanvas, type SkPaint, type SkPicture } from '@shopify/react-native-skia';
import { quantizeAlpha } from '../Painter';

/** Colour stops: `[offset 0..1, css colour]`. */
export type Stops = ReadonlyArray<readonly [number, string]>;

const colorCache = new Map<string, Float32Array>();
const col = (c: string): Float32Array => {
  let v = colorCache.get(c);
  if (!v) { v = Skia.Color(c); colorCache.set(c, v); }
  return v;
};

/** Mixes two `#RRGGBB` colours (t = 0 → a, 1 → b). Used to derive light and dark tones from one base colour. */
export function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1, 7), 16);
  const pb = parseInt(b.slice(1, 7), 16);
  const ch = (s: number) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
}
export const lighten = (c: string, t: number): string => mix(c, '#FFFFFF', t);
export const darken = (c: string, t: number): string => mix(c, '#000000', t);

/**
 * Cached gradient / blur paints for the premium look. Everything is created once per unique description and reused,
 * so the per-frame path only issues draw calls. Gradients are authored in *local* space: translate the canvas to the
 * object, then draw at the origin, so one cached paint serves every position.
 */
export class Gfx {
  private linear = new Map<string, SkPaint>();
  private radial = new Map<string, SkPaint>();
  private blurs = new Map<string, SkPaint>();
  private pictures = new Map<string, SkPicture>();

  linearPaint(x0: number, y0: number, x1: number, y1: number, stops: Stops, alpha = 1): SkPaint {
    const a = quantizeAlpha(alpha);
    const key = `${x0},${y0},${x1},${y1}|${stops.map(s => `${s[0]}${s[1]}`).join()}|${a}`;
    let p = this.linear.get(key);
    if (!p) {
      p = Skia.Paint();
      p.setAntiAlias(true);
      p.setShader(Skia.Shader.MakeLinearGradient({ x: x0, y: y0 }, { x: x1, y: y1 }, stops.map(s => col(s[1])), stops.map(s => s[0]), TileMode.Clamp));
      if (a < 1) p.setAlphaf(a);
      this.linear.set(key, p);
    }
    return p;
  }

  radialPaint(cx: number, cy: number, r: number, stops: Stops, alpha = 1): SkPaint {
    const a = quantizeAlpha(alpha);
    const key = `${cx},${cy},${r}|${stops.map(s => `${s[0]}${s[1]}`).join()}|${a}`;
    let p = this.radial.get(key);
    if (!p) {
      p = Skia.Paint();
      p.setAntiAlias(true);
      p.setShader(Skia.Shader.MakeRadialGradient({ x: cx, y: cy }, r, stops.map(s => col(s[1])), stops.map(s => s[0]), TileMode.Clamp));
      if (a < 1) p.setAlphaf(a);
      this.radial.set(key, p);
    }
    return p;
  }

  /** A solid colour drawn through a Gaussian blur: soft shadows and glows. */
  blurPaint(color: string, sigma: number, alpha = 1): SkPaint {
    const a = quantizeAlpha(alpha);
    const key = `${color}|${sigma}|${a}`;
    let p = this.blurs.get(key);
    if (!p) {
      p = Skia.Paint();
      p.setAntiAlias(true);
      p.setColor(col(color));
      if (a < 1) p.setAlphaf(a);
      p.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, sigma, true));
      this.blurs.set(key, p);
    }
    return p;
  }

  /** Records a static layer once per key (theme, size, quality) and replays it as a single draw call. */
  cached(canvas: SkCanvas, key: string, w: number, h: number, record: (c: SkCanvas) => void): void {
    let pic = this.pictures.get(key);
    // The cull rectangle extends past the logical area so backgrounds can bleed into the letterbox margins.
    if (!pic) { pic = createPicture(record, Skia.XYWHRect(-600, -1200, w + 1200, h + 2400)); this.pictures.set(key, pic); }
    canvas.drawPicture(pic);
  }

  /** Drops cached static layers (e.g. when the theme changes). */
  clearPictures(): void { this.pictures.clear(); }

  dispose(): void {
    this.linear.clear(); this.radial.clear(); this.blurs.clear(); this.pictures.clear();
  }

  // ---- drawing helpers (all take absolute coordinates) ----

  /** Soft elliptical contact shadow on the ground. */
  shadow(c: SkCanvas, cx: number, cy: number, rx: number, ry: number, sigma = 4, alpha = 0.4, color = '#000000'): void {
    c.save();
    c.translate(cx, cy);
    c.drawOval(Skia.XYWHRect(-rx, -ry, rx * 2, ry * 2), this.blurPaint(color, sigma, alpha));
    c.restore();
  }

  /** A blurred rounded-rect drop shadow. */
  dropShadow(c: SkCanvas, x: number, y: number, w: number, h: number, r: number, dy: number, sigma: number, alpha = 0.4): void {
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, y + dy, w, h), r, r), this.blurPaint('#000000', sigma, alpha));
  }

  /** Vertical-gradient rounded rectangle (top → bottom stops). */
  vGradRRect(c: SkCanvas, x: number, y: number, w: number, h: number, r: number, stops: Stops, alpha = 1): void {
    c.save();
    c.translate(x, y);
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(0, 0, w, h), r, r), this.linearPaint(0, 0, 0, h, stops, alpha));
    c.restore();
  }

  /** Diagonal-gradient rounded rectangle. */
  dGradRRect(c: SkCanvas, x: number, y: number, w: number, h: number, r: number, stops: Stops, alpha = 1): void {
    c.save();
    c.translate(x, y);
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(0, 0, w, h), r, r), this.linearPaint(0, 0, w, h, stops, alpha));
    c.restore();
  }

  /** Radial-gradient disc, light offset toward the top-left: a lit sphere. */
  sphere(c: SkCanvas, cx: number, cy: number, r: number, base: string, alpha = 1): void {
    c.save();
    c.translate(cx, cy);
    const stops: Stops = [[0, lighten(base, 0.7)], [0.35, base], [1, darken(base, 0.55)]];
    c.drawCircle(0, 0, r, this.radialPaint(-r * 0.35, -r * 0.4, r * 1.5, stops, alpha));
    c.restore();
  }

  /** Radial glow (additive-looking) used for lights, impact flashes and neon edges. */
  glow(c: SkCanvas, cx: number, cy: number, r: number, color: string, alpha = 0.6): void {
    c.save();
    c.translate(cx, cy);
    c.drawCircle(0, 0, r, this.radialPaint(0, 0, r, [[0, color], [1, `${color}00`]], alpha));
    c.restore();
  }

  /** Disc with a concentric metallic gradient (light on the upper-left rim, dark opposite). */
  metalDisc(c: SkCanvas, cx: number, cy: number, r: number, tone: string = '#C9D1DC'): void {
    c.save();
    c.translate(cx, cy);
    c.drawCircle(0, 0, r, this.linearPaint(-r, -r, r, r, [[0, lighten(tone, 0.75)], [0.35, tone], [0.55, darken(tone, 0.35)], [0.78, lighten(tone, 0.35)], [1, darken(tone, 0.5)]]));
    c.restore();
  }
}
