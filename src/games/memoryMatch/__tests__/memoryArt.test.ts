/* A recording Skia stand-in: every draw call is captured as SVG, so tests can assert drawing happened and (with PREVIEW_DIR set)
 * contact sheets of every face, card and environment can be rendered and inspected. */
jest.mock('@shopify/react-native-skia', () => {
  const state = { defs: [] as string[], n: 0, out: [] as string[], depth: [] as number[], draws: 0, svgStrings: [] as string[], badPaths: 0 };
  const num = (v: number) => +v.toFixed(2);
  const colorOf = (c: unknown): string => (typeof c === 'string' ? c : '#888888');
  const paintAttrs = (p: any, isStroke: boolean): string => {
    let fill = 'none'; let a = '';
    const alpha = p.alpha ?? 1;
    const col = p.shader ? p.shader : colorOf(p.color);
    if (typeof col === 'object') {
      const id = `g${state.n++}`;
      const stops = col.colors.map((cc: string, i: number) => `<stop offset="${col.pos?.[i] ?? i / Math.max(1, col.colors.length - 1)}" stop-color="${cc.length === 9 ? cc.slice(0, 7) : cc}" stop-opacity="${cc.length === 9 ? parseInt(cc.slice(7), 16) / 255 : 1}"/>`).join('');
      state.defs.push(col.radial
        ? `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${col.c.x}" cy="${col.c.y}" r="${col.r}">${stops}</radialGradient>`
        : `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${col.p0.x}" y1="${col.p0.y}" x2="${col.p1.x}" y2="${col.p1.y}">${stops}</linearGradient>`);
      fill = `url(#${id})`;
    } else {
      const raw = col as string;
      if (raw.length === 9) { fill = raw.slice(0, 7); a = ` fill-opacity="${num((parseInt(raw.slice(7), 16) / 255) * alpha)}"`; } else { fill = raw; if (alpha < 1) a = ` fill-opacity="${alpha}"`; }
    }
    let filter = '';
    if (p.blur) { const id = `f${state.n++}`; state.defs.push(`<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${p.blur}"/></filter>`); filter = ` filter="url(#${id})"`; }
    if (isStroke) {
      const s = fill.startsWith('url') ? fill : fill;
      return `fill="none" stroke="${s}" stroke-width="${num(p.width ?? 1)}" stroke-linecap="${['butt', 'round', 'square'][p.cap ?? 0]}" stroke-linejoin="${['miter', 'round', 'bevel'][p.join ?? 0]}"${a.replace('fill-opacity', 'stroke-opacity')}${filter}`;
    }
    return `fill="${fill}"${a}${filter}`;
  };
  const emit = (shape: string, paint: any) => {
    state.draws++;
    state.out.push(`<${shape} ${paintAttrs(paint, paint.style === 1)}/>`);
  };
  const open = () => { state.depth[state.depth.length - 1]++; };
  const makeCanvas = () => ({
    save() { state.depth.push(0); },
    restore() { const n = state.depth.pop() ?? 0; for (let i = 0; i < n; i++) state.out.push('</g>'); },
    translate(x: number, y: number) { state.out.push(`<g transform="translate(${num(x)} ${num(y)})">`); open(); },
    scale(x: number, y: number) { state.out.push(`<g transform="scale(${num(x)} ${num(y)})">`); open(); },
    rotate(d: number, x: number, y: number) { state.out.push(`<g transform="rotate(${num(d)} ${num(x)} ${num(y)})">`); open(); },
    drawCircle(x: number, y: number, r: number, p: any) { emit(`circle cx="${num(x)}" cy="${num(y)}" r="${num(r)}"`, p); },
    drawOval(r: any, p: any) { emit(`ellipse cx="${num(r.x + r.width / 2)}" cy="${num(r.y + r.height / 2)}" rx="${num(r.width / 2)}" ry="${num(r.height / 2)}"`, p); },
    drawRect(r: any, p: any) { emit(`rect x="${num(r.x)}" y="${num(r.y)}" width="${num(r.width)}" height="${num(r.height)}"`, p); },
    drawRRect(rr: any, p: any) { const r = rr.rect; emit(`rect x="${num(r.x)}" y="${num(r.y)}" width="${num(r.width)}" height="${num(r.height)}" rx="${num(rr.rx)}" ry="${num(rr.ry)}"`, p); },
    drawLine(x1: number, y1: number, x2: number, y2: number, p: any) { emit(`line x1="${num(x1)}" y1="${num(y1)}" x2="${num(x2)}" y2="${num(y2)}"`, p); },
    drawPath(path: any, p: any) { emit(`path d="${path.d}"`, p); },
    drawArc(r: any, s: number, sw: number, _c: boolean, p: any) {
      const cx = r.x + r.width / 2; const cy = r.y + r.height / 2; const rx = r.width / 2; const ry = r.height / 2;
      const pt = (a: number) => `${num(cx + Math.cos((a * Math.PI) / 180) * rx)} ${num(cy + Math.sin((a * Math.PI) / 180) * ry)}`;
      emit(`path d="M${pt(s)} A${rx} ${ry} 0 ${Math.abs(sw) > 180 ? 1 : 0} ${sw > 0 ? 1 : 0} ${pt(s + sw)}"`, p);
    },
    drawText() { state.draws++; },
    drawPicture() { state.draws++; },
    clipRRect(rr: any) { const id = `c${state.n++}`; const r = rr.rect; state.defs.push(`<clipPath id="${id}"><rect x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" rx="${rr.rx}" ry="${rr.ry}"/></clipPath>`); state.out.push(`<g clip-path="url(#${id})">`); open(); },
    clipRect(r: any) { const id = `c${state.n++}`; state.defs.push(`<clipPath id="${id}"><rect x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}"/></clipPath>`); state.out.push(`<g clip-path="url(#${id})">`); open(); },
    clipPath(path: any) { const id = `c${state.n++}`; state.defs.push(`<clipPath id="${id}"><path d="${path.d}"/></clipPath>`); state.out.push(`<g clip-path="url(#${id})">`); open(); },
  });
  const builder = () => {
    let d = '';
    const api: any = {
      moveTo: (x: number, y: number) => { d += `M${x} ${y}`; return api; },
      lineTo: (x: number, y: number) => { d += `L${x} ${y}`; return api; },
      quadTo: (a: number, b: number, c: number, e: number) => { d += `Q${a} ${b} ${c} ${e}`; return api; },
      cubicTo: (a: number, b: number, c: number, e: number, f: number, g: number) => { d += `C${a} ${b} ${c} ${e} ${f} ${g}`; return api; },
      close: () => { d += 'Z'; return api; },
      build: () => ({ d }), detach: () => ({ d }),
    };
    return api;
  };
  const newPaint = () => {
    const p: any = { color: '#000', alpha: 1, style: 0, width: 1, cap: 0, join: 0 };
    p.setAntiAlias = () => {}; p.setColor = (c: unknown) => { p.color = c; }; p.setStyle = (s: number) => { p.style = s; };
    p.setStrokeWidth = (w: number) => { p.width = w; }; p.setAlphaf = (a: number) => { p.alpha = a; }; p.setShader = (s: unknown) => { p.shader = s; };
    p.setStrokeCap = (c: number) => { p.cap = c; }; p.setStrokeJoin = (j: number) => { p.join = j; }; p.setMaskFilter = (m: any) => { p.blur = m?.sigma; };
    p.setPathEffect = () => {}; p.setBlendMode = () => {};
    return p;
  };
  const skia = {
    Paint: newPaint,
    Color: (c: string) => c,
    XYWHRect: (x: number, y: number, width: number, height: number) => ({ x, y, width, height }),
    RRectXY: (rect: unknown, rx: number, ry: number) => ({ rect, rx, ry }),
    Shader: {
      MakeLinearGradient: (p0: unknown, p1: unknown, colors: string[], pos: number[]) => ({ p0, p1, colors, pos }),
      MakeRadialGradient: (c: unknown, r: number, colors: string[], pos: number[]) => ({ radial: true, c, r, colors, pos }),
    },
    MaskFilter: { MakeBlur: (_s: number, sigma: number) => ({ sigma }) },
    Path: { Make: builder, MakeFromSVGString: (d: string) => { state.svgStrings.push(d); return { d }; } },
    PathBuilder: { Make: builder },
  };
  return {
    __esModule: true,
    Skia: skia,
    PaintStyle: { Fill: 0, Stroke: 1 }, StrokeCap: { Butt: 0, Round: 1, Square: 2 }, StrokeJoin: { Miter: 0, Round: 1, Bevel: 2 },
    TileMode: { Clamp: 0 }, BlurStyle: { Normal: 0 }, ClipOp: { Intersect: 1, Difference: 0 }, FillType: { EvenOdd: 1, Winding: 0 },
    matchFont: () => ({ measureText: () => ({ width: 10 }) }),
    createPicture: (record: (c: unknown) => void) => { record(makeCanvas()); return {}; },
    __rec: {
      state,
      canvas: makeCanvas,
      reset: () => { state.defs = []; state.out = []; state.depth = []; state.draws = 0; state.n = 0; },
      svg: (w: number, h: number, bg = '#e9e3d6') => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${state.defs.join('')}</defs><rect width="${w}" height="${h}" fill="${bg}"/>${state.out.join('')}</svg>`,
    },
  };
});

import * as SkiaModule from '@shopify/react-native-skia';
import { Painter } from '../../shared/rendering/Painter';
import { Gfx } from '../../shared/rendering/premium/Gfx';
import { COLLECTION_IDS, ENV_IDS } from '../CardArtTypes';

const rec = (SkiaModule as unknown as { __rec: { state: { draws: number; svgStrings: string[]; out: string[] }; canvas: () => any; reset: () => void; svg: (w: number, h: number, bg?: string) => string } }).__rec;

const nodeRequire = require as (m: string) => { mkdirSync: (p: string, o: object) => void; writeFileSync: (p: string, d: string) => void; join: (...a: string[]) => string };
const previewDir = (globalThis as unknown as { process?: { env: Record<string, string | undefined> } }).process?.env.PREVIEW_DIR;
const preview = (name: string, w: number, h: number, bg?: string) => {
  if (previewDir) { const fs = nodeRequire('fs'); fs.mkdirSync(previewDir, { recursive: true }); fs.writeFileSync(`${previewDir}/${name}.svg`, rec.svg(w, h, bg)); }
};

import { COLLECTIONS, drawCardBack, drawCardEdge, drawCardFront, drawCardShadow, drawMatchedGlow, faceFor, getCollection } from '../CardArt';
import { ENVIRONMENTS, getEnv } from '../MemoryEnvironments';
import type { SkCanvas } from '@shopify/react-native-skia';

const makeCtx = () => ({ c: rec.canvas() as unknown as SkCanvas, p: new Painter(), g: new Gfx() });
/** Output with colours removed: two faces with the same signature differ only by colour. */
const geometry = (ops: string): string => ops.replace(/ (fill|stroke|fill-opacity|stroke-opacity)="[^"]*"/g, '');

/** Minimal SVG path-data validator: known commands with the right number of numeric arguments. */
const ARGS: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
function validPath(d: string): boolean {
  const re = /([MLHVCSQTAZmlhvcsqtaz])([^MLHVCSQTAZmlhvcsqtaz]*)/g;
  let m: RegExpExecArray | null; let first = true; let consumed = 0;
  while ((m = re.exec(d))) {
    consumed += m[0].length;
    const cmd = m[1].toUpperCase();
    if (first && cmd !== 'M') return false;
    first = false;
    const nums = m[2].trim().length ? m[2].trim().split(/[\s,]+/).map(Number) : [];
    if (nums.some(n => !Number.isFinite(n))) return false;
    const need = ARGS[cmd];
    if (need === 0 ? nums.length !== 0 : nums.length === 0 || nums.length % need !== 0) return false;
  }
  return consumed === d.length;
}

describe('card collections', () => {
  it('has the 8 collections in contract order with at least 18 faces each', () => {
    expect(COLLECTIONS.map(c => c.id)).toEqual([...COLLECTION_IDS]);
    for (const col of COLLECTIONS) {
      expect(col.faces.length).toBeGreaterThanOrEqual(18);
      expect(col.accent).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(col.backA).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(col.backB).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(col.name.length).toBeGreaterThan(2);
    }
  });

  it('gives every face a unique id and name inside its collection', () => {
    for (const col of COLLECTIONS) {
      expect(new Set(col.faces.map(f => f.id)).size).toBe(col.faces.length);
      expect(new Set(col.faces.map(f => f.name)).size).toBe(col.faces.length);
    }
  });

  it('draws every face without throwing, with real geometry that differs by shape (not only colour)', () => {
    const { c, p, g } = makeCtx();
    for (const col of COLLECTIONS) {
      const seen = new Set<string>();
      for (const f of col.faces) {
        rec.reset();
        const before = rec.state.draws;
        expect(() => f.draw(c, p, g, 50, 50, 100)).not.toThrow();
        expect(rec.state.draws - before).toBeGreaterThanOrEqual(4);
        const sig = geometry(rec.state.out.join(''));
        expect(seen.has(sig)).toBe(false);
        seen.add(sig);
      }
    }
  });

  it('only emits well-formed SVG path data', () => {
    const { c, p, g } = makeCtx();
    for (const col of COLLECTIONS) for (const f of col.faces) f.draw(c, p, g, 0, 0, 100);
    const all = [...new Set(rec.state.svgStrings)];
    expect(all.length).toBeGreaterThan(100);
    const bad = all.filter(d => !validPath(d));
    expect(bad).toEqual([]);
  });

  it('getCollection falls back to animals and faceFor wraps', () => {
    expect(getCollection('ocean').id).toBe('ocean');
    expect(getCollection('nope').id).toBe('animals');
    expect(getCollection('').id).toBe('animals');
    const col = getCollection('space');
    expect(faceFor(col, 0)).toBe(col.faces[0]);
    expect(faceFor(col, col.faces.length)).toBe(col.faces[0]);
    expect(faceFor(col, -1)).toBe(col.faces[col.faces.length - 1]);
  });
});

describe('card drawing', () => {
  it('draws backs, fronts, shadows, edges and match glows in low and high quality', () => {
    const { c, p, g } = makeCtx();
    for (const col of COLLECTIONS) for (const low of [false, true]) {
      rec.reset();
      expect(() => {
        drawCardShadow(c, p, g, 10, 10, 60, 84, 0.6, low);
        drawCardEdge(c, p, 10, 10, 60, 84, 3);
        drawCardBack(c, p, g, 10, 10, 60, 84, col, low);
        drawCardFront(c, p, g, 90, 10, 60, 84, col.faces[0], col, low);
        drawMatchedGlow(c, p, 10, 10, 60, 84, 0.5, col.accent);
      }).not.toThrow();
      expect(rec.state.draws).toBeGreaterThan(20);
    }
  });

  it('handles tiny and huge cards and out-of-range inputs', () => {
    const { c, p, g } = makeCtx();
    const col = getCollection('fantasy');
    for (const w of [18, 40, 200]) {
      expect(() => {
        drawCardBack(c, p, g, 0, 0, w, w * 1.4, col, false);
        drawCardFront(c, p, g, 0, 0, w, w * 1.4, faceFor(col, 3), col, true);
        drawCardShadow(c, p, g, 0, 0, w, w * 1.4, 7, false);
        drawCardShadow(c, p, g, 0, 0, w, w * 1.4, -3, true);
        drawCardEdge(c, p, 0, 0, w, w * 1.4, 0);
        drawMatchedGlow(c, p, 0, 0, w, w * 1.4, 4, '#FFFFFF');
      }).not.toThrow();
    }
  });

  it('back and front of the same card look different', () => {
    const { c, p, g } = makeCtx();
    const col = getCollection('sports');
    rec.reset(); drawCardBack(c, p, g, 0, 0, 60, 84, col, false); const back = rec.state.out.join('');
    rec.reset(); drawCardFront(c, p, g, 0, 0, 60, 84, col.faces[0], col, false); const front = rec.state.out.join('');
    expect(back).not.toEqual(front);
  });
});

describe('environments', () => {
  it('lists the six environments in contract order', () => {
    expect(ENVIRONMENTS.map(e => e.id)).toEqual([...ENV_IDS]);
    expect(getEnv('marble').id).toBe('marble');
    expect(getEnv('missing').id).toBe('wood');
    for (const e of ENVIRONMENTS) { expect(e.ink).toMatch(/^#[0-9A-Fa-f]{6}$/); expect(e.board).toMatch(/^#[0-9A-Fa-f]{6}$/); }
  });

  it('draws every environment in low and high quality at phone and tablet sizes', () => {
    const { c, p, g } = makeCtx();
    const outs = new Set<string>();
    for (const e of ENVIRONMENTS) for (const [w, h] of [[360, 640], [820, 1180], [640, 360]]) for (const low of [false, true]) {
      rec.reset();
      expect(() => e.draw(c, p, g, w, h, low)).not.toThrow();
      expect(rec.state.draws).toBeGreaterThan(15);
      if (w === 360 && !low) outs.add(rec.state.out.join(''));
    }
    expect(outs.size).toBe(ENVIRONMENTS.length);
  });

  it('low quality draws fewer operations than high', () => {
    const { c, p, g } = makeCtx();
    for (const e of ENVIRONMENTS) {
      rec.reset(); e.draw(c, p, g, 360, 640, false); const hi = rec.state.draws;
      rec.reset(); e.draw(c, p, g, 360, 640, true); const lo = rec.state.draws;
      expect(lo).toBeLessThanOrEqual(hi);
    }
  });

  it('is deterministic', () => {
    const { c, p, g } = makeCtx();
    for (const e of ENVIRONMENTS) {
      rec.reset(); e.draw(c, p, g, 360, 640, false); const a = rec.state.out.join('');
      rec.reset(); e.draw(c, p, g, 360, 640, false); expect(rec.state.out.join('')).toBe(a);
    }
  });
});

describe('preview sheets (only when PREVIEW_DIR is set)', () => {
  it('renders collections, cards and environments', () => {
    if (!previewDir) return;
    const { c, p, g } = makeCtx();
    for (const col of COLLECTIONS) {
      rec.reset();
      col.faces.forEach((f, i) => { f.draw(c, p, g, (i % 6) * 130 + 65, Math.floor(i / 6) * 130 + 65, 110); });
      preview(`faces-${col.id}`, 780, 520, '#FBF4E4');
    }
    rec.reset();
    COLLECTIONS.forEach((col, i) => {
      const w = 66; const h = 92; const x = 14 + (i % 4) * 90; const y = 14 + Math.floor(i / 4) * 230;
      drawCardShadow(c, p, g, x, y, w, h, 0, false); drawCardBack(c, p, g, x, y, w, h, col, false);
      drawCardEdge(c, p, x, y + 110, w, h, 4); drawCardShadow(c, p, g, x, y + 110, w, h, 0.5, false); drawCardFront(c, p, g, x, y + 110, w, h, col.faces[i], col, false);
    });
    preview('cards', 380, 470, '#2A1E36');
    for (const e of ENVIRONMENTS) {
      for (const low of [false, true]) { rec.reset(); e.draw(c, p, g, 360, 640, low); preview(`env-${e.id}${low ? '-low' : ''}`, 360, 640); }
    }
  });
});
