/**
 * Test-only recording stand-in for the Skia canvas. It turns the Quick Tap drawing code into an SVG so the art can be
 * inspected without a device (qlmanage -t renders it to PNG). Implements only what the Quick Tap renderer calls.
 */
const esc = (n: number) => (Number.isFinite(n) ? +n.toFixed(2) : 0);
function parseColor(c: string): { rgb: string; a: number } {
  const m = /^#([0-9a-fA-F]{6})([0-9a-fA-F]{2})?$/.exec(c);
  if (!m) return { rgb: '#ff00ff', a: 1 };
  return { rgb: `#${m[1]}`, a: m[2] ? parseInt(m[2], 16) / 255 : 1 };
}
class MockPaint {
  color = '#000000'; style = 0; strokeWidth = 1; alpha = 1; shader: any = null; blur = 0;
  setAntiAlias() {} setColor(c: string) { this.color = c; } setStyle(s: number) { this.style = s; } setStrokeWidth(w: number) { this.strokeWidth = w; }
  setAlphaf(a: number) { this.alpha = a; } setShader(s: any) { this.shader = s; } setMaskFilter(m: { blur: number }) { this.blur = m.blur; }
}
let gid = 0;
export class SvgCanvas {
  out: string[] = []; defs: string[] = []; stack: number[] = [0]; draws = 0;
  private attrs(p: MockPaint, stroke: boolean): string {
    let paint: string; let op = p.alpha;
    if (p.shader) {
      const id = `g${gid++}`; const s = p.shader;
      const stops = s.stops.map((st: [number, string]) => { const pc = parseColor(st[1]); return `<stop offset="${st[0]}" stop-color="${pc.rgb}" stop-opacity="${pc.a}"/>`; }).join('');
      this.defs.push(s.kind === 'linear'
        ? `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${esc(s.a.x)}" y1="${esc(s.a.y)}" x2="${esc(s.b.x)}" y2="${esc(s.b.y)}">${stops}</linearGradient>`
        : `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${esc(s.a.x)}" cy="${esc(s.a.y)}" r="${esc(s.r)}">${stops}</radialGradient>`);
      paint = `url(#${id})`;
    } else { const pc = parseColor(p.color); paint = pc.rgb; op *= pc.a; }
    const bl = Math.max(1, Math.round(p.blur));
    const blur = p.blur > 0 ? ` filter="url(#blur${bl})"` : '';
    if (p.blur > 0 && !this.defs.some(d => d.includes(`id="blur${bl}"`))) this.defs.push(`<filter id="blur${bl}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${p.blur}"/></filter>`);
    return stroke ? `fill="none" stroke="${paint}" stroke-width="${esc(p.strokeWidth)}" stroke-opacity="${esc(op)}"${blur}` : `fill="${paint}" fill-opacity="${esc(op)}"${blur}`;
  }
  private open(t: string) { this.out.push(`<g transform="${t}">`); this.stack[this.stack.length - 1]++; }
  save() { this.stack.push(0); }
  restore() { const n = this.stack.pop() ?? 0; for (let i = 0; i < n; i++) this.out.push('</g>'); if (this.stack.length === 0) this.stack.push(0); }
  translate(x: number, y: number) { this.open(`translate(${esc(x)} ${esc(y)})`); }
  rotate(deg: number, x = 0, y = 0) { this.open(`rotate(${esc(deg)} ${esc(x)} ${esc(y)})`); }
  scale(x: number, y: number) { this.open(`scale(${esc(x)} ${esc(y)})`); }
  drawRRect(r: any, p: MockPaint) { this.draws++; const q = r.rect; this.out.push(`<rect x="${esc(q.x)}" y="${esc(q.y)}" width="${esc(q.width)}" height="${esc(q.height)}" rx="${esc(r.rx)}" ${this.attrs(p, p.style === 1)}/>`); }
  drawRect(q: any, p: MockPaint) { this.draws++; this.out.push(`<rect x="${esc(q.x)}" y="${esc(q.y)}" width="${esc(q.width)}" height="${esc(q.height)}" ${this.attrs(p, p.style === 1)}/>`); }
  drawCircle(x: number, y: number, r: number, p: MockPaint) { this.draws++; this.out.push(`<circle cx="${esc(x)}" cy="${esc(y)}" r="${esc(Math.max(0, r))}" ${this.attrs(p, p.style === 1)}/>`); }
  drawOval(q: any, p: MockPaint) { this.draws++; this.out.push(`<ellipse cx="${esc(q.x + q.width / 2)}" cy="${esc(q.y + q.height / 2)}" rx="${esc(q.width / 2)}" ry="${esc(q.height / 2)}" ${this.attrs(p, p.style === 1)}/>`); }
  drawLine(x1: number, y1: number, x2: number, y2: number, p: MockPaint) { this.draws++; this.out.push(`<line x1="${esc(x1)}" y1="${esc(y1)}" x2="${esc(x2)}" y2="${esc(y2)}" ${this.attrs(p, true)} stroke-linecap="round"/>`); }
  drawPath(path: { d: string[] }, p: MockPaint) { this.draws++; this.out.push(`<path d="${path.d.join(' ')}" ${this.attrs(p, p.style === 1)}/>`); }
  drawArc(o: any, start: number, sweep: number, useCenter: boolean, p: MockPaint) {
    this.draws++;
    const cx = o.x + o.width / 2; const cy = o.y + o.height / 2; const rx = o.width / 2; const ry = o.height / 2;
    const a0 = (start * Math.PI) / 180; const a1 = ((start + sweep) * Math.PI) / 180;
    const x0 = cx + rx * Math.cos(a0); const y0 = cy + ry * Math.sin(a0); const x1 = cx + rx * Math.cos(a1); const y1 = cy + ry * Math.sin(a1);
    const large = Math.abs(sweep) > 180 ? 1 : 0; const dir = sweep >= 0 ? 1 : 0;
    const d = `M${esc(x0)} ${esc(y0)} A${esc(rx)} ${esc(ry)} 0 ${large} ${dir} ${esc(x1)} ${esc(y1)}${useCenter ? ` L${esc(cx)} ${esc(cy)} Z` : ''}`;
    this.out.push(`<path d="${d}" ${this.attrs(p, p.style === 1 || !useCenter)}/>`);
  }
  drawText(str: string, x: number, y: number, p: MockPaint, f: { size: number }) {
    this.draws++;
    const pc = parseColor(p.color);
    this.out.push(`<text x="${esc(x)}" y="${esc(y)}" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="${esc(f.size)}" fill="${pc.rgb}" fill-opacity="${esc(p.alpha * pc.a)}">${str.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`);
  }
  drawPicture(pic: { svg: SvgCanvas }) { this.draws++; this.defs.push(...pic.svg.defs); this.out.push(...pic.svg.out); }
  clipRect(q: any) { const id = `clip${gid++}`; this.defs.push(`<clipPath id="${id}"><rect x="${esc(q.x)}" y="${esc(q.y)}" width="${esc(q.width)}" height="${esc(q.height)}"/></clipPath>`); this.out.push(`<g clip-path="url(#${id})">`); this.stack[this.stack.length - 1]++; }
  toSvg(w: number, h: number, bg = '#101018'): string {
    while (this.stack.length > 1) this.restore();
    const tail = '</g>'.repeat(this.stack[0]);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${this.defs.join('')}</defs><rect width="${w}" height="${h}" fill="${bg}"/>${this.out.join('')}${tail}</svg>`;
  }
}
class MockPath { d: string[] = []; }
class MockBuilder {
  p = new MockPath();
  moveTo(x: number, y: number) { this.p.d.push(`M${esc(x)} ${esc(y)}`); return this; }
  lineTo(x: number, y: number) { this.p.d.push(`L${esc(x)} ${esc(y)}`); return this; }
  close() { this.p.d.push('Z'); return this; }
  build() { return this.p; }
}
export const skiaModule = {
  __esModule: true,
  Skia: {
    Paint: () => new MockPaint(),
    PathBuilder: { Make: () => new MockBuilder() },
    Color: (c: string) => c,
    XYWHRect: (x: number, y: number, width: number, height: number) => ({ x, y, width, height }),
    RRectXY: (rect: unknown, rx: number, ry: number) => ({ rect, rx, ry }),
    Shader: {
      MakeLinearGradient: (a: any, b: any, colors: string[], pos: number[]) => ({ kind: 'linear', a, b, stops: colors.map((c, i) => [pos[i], c]) }),
      MakeRadialGradient: (a: any, r: number, colors: string[], pos: number[]) => ({ kind: 'radial', a, r, stops: colors.map((c, i) => [pos[i], c]) }),
    },
    MaskFilter: { MakeBlur: (_s: number, sigma: number) => ({ blur: sigma }) },
  },
  PaintStyle: { Fill: 0, Stroke: 1 },
  BlurStyle: { Normal: 0 },
  TileMode: { Clamp: 0 },
  ClipOp: { Intersect: 1, Difference: 0 },
  matchFont: ({ fontSize }: { fontSize: number }) => ({ size: fontSize, measureText: (s: string) => ({ width: s.length * fontSize * 0.58 }) }),
  createPicture: (fn: (c: SvgCanvas) => void) => { const c = new SvgCanvas(); fn(c); return { svg: c }; },
  Canvas: 'Canvas',
  Picture: 'Picture',
};
