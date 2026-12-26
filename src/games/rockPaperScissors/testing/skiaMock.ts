/**
 * A recording stand-in for the Skia canvas used by the art tests. It implements only what the Rock Paper Scissors
 * drawing code calls, counts draw operations and can serialise the result to SVG for visual inspection.
 */
import type { SkCanvas } from '@shopify/react-native-skia';

type Color = string;
export type Stat = { draws: number };

const esc = (n: number) => (Number.isFinite(n) ? +n.toFixed(2) : 0);
function parseColor(c: string): { rgb: string; a: number } {
  const m = /^#([0-9a-fA-F]{6})([0-9a-fA-F]{2})?$/.exec(c);
  if (!m) return { rgb: '#ff00ff', a: 1 };
  return { rgb: `#${m[1]}`, a: m[2] ? parseInt(m[2], 16) / 255 : 1 };
}

class MockPaint {
  color: Color = '#000000'; style = 0; strokeWidth = 1; alpha = 1; shader: any = null; blur = 0;
  setAntiAlias() {} setColor(c: Color) { this.color = c; } setStyle(s: number) { this.style = s; } setStrokeWidth(w: number) { this.strokeWidth = w; }
  setAlphaf(a: number) { this.alpha = a; } setShader(s: any) { this.shader = s; } setMaskFilter(m: { blur: number }) { this.blur = m.blur; }
}

