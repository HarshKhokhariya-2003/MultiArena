import { createPicture, FillType, Skia, type SkCanvas, type SkPath, type SkPicture, type SkPathBuilder } from '@shopify/react-native-skia';
import { SeededRandom } from '../../shared/ai/SeededRandom';
import type { Painter } from '../../shared/rendering/Painter';
import { BARRIER, KERB, RUNOFF, SURFACE_ORDER } from './TrackDefinition';
import type { TrackGeometry } from './TrackGeometry';

export type Decor = { x: number; y: number; kind: 'tree' | 'building' | 'cactus' | 'pine' | 'snowpine' | 'stand' | 'rock'; size: number; rot: number; tone: number; w: number; h: number };

const decorCache = new Map<string, Decor[]>();
const pictureCache = new Map<string, SkPicture>();
const miniCache = new Map<string, SkPath>();
const tmp = { x: 0, y: 0 };
const near = { index: 0, lateral: 0, s: 0, distance: 0 };

const hashId = (id: string): number => { let h = 2166136261; for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

/** Scenery placed beside the road, deterministic for a track and always clear of the road and barriers. */
export function decorFor(track: TrackGeometry): Decor[] {
  const hit = decorCache.get(track.def.id);
  if (hit) return hit;
  const rng = new SeededRandom(hashId(track.def.id));
  const kind = track.def.theme.decor === 'stand' ? 'tree' : track.def.theme.decor;
  const out: Decor[] = [];
  const count = 190;
  for (let tries = 0; tries < count * 6 && out.length < count; tries++) {
    const i = rng.int(0, track.n);
    const side = rng.next() < 0.5 ? -1 : 1;
    const clear = track.hw[i] + RUNOFF + BARRIER + 14;
    const d = clear + rng.range(0, track.def.theme.decor === 'building' ? 90 : 170);
    track.pointAt(i, side * d, tmp);
    const size = track.def.theme.decor === 'building' ? rng.range(34, 70) : rng.range(9, 20);
    track.nearest(tmp.x, tmp.y, i, near);
    if (near.distance < track.hw[near.index] + RUNOFF + BARRIER + size * 0.8) continue;
    if (out.some(o => Math.hypot(o.x - tmp.x, o.y - tmp.y) < (o.size + size) * 0.9)) continue;
    const k: Decor['kind'] = track.def.theme.decor === 'stand' && rng.next() < 0.18 ? 'stand' : track.def.theme.decor === 'building' ? 'building' : track.def.theme.decor === 'cactus' && rng.next() < 0.35 ? 'rock' : kind;
    out.push({ x: tmp.x, y: tmp.y, kind: k, size, rot: track.headingAt(i), tone: rng.next(), w: size * rng.range(0.8, 1.4), h: size * rng.range(0.8, 1.3) });
  }
  decorCache.set(track.def.id, out);
  return out;
}

/** Closed or open strip along the track between two lateral offsets (functions of the local half-width). */
function ribbon(b: SkPathBuilder, t: TrackGeometry, from: number, to: number, left: (hw: number) => number, right: (hw: number) => number, closed: boolean): void {
  const n = t.n;
  const pt = { x: 0, y: 0 };
  const idxs: number[] = [];
  for (let k = from; k <= to; k += 1) idxs.push(((k % n) + n) % n);
  const loop = (sign: 1 | -1, f: (hw: number) => number, reverse: boolean): void => {
    const seq = reverse ? [...idxs].reverse() : idxs;
    seq.forEach((i, q) => {
      t.pointAt(i, sign * f(t.hw[i]), pt);
      if (q === 0) b.moveTo(pt.x, pt.y); else b.lineTo(pt.x, pt.y);
    });
  };
  if (closed) {
    loop(1, left, false); b.close();
    loop(-1, right, false); b.close();
  } else {
    loop(1, left, false);
    loop(-1, right, true);
    b.close();
  }
}

function quadStrip(b: SkPathBuilder, t: TrackGeometry, i0: number, i1: number, o1: (hw: number) => number, o2: (hw: number) => number): void {
  const a = { x: 0, y: 0 }; const c = { x: 0, y: 0 }; const d = { x: 0, y: 0 }; const e = { x: 0, y: 0 };
  const n = t.n;
  t.pointAt(i0, o1(t.hw[i0 % n]), a); t.pointAt(i0, o2(t.hw[i0 % n]), c);
  t.pointAt(i1, o2(t.hw[i1 % n]), d); t.pointAt(i1, o1(t.hw[i1 % n]), e);
  b.moveTo(a.x, a.y).lineTo(c.x, c.y).lineTo(d.x, d.y).lineTo(e.x, e.y).close();
}

function fillPath(c: SkCanvas, p: Painter, b: SkPathBuilder, color: string, evenOdd = false): void {
  b.setFillType(evenOdd ? FillType.EvenOdd : FillType.Winding);
  c.drawPath(b.detach(), p.fillPaint(color));
}

/** The static track (ground, barriers, run-off, kerbs, road, surface zones, markings, start line) recorded once per track. */
export function trackPicture(p: Painter, t: TrackGeometry): SkPicture {
  const cached = pictureCache.get(t.def.id);
  if (cached) return cached;
  const th = t.def.theme;
  const bb = t.bounds;
  const pad = 400;
  const rect = Skia.XYWHRect(bb.minX - pad, bb.minY - pad, bb.maxX - bb.minX + pad * 2, bb.maxY - bb.minY + pad * 2);
  const pic = createPicture(c => {
    const b = Skia.PathBuilder.Make();
    p.rect(c, rect.x, rect.y, rect.width, rect.height, th.ground);
    const rng = new SeededRandom(hashId(t.def.id) ^ 0x9e3779b9);
    for (let i = 0; i < 90; i++) p.circle(c, rng.range(bb.minX - 200, bb.maxX + 200), rng.range(bb.minY - 200, bb.maxY + 200), rng.range(30, 110), th.groundDetail, 0.55);
    const last = t.n;
    // Barrier, run-off, kerb, road.
    ribbon(b, t, 0, last, hw => hw + RUNOFF + BARRIER, hw => hw + RUNOFF + BARRIER, true); fillPath(c, p, b, th.barrierB, true);
    ribbon(b, t, 0, last, hw => hw + RUNOFF + BARRIER * 0.5, hw => hw + RUNOFF + BARRIER * 0.5, true); fillPath(c, p, b, th.barrierA, true);
    ribbon(b, t, 0, last, hw => hw + RUNOFF, hw => hw + RUNOFF, true); fillPath(c, p, b, th.offroad, true);
    ribbon(b, t, 0, last, hw => hw + KERB, hw => hw + KERB, true); fillPath(c, p, b, th.kerbB, true);
    for (let i = 0; i < last; i += 2) quadStrip(b, t, i, i + 2, hw => hw, hw => hw + KERB);
    for (let i = 0; i < last; i += 2) quadStrip(b, t, i, i + 2, hw => -hw, hw => -hw - KERB);
    fillPath(c, p, b, th.kerbA);
    // Barrier stripes on the inner face of the barrier.
    for (let i = 0; i < last; i += 6) { quadStrip(b, t, i, i + 3, hw => hw + RUNOFF, hw => hw + RUNOFF + BARRIER * 0.5); quadStrip(b, t, i, i + 3, hw => -hw - RUNOFF, hw => -hw - RUNOFF - BARRIER * 0.5); }
    fillPath(c, p, b, th.barrierB);
    ribbon(b, t, 0, last, hw => hw, hw => hw, true); fillPath(c, p, b, th.asphalt, true);
    // Zones with other surfaces.
    for (const z of t.def.surfaces) {
      const color = z.kind === 'snow' ? '#E6EEF5' : z.kind === 'ice' ? '#BFE3F5' : z.kind === 'dirt' ? th.dirt : z.kind === 'gravel' ? '#9A8F80' : th.offroad;
      ribbon(b, t, Math.round(z.from * last), Math.round(z.to * last), hw => hw, hw => hw, false);
      fillPath(c, p, b, color);
      if (z.kind === 'ice') { ribbon(b, t, Math.round(z.from * last), Math.round(z.to * last), hw => hw * 0.9, hw => hw * 0.9, false); fillPath(c, p, b, '#D9F0FF'); }
    }
    // Edge lines and the dashed centre line.
    for (const sgn of [1, -1] as const) {
      for (let i = 0; i < last; i++) {
        t.pointAt(i, sgn * (t.hw[i] - 3), tmp);
        if (i === 0) b.moveTo(tmp.x, tmp.y); else b.lineTo(tmp.x, tmp.y);
      }
      b.close();
      c.drawPath(b.detach(), p.strokePaint(th.asphaltLine, 2, 0.8));
    }
    for (let i = 0; i < last; i += 8) quadStrip(b, t, i, i + 4, () => -1.6, () => 1.6);
    fillPath(c, p, b, th.asphaltLine);
    // Chequered start line across the road.
    const sq = 7;
    const cols = Math.ceil((t.hw[0] * 2) / sq);
    const tx = t.tx[0]; const ty = t.ty[0];
    for (let col = 0; col < cols; col++) {
      for (let row = 0; row < 2; row++) {
        if ((col + row) % 2) continue;
        const l0 = -t.hw[0] + col * sq;
        const pa = { x: 0, y: 0 }; const pb = { x: 0, y: 0 };
        t.pointAt(0, l0, pa); t.pointAt(0, Math.min(l0 + sq, t.hw[0]), pb);
        const o0 = (row - 1) * sq * 0.5; const o1 = o0 + sq * 0.5;
        b.moveTo(pa.x + tx * o0, pa.y + ty * o0).lineTo(pa.x + tx * o1, pa.y + ty * o1).lineTo(pb.x + tx * o1, pb.y + ty * o1).lineTo(pb.x + tx * o0, pb.y + ty * o0).close();
      }
    }
    fillPath(c, p, b, '#FFFFFF');
    // Gantry posts at the start line.
    for (const sgn of [1, -1] as const) { t.pointAt(0, sgn * (t.hw[0] + RUNOFF * 0.5), tmp); p.circle(c, tmp.x, tmp.y, 5, '#E63946'); p.circle(c, tmp.x, tmp.y, 2.5, '#FFFFFF'); }
  }, rect);
  pictureCache.set(t.def.id, pic);
  return pic;
}

/** Centre-line outline for the minimap, in world coordinates, cached per track. */
export function minimapPath(t: TrackGeometry): SkPath {
  const hit = miniCache.get(t.def.id);
  if (hit) return hit;
  const b = Skia.PathBuilder.Make();
  for (let i = 0; i < t.n; i += 2) { if (i === 0) b.moveTo(t.xs[i], t.ys[i]); else b.lineTo(t.xs[i], t.ys[i]); }
  b.close();
  const path = b.detach();
  miniCache.set(t.def.id, path);
  return path;
}

const triB: { b: SkPathBuilder | null } = { b: null };
function tri(c: SkCanvas, p: Painter, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, color: string): void {
  triB.b ??= Skia.PathBuilder.Make();
  triB.b.moveTo(x1, y1).lineTo(x2, y2).lineTo(x3, y3).close();
  c.drawPath(triB.b.detach(), p.fillPaint(color));
}

/** Draw only the scenery inside the visible world rectangle. */
export function drawDecor(c: SkCanvas, p: Painter, items: readonly Decor[], vx0: number, vy0: number, vx1: number, vy1: number, time: number, theme: TrackGeometry['def']['theme']): void {
  for (const d of items) {
    const m = d.size * 1.6;
    if (d.x < vx0 - m || d.x > vx1 + m || d.y < vy0 - m || d.y > vy1 + m) continue;
    const sway = Math.sin(time * 1.4 + d.tone * 9) * 0.8;
    switch (d.kind) {
      case 'tree': p.circle(c, d.x + 4, d.y + 5, d.size, '#000000', 0.28); p.circle(c, d.x + sway, d.y, d.size, d.tone > 0.5 ? '#256F31' : '#2F8040'); p.circle(c, d.x - d.size * 0.18 + sway, d.y - d.size * 0.2, d.size * 0.72, d.tone > 0.5 ? '#2F8A3E' : '#3C9B4A'); p.circle(c, d.x - d.size * 0.32 + sway, d.y - d.size * 0.34, d.size * 0.36, '#6FD07A', 0.75); p.circle(c, d.x + d.size * 0.25 + sway, d.y + d.size * 0.2, d.size * 0.2, '#1E5A29', 0.55); break;
      case 'pine': case 'snowpine': {
        p.circle(c, d.x + 3, d.y + 4, d.size * 0.9, '#000000', 0.2);
        const col = d.kind === 'pine' ? '#1F5C33' : '#2E6B4B';
        tri(c, p, d.x - d.size, d.y + d.size * 0.7, d.x + d.size, d.y + d.size * 0.7, d.x + sway, d.y - d.size, col);
        tri(c, p, d.x - d.size * 0.7, d.y, d.x + d.size * 0.7, d.y, d.x + sway, d.y - d.size * 1.2, d.kind === 'pine' ? '#2A7541' : '#3C8760');
        if (d.kind === 'snowpine') tri(c, p, d.x - d.size * 0.35, d.y - d.size * 0.55, d.x + d.size * 0.35, d.y - d.size * 0.55, d.x + sway, d.y - d.size * 1.2, '#FFFFFF');
        break;
      }
      case 'cactus': p.line(c, d.x, d.y + d.size * 0.7, d.x, d.y - d.size * 0.7, d.size * 0.5, '#4C8F4A'); p.line(c, d.x, d.y, d.x + d.size * 0.6, d.y - d.size * 0.1, d.size * 0.3, '#4C8F4A'); p.line(c, d.x + d.size * 0.6, d.y - d.size * 0.1, d.x + d.size * 0.6, d.y - d.size * 0.6, d.size * 0.3, '#4C8F4A'); break;
      case 'rock': p.circle(c, d.x + 2, d.y + 3, d.size * 0.9, '#000000', 0.2); p.circle(c, d.x, d.y, d.size * 0.85, '#A98A62'); p.circle(c, d.x - d.size * 0.25, d.y - d.size * 0.25, d.size * 0.45, '#C9AA82'); break;
      case 'building': {
        c.save(); c.translate(d.x, d.y); c.rotate((d.rot * 180) / Math.PI, 0, 0);
        p.rect(c, -d.w / 2 + 4, -d.h / 2 + 5, d.w, d.h, '#000000', 0.22);
        p.rect(c, -d.w / 2, -d.h / 2, d.w, d.h, d.tone > 0.66 ? '#9AA3B2' : d.tone > 0.33 ? '#B8A99A' : '#8E9AAB');
        p.rect(c, -d.w / 2 + 3, -d.h / 2 + 3, d.w - 6, d.h - 6, d.tone > 0.5 ? '#C7D0DC' : '#D8C9B8');
        for (let k = 0; k < 3; k++) p.rect(c, -d.w / 2 + 6 + k * (d.w / 3.2), -d.h / 2 + 7, d.w / 6, d.h - 14, '#6B778A', 0.6);
        c.restore();
        break;
      }
      case 'stand': {
        c.save(); c.translate(d.x, d.y); c.rotate((d.rot * 180) / Math.PI, 0, 0);
        p.rect(c, -d.w, -d.h * 0.45, d.w * 2, d.h * 0.9, '#2B2E38');
        for (let k = 0; k < 10; k++) p.circle(c, -d.w + 4 + k * (d.w / 5), (k % 2 ? -1 : 1) * d.h * 0.18, 2.2, k % 3 ? '#E63946' : '#FFD84A');
        c.restore();
        break;
      }
    }
  }
  void theme;
}

/** Index of a surface kind, exported so renderers need not import the table. */
export const surfaceIndex = (kind: string): number => SURFACE_ORDER.indexOf(kind as never);