let gradId = 0;
class SvgCanvasImpl {
  out: string[] = []; defs: string[] = []; stack: number[] = [0]; stat: Stat = { draws: 0 };
  private attrs(p: MockPaint, fillMode: 'fill' | 'stroke'): string {
    const stroke = fillMode === 'stroke';
    let paint: string; let op = p.alpha;
    if (p.shader) {
      const id = `g${gradId++}`; const s = p.shader;
      const stops = s.stops.map((st: [number, string]) => { const pc = parseColor(st[1]); return `<stop offset="${st[0]}" stop-color="${pc.rgb}" stop-opacity="${pc.a}"/>`; }).join('');
      this.defs.push(s.kind === 'linear'
        ? `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${esc(s.a.x)}" y1="${esc(s.a.y)}" x2="${esc(s.b.x)}" y2="${esc(s.b.y)}">${stops}</linearGradient>`
        : `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${esc(s.a.x)}" cy="${esc(s.a.y)}" r="${esc(s.r)}">${stops}</radialGradient>`);
      paint = `url(#${id})`;
    } else { const pc = parseColor(p.color); paint = pc.rgb; op *= pc.a; }
    const blur = p.blur > 0 ? ` filter="url(#blur${Math.round(p.blur)})"` : '';
    if (p.blur > 0 && !this.defs.some(d => d.includes(`id="blur${Math.round(p.blur)}"`))) this.defs.push(`<filter id="blur${Math.round(p.blur)}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${p.blur}"/></filter>`);
    return stroke ? `fill="none" stroke="${paint}" stroke-width="${esc(p.strokeWidth)}" stroke-opacity="${esc(op)}"${blur}` : `fill="${paint}" fill-opacity="${esc(op)}"${blur}`;
  }
  private mode(p: MockPaint): 'fill' | 'stroke' { return p.style === 1 ? 'stroke' : 'fill'; }
  private open(t: string) { this.out.push(`<g transform="${t}">`); this.stack[this.stack.length - 1]++; }
  save() { this.stack.push(0); }
  restore() { const n = this.stack.pop() ?? 0; for (let i = 0; i < n; i++) this.out.push('</g>'); if (this.stack.length === 0) this.stack.push(0); }
  translate(x: number, y: number) { this.open(`translate(${esc(x)} ${esc(y)})`); }
  rotate(deg: number, x = 0, y = 0) { this.open(`rotate(${esc(deg)} ${esc(x)} ${esc(y)})`); }
  scale(x: number, y: number) { this.open(`scale(${esc(x)} ${esc(y)})`); }
  drawRRect(r: { rect: { x: number; y: number; width: number; height: number }; rx: number }, p: MockPaint) { this.stat.draws++; const q = r.rect; this.out.push(`<rect x="${esc(q.x)}" y="${esc(q.y)}" width="${esc(q.width)}" height="${esc(q.height)}" rx="${esc(r.rx)}" ${this.attrs(p, this.mode(p))}/>`); }
  drawRect(q: { x: number; y: number; width: number; height: number }, p: MockPaint) { this.stat.draws++; this.out.push(`<rect x="${esc(q.x)}" y="${esc(q.y)}" width="${esc(q.width)}" height="${esc(q.height)}" ${this.attrs(p, this.mode(p))}/>`); }
  drawCircle(x: number, y: number, r: number, p: MockPaint) { this.stat.draws++; this.out.push(`<circle cx="${esc(x)}" cy="${esc(y)}" r="${esc(Math.max(0, r))}" ${this.attrs(p, this.mode(p))}/>`); }
  drawOval(q: { x: number; y: number; width: number; height: number }, p: MockPaint) { this.stat.draws++; this.out.push(`<ellipse cx="${esc(q.x + q.width / 2)}" cy="${esc(q.y + q.height / 2)}" rx="${esc(q.width / 2)}" ry="${esc(q.height / 2)}" ${this.attrs(p, this.mode(p))}/>`); }
  drawLine(x1: number, y1: number, x2: number, y2: number, p: MockPaint) { this.stat.draws++; this.out.push(`<line x1="${esc(x1)}" y1="${esc(y1)}" x2="${esc(x2)}" y2="${esc(y2)}" ${this.attrs(p, 'stroke')} stroke-linecap="round"/>`); }
  drawPath(path: { d: string[] }, p: MockPaint) { this.stat.draws++; this.out.push(`<path d="${path.d.join(' ')}" ${this.attrs(p, this.mode(p))}/>`); }
  drawText() { this.stat.draws++; }
  drawArc(q: { x: number; y: number; width: number; height: number }, a: number, sweep: number, _c: boolean, p: MockPaint) { this.stat.draws++; this.out.push(`<ellipse cx="${esc(q.x + q.width / 2)}" cy="${esc(q.y + q.height / 2)}" rx="${esc(q.width / 2)}" ry="${esc(q.height / 2)}" ${this.attrs(p, 'stroke')} data-arc="${a},${sweep}"/>`); }
  drawPicture(pic: { svg: SvgCanvasImpl }) { this.stat.draws++; this.defs.push(...pic.svg.defs); this.out.push(...pic.svg.out); this.stat.draws += pic.svg.stat.draws; }
  clipRect(q: { x: number; y: number; width: number; height: number }) { const id = `clip${gradId++}`; this.defs.push(`<clipPath id="${id}"><rect x="${esc(q.x)}" y="${esc(q.y)}" width="${esc(q.width)}" height="${esc(q.height)}"/></clipPath>`); this.out.push(`<g clip-path="url(#${id})">`); this.stack[this.stack.length - 1]++; }
  clipRRect() {} clipPath() {}
  toSvg(w: number, h: number, bg = '#1c1830'): string {
    while (this.stack.length > 1) this.restore();
    const n = this.stack[0]; const tail = '</g>'.repeat(n);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${this.defs.join('')}</defs><rect width="${w}" height="${h}" fill="${bg}"/>${this.out.join('')}${tail}</svg>`;
  }
}

/** The recording canvas, typed as a Skia canvas so the real drawing code can be called with it. */
export type SvgCanvas = SvgCanvasImpl & SkCanvas;
export const SvgCanvas = SvgCanvasImpl as unknown as new () => SvgCanvas;

class MockPath {
  d: string[] = [];
  moveTo(x: number, y: number) { this.d.push(`M${esc(x)} ${esc(y)}`); return this; }
  lineTo(x: number, y: number) { this.d.push(`L${esc(x)} ${esc(y)}`); return this; }
  quadTo(a: number, b: number, x: number, y: number) { this.d.push(`Q${esc(a)} ${esc(b)} ${esc(x)} ${esc(y)}`); return this; }
  cubicTo(a: number, b: number, c: number, d: number, x: number, y: number) { this.d.push(`C${esc(a)} ${esc(b)} ${esc(c)} ${esc(d)} ${esc(x)} ${esc(y)}`); return this; }
  close() { this.d.push('Z'); return this; }
  build() { return { d: this.d }; }
}

export const skiaModule = {
  __esModule: true,
  Skia: {
    Paint: () => new MockPaint(),
    PathBuilder: { Make: () => new MockPath() },
    Color: (c: string) => c,
    XYWHRect: (x: number, y: number, width: number, height: number) => ({ x, y, width, height }),
    RRectXY: (rect: unknown, rx: number, ry: number) => ({ rect, rx, ry }),
    Shader: {
      MakeLinearGradient: (a: { x: number; y: number }, b: { x: number; y: number }, colors: string[], pos: number[]) => ({ kind: 'linear', a, b, stops: colors.map((c, i) => [pos[i], c]) }),
      MakeRadialGradient: (a: { x: number; y: number }, r: number, colors: string[], pos: number[]) => ({ kind: 'radial', a, r, stops: colors.map((c, i) => [pos[i], c]) }),
    },
    MaskFilter: { MakeBlur: (_s: number, sigma: number) => ({ blur: sigma }) },
    FontMgr: { System: () => undefined }, Font: () => ({ measureText: () => ({ width: 10 }) }),
  },
  PaintStyle: { Fill: 0, Stroke: 1 },
  BlurStyle: { Normal: 0 },
  TileMode: { Clamp: 0 },
  matchFont: () => ({ measureText: (s: string) => ({ width: s.length * 6 }) }),
  createPicture: (fn: (c: SvgCanvas) => void) => { const c = new SvgCanvas(); fn(c); return { svg: c }; },
  Canvas: 'Canvas',
  Picture: 'Picture',
};
