import { PaintStyle, Skia, type SkCanvas, type SkPath } from '@shopify/react-native-skia';
import type { Painter } from '../shared/rendering/Painter';
import { darken, lighten, mix, type Gfx } from '../shared/rendering/premium/Gfx';
import { SphereRenderer, type Mat3 } from '../shared/precisionSports/SphereBall';
import { SeededRandom } from '../shared/ai/SeededRandom';
import { buildWalls, moverStates, waterActive } from './GolfPhysics';
import { BALL_R, HOLE_R, type GolfBall, type HoleDef, type Pt, type Shape } from './GolfTypes';
import { SURFACES } from './physics/SurfacePhysics';
import type { CourseTheme } from './courses/CourseRegistry';

export interface GolfLayout { w: number; h: number; s: number; ox: number; oy: number; zoom: number }
/** Fit the whole hole (or a zoomed window around `focus`) into the view. */
export function golfLayout(w: number, h: number, hole: HoleDef, zoom = 1, focus?: Pt): GolfLayout {
  const pad = 14;
  const base = Math.min((w - pad * 2) / hole.width, (h - pad * 2) / hole.height);
  const s = base * zoom;
  let ox = (w - hole.width * s) / 2; let oy = (h - hole.height * s) / 2;
  if (focus && zoom > 1) { ox = w / 2 - focus.x * s; oy = h / 2 - focus.y * s; ox = Math.min(pad, Math.max(w - pad - hole.width * s, ox)); oy = Math.min(pad, Math.max(h - pad - hole.height * s, oy)); }
  return { w, h, s, ox, oy, zoom };
}
export const gx = (l: GolfLayout, x: number) => l.ox + x * l.s;
export const gy = (l: GolfLayout, y: number) => l.oy + y * l.s;
export const toWorld = (l: GolfLayout, px: number, py: number): Pt => ({ x: (px - l.ox) / l.s, y: (py - l.oy) / l.s });

function pathOf(l: GolfLayout, pts: readonly Pt[]): SkPath {
  const b = Skia.PathBuilder.Make();
  pts.forEach((q, i) => (i === 0 ? b.moveTo(gx(l, q.x), gy(l, q.y)) : b.lineTo(gx(l, q.x), gy(l, q.y))));
  b.close(); return b.build();
}
function shapePath(l: GolfLayout, sh: Shape): SkPath {
  const b = Skia.PathBuilder.Make();
  if (sh.t === 'rect') b.addRect(Skia.XYWHRect(gx(l, sh.x), gy(l, sh.y), sh.w * l.s, sh.h * l.s));
  else if (sh.t === 'circle') b.addCircle(gx(l, sh.x), gy(l, sh.y), sh.r * l.s);
  else { sh.pts.forEach((q, i) => (i === 0 ? b.moveTo(gx(l, q.x), gy(l, q.y)) : b.lineTo(gx(l, q.x), gy(l, q.y)))); b.close(); }
  return b.build();
}

/** Everything that never moves: sky, ground, course slab, surfaces, slopes, ramps, water, walls, cup, tee and scenery. Cached. */
export function drawHoleStatic(c: SkCanvas, p: Painter, g: Gfx, l: GolfLayout, h: HoleDef, th: CourseTheme, low: boolean): void {
  const rng = new SeededRandom(h.number * 131 + h.course.length * 17);
  // backdrop
  c.drawRect(Skia.XYWHRect(-600, -1200, l.w + 1200, l.h + 2400), g.linearPaint(0, 0, 0, l.h, [[0, th.sky[0]], [1, th.sky[1]]]));
  scenery(c, p, g, l, h, th, rng, low);
  const slab = 9 * l.s;
  // course thickness + drop shadow
  for (const f of h.footprints) {
    if (f.bridge) continue;
    const path = pathOf(l, f.pts);
    c.save(); c.translate(0, slab * 1.6); c.drawPath(path, g.blurPaint('#000000', 7 * l.s, 0.35)); c.restore();
    c.save(); c.translate(0, slab); const edge = Skia.Paint(); edge.setColor(Skia.Color(darken(th.wall[1], 0.2))); edge.setAntiAlias(true); c.drawPath(path, edge); c.restore();
  }
  // ground
  for (const f of h.footprints) {
    const path = pathOf(l, f.pts);
    const bridge = f.bridge === true; const base = bridge ? SURFACES.wood.look : th.ground;
    c.save(); c.clipPath(path, 1, true);
    let minY = 1e9; let maxY = -1e9; let minX = 1e9; let maxX = -1e9;
    for (const q of f.pts) { minY = Math.min(minY, gy(l, q.y)); maxY = Math.max(maxY, gy(l, q.y)); minX = Math.min(minX, gx(l, q.x)); maxX = Math.max(maxX, gx(l, q.x)); }
    c.drawRect(Skia.XYWHRect(minX, minY, maxX - minX, maxY - minY), g.linearPaint(0, minY, 0, maxY, [[0, base[0]], [1, base[1]]]));
    if (th.grid && !bridge && !low) { for (let gxp = Math.ceil(minX / (20 * l.s)) * 20 * l.s; gxp < maxX; gxp += 20 * l.s) p.line(c, gxp, minY, gxp, maxY, 0.8, th.accent, 0.18); for (let gyp = minY; gyp < maxY; gyp += 20 * l.s) p.line(c, minX, gyp, maxX, gyp, 0.8, th.accent, 0.18); }
    if (!bridge && !low) { // mowing stripes
      const stripe = 22 * l.s; for (let y = minY; y < maxY; y += stripe * 2) c.drawRect(Skia.XYWHRect(minX, y, maxX - minX, stripe), p.fillPaint('#FFFFFF', 0.06));
    }
    c.restore();
    if (f.level === 1) { c.drawPath(path, p.strokePaint(lighten(th.ground[0], 0.35), 2.2 * l.s, 0.9)); }
  }
  // surface regions
  for (const r of h.regions ?? []) {
    const look = r.surface === 'green' ? th.ground : r.surface === 'fast' ? ([lighten(th.ground[0], 0.1), lighten(th.ground[1], 0.06)] as [string, string]) : SURFACES[r.surface].look;
    const path = shapePath(l, r.shape);
    c.save();
    const foot = h.footprints.filter(f => (f.level ?? 0) === (r.level ?? 0));
    if (foot.length) { const clip = Skia.PathBuilder.Make(); for (const f of foot) f.pts.forEach((q, i) => (i === 0 ? clip.moveTo(gx(l, q.x), gy(l, q.y)) : clip.lineTo(gx(l, q.x), gy(l, q.y)))); c.clipPath(clip.build(), 1, true); }
    const fill = Skia.Paint(); fill.setAntiAlias(true); fill.setColor(Skia.Color(look[0])); c.drawPath(path, fill);
    if (r.surface !== 'green' && r.surface !== 'fast') c.drawPath(path, p.strokePaint(look[1], 1.6 * l.s, 0.9));
    if (!low) {
      const b = r.shape.t === 'rect' ? r.shape : r.shape.t === 'circle' ? { x: r.shape.x - r.shape.r, y: r.shape.y - r.shape.r, w: r.shape.r * 2, h: r.shape.r * 2 } : null;
      if (b) {
        const n = Math.min(90, Math.floor((b.w * b.h) / 90));
        for (let i = 0; i < n; i++) {
          const px = gx(l, b.x + rng.next() * b.w); const py = gy(l, b.y + rng.next() * b.h);
          if (r.surface === 'sand') p.circle(c, px, py, 0.9 * l.s + 0.3, look[1], 0.7);
          else if (r.surface === 'ice') p.line(c, px, py, px + 6 * l.s, py - 2 * l.s, 0.8, '#FFFFFF', 0.55);
          else if (r.surface === 'stone') p.rectOutline(c, px, py, 8 * l.s, 5 * l.s, 0.6, look[1], 0.5);
          else if (r.surface === 'wood') p.line(c, gx(l, b.x), py, gx(l, b.x + b.w), py, 0.8, look[1], 0.35);
          else if (r.surface === 'rough') p.line(c, px, py, px + 1.5 * l.s, py - 4 * l.s, 0.9, look[1], 0.8);
          else if (r.surface === 'mud') p.circle(c, px, py, 1.4 * l.s, look[1], 0.7);
        }
      }
    }
    c.restore();
  }
  // slopes: soft arrows
  for (const s of h.slopes ?? []) {
    if (s.shape.t !== 'rect') continue;
    const m = Math.hypot(s.ax, s.ay); if (m < 1) continue;
    const dx = s.ax / m; const dy = s.ay / m; const alpha = Math.min(0.5, 0.18 + m / 260);
    const step = 34;
    for (let y = s.shape.y + step / 2; y < s.shape.y + s.shape.h; y += step) for (let x = s.shape.x + step / 2; x < s.shape.x + s.shape.w; x += step) {
      const cx = gx(l, x); const cy = gy(l, y); const L = 9 * l.s;
      const ex = cx + dx * L; const ey = cy + dy * L; const sx = cx - dx * L; const sy = cy - dy * L;
      p.line(c, sx, sy, ex, ey, 1.6, '#FFFFFF', alpha);
      p.line(c, ex, ey, ex - dx * 4 * l.s - dy * 3 * l.s, ey - dy * 4 * l.s + dx * 3 * l.s, 1.6, '#FFFFFF', alpha);
      p.line(c, ex, ey, ex - dx * 4 * l.s + dy * 3 * l.s, ey - dy * 4 * l.s - dx * 3 * l.s, 1.6, '#FFFFFF', alpha);
    }
  }
  // water
  for (const hz of h.hazards ?? []) {
    const path = shapePath(l, hz.shape);
    const box = hz.shape.t === 'rect' ? hz.shape : hz.shape.t === 'circle' ? { x: hz.shape.x - hz.shape.r, y: hz.shape.y - hz.shape.r, w: hz.shape.r * 2, h: hz.shape.r * 2 } : { x: 0, y: 0, w: h.width, h: h.height };
    c.save(); c.clipPath(path, 1, true);
    c.drawRect(Skia.XYWHRect(gx(l, box.x), gy(l, box.y), box.w * l.s, box.h * l.s), g.linearPaint(0, gy(l, box.y), 0, gy(l, box.y + box.h), [[0, '#4FC3F7'], [1, '#1E88C8']]));
    if (!low) for (let i = 0; i < 12; i++) { const px = gx(l, box.x + rng.next() * box.w); const py = gy(l, box.y + rng.next() * box.h); p.line(c, px, py, px + 12 * l.s, py, 1.2, '#FFFFFF', 0.4); }
    c.restore();
    p.ring(c, 0, 0, 0, 0, '#000000', 0);
    c.drawPath(path, p.strokePaint('#0E5E91', 1.6 * l.s, 0.7));
  }
  // bridges drawn on top of water
  for (const f of h.footprints) if (f.bridge) {
    const path = pathOf(l, f.pts);
    c.save(); c.clipPath(path, 1, true);
    for (const q of f.pts) void q;
    c.drawPath(path, g.linearPaint(0, gy(l, Math.min(...f.pts.map(q => q.y))), 0, gy(l, Math.max(...f.pts.map(q => q.y))), [[0, '#C9955B'], [1, '#A8723A']]));
    const minX = Math.min(...f.pts.map(q => q.x)); const maxX = Math.max(...f.pts.map(q => q.x)); const minY = Math.min(...f.pts.map(q => q.y)); const maxY = Math.max(...f.pts.map(q => q.y));
    const horiz = maxX - minX > maxY - minY;
    for (let t = horiz ? minX : minY; t < (horiz ? maxX : maxY); t += 9) { if (horiz) p.line(c, gx(l, t), gy(l, minY), gx(l, t), gy(l, maxY), 0.9, '#6E4520', 0.6); else p.line(c, gx(l, minX), gy(l, t), gx(l, maxX), gy(l, t), 0.9, '#6E4520', 0.6); }
    c.restore();
  }
  // ramps
  for (const r of h.ramps ?? []) {
    const x = gx(l, r.x); const y = gy(l, r.y); const w = r.w * l.s; const hh = r.h * l.s;
    const up = r.dir;
    const a = r.launch ? ['#E8B04A', '#B97F26'] : ['#D8CBB1', '#A99B80'];
    const grad = g.linearPaint(x + w / 2 - up.x * w / 2, y + hh / 2 - up.y * hh / 2, x + w / 2 + up.x * w / 2, y + hh / 2 + up.y * hh / 2, [[0, a[1]], [1, a[0]]]);
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, y, w, hh), 3, 3), grad);
    p.roundRectOutline(c, x, y, w, hh, 3, 1.4, darken(a[1], 0.35), 0.9);
    for (let k = 1; k < 4; k++) { const f = k / 4; const cx = x + w / 2 + up.x * (f - 0.5) * w; const cy = y + hh / 2 + up.y * (f - 0.5) * hh; const nx = Math.abs(up.y) > 0 ? w * 0.4 : 0; const ny = Math.abs(up.x) > 0 ? hh * 0.4 : 0; p.line(c, cx - nx, cy - ny, cx + nx, cy + ny, 1.2, '#FFFFFF', 0.45); }
  }
  // walls: extruded rim
  const walls = buildWalls(h);
  const rim = Math.max(3.2, 5 * l.s); const lift = 4 * l.s;
  for (const w of walls) {
    const lv = (w.level ?? 0) === 1 ? 2 * l.s : 0;
    const x1 = gx(l, w.a.x); const y1 = gy(l, w.a.y) - lv; const x2 = gx(l, w.b.x); const y2 = gy(l, w.b.y) - lv;
    p.line(c, x1, y1 + lift, x2, y2 + lift, rim, th.wall[1], 1);
    p.line(c, x1, y1, x2, y2, rim, th.wall[0], 1);
    p.line(c, x1, y1 - rim * 0.28, x2, y2 - rim * 0.28, Math.max(1, rim * 0.28), lighten(th.wall[0], 0.4), 0.8);
  }
  for (const m of h.movers ?? []) if (m.t === 'block') {
    const x = gx(l, m.x); const y = gy(l, m.y); const w = m.w * l.s; const hh = m.h * l.s;
    g.dropShadow(c, x, y, w, hh, 2, lift, 3, 0.4);
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, y + lift * 0.6, w, hh), 2.5, 2.5), p.fillPaint(th.wall[1]));
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, y, w, hh), 2.5, 2.5), p.fillPaint(th.wall[0]));
    p.roundRectOutline(c, x, y, w, hh, 2.5, 1, lighten(th.wall[0], 0.4), 0.7);
  }
  // cup + tee
  const hx = gx(l, h.hole.x); const hy = gy(l, h.hole.y) - ((h.holeLevel ?? 0) === 1 ? 2 * l.s : 0);
  p.circle(c, hx, hy, (HOLE_R + 2.2) * l.s, '#00000030');
  c.drawCircle(hx, hy, HOLE_R * l.s, g.radialPaint(hx, hy, HOLE_R * l.s, [[0, '#000000'], [0.7, '#0B0B0B'], [1, '#2B2B2B']]));
  p.ring(c, hx, hy, HOLE_R * l.s, 1.4, '#E8E8E8', 0.8);
  const tx = gx(l, h.start.x); const ty = gy(l, h.start.y);
  p.roundRect(c, tx - 12 * l.s, ty - 8 * l.s, 24 * l.s, 16 * l.s, 4, '#00000026');
  p.roundRect(c, tx - 11 * l.s, ty - 9 * l.s, 22 * l.s, 16 * l.s, 4, th.accent, 0.9);
  p.roundRectOutline(c, tx - 11 * l.s, ty - 9 * l.s, 22 * l.s, 16 * l.s, 4, 1.2, darken(th.accent, 0.35), 0.9);
}

function scenery(c: SkCanvas, p: Painter, g: Gfx, l: GolfLayout, h: HoleDef, th: CourseTheme, rng: SeededRandom, low: boolean): void {
  const n = low ? 10 : 26;
  for (let i = 0; i < n; i++) {
    const side = rng.chance(0.5); const x = side ? rng.range(-60, l.ox * 0.9) : rng.range(gx(l, h.width) + 10, l.w + 60);
    const y = rng.range(10, l.h - 10); const kind = th.decor[rng.int(0, th.decor.length)]; const s = rng.range(0.7, 1.3) * Math.max(0.8, l.s * 1.4);
    decor(c, p, g, kind, x, y, s, th);
  }
  for (const d of h.decor ?? []) decor(c, p, g, d.kind, gx(l, d.x), gy(l, d.y), (d.s ?? 1) * l.s * 1.4, th);
}

export function decor(c: SkCanvas, p: Painter, g: Gfx, kind: string, x: number, y: number, s: number, th: CourseTheme): void {
  g.shadow(c, x + 3 * s, y + 6 * s, 9 * s, 4 * s, 3, 0.25);
  switch (kind) {
    case 'tree': case 'pine': case 'snowpine': {
      const snow = kind === 'snowpine'; p.rect(c, x - 1.5 * s, y, 3 * s, 8 * s, '#6B4423');
      for (let i = 0; i < 3; i++) { const w = (12 - i * 2.5) * s; const yy = y - i * 6 * s; const b = Skia.PathBuilder.Make(); b.moveTo(x - w, yy + 2 * s); b.lineTo(x, yy - 9 * s); b.lineTo(x + w, yy + 2 * s); b.close(); const col = kind === 'tree' ? '#3F9F4A' : snow ? '#2F6F57' : '#2E7D45'; c.drawPath(b.build(), p.fillPaint(i % 2 ? darken(col, 0.1) : col)); if (snow) p.line(c, x - w * 0.6, yy - 1 * s, x + w * 0.2, yy - 6 * s, 2 * s, '#FFFFFF', 0.9); }
      break;
    }
    case 'palm': { p.line(c, x, y + 8 * s, x + 2 * s, y - 8 * s, 3 * s, '#9A6B3A'); for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k - 2) * 0.7; p.line(c, x + 2 * s, y - 8 * s, x + 2 * s + Math.cos(a) * 12 * s, y - 8 * s + Math.sin(a) * 9 * s + 4 * s, 3 * s, k % 2 ? '#2FAE5F' : '#3DC372'); } break; }
    case 'cactus': { p.roundRect(c, x - 2.5 * s, y - 9 * s, 5 * s, 17 * s, 2.5 * s, '#4FA05B'); p.roundRect(c, x - 8 * s, y - 4 * s, 4 * s, 8 * s, 2 * s, '#4FA05B'); p.roundRect(c, x + 4 * s, y - 7 * s, 4 * s, 8 * s, 2 * s, '#4FA05B'); break; }
    case 'rock': case 'snowpile': case 'bones': p.circle(c, x, y, 7 * s, kind === 'snowpile' ? '#FFFFFF' : '#8A8A8F'); p.circle(c, x - 2 * s, y - 2 * s, 4 * s, kind === 'snowpile' ? '#E4F0FA' : '#A5A5AB'); break;
    case 'flower': case 'shell': case 'fern': for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; p.circle(c, x + Math.cos(a) * 3.5 * s, y + Math.sin(a) * 3.5 * s, 2.6 * s, kind === 'fern' ? '#4FAF5A' : th.accent); } p.circle(c, x, y, 2 * s, '#FFE066'); break;
    case 'bush': p.circle(c, x, y, 7 * s, '#3E9E49'); p.circle(c, x + 6 * s, y + 2 * s, 5 * s, '#4DB35A'); p.circle(c, x - 5 * s, y + 2 * s, 5 * s, '#357F3F'); break;
    case 'pillar': case 'statue': p.roundRect(c, x - 5 * s, y - 14 * s, 10 * s, 24 * s, 2 * s, '#8B8473'); p.rect(c, x - 7 * s, y - 16 * s, 14 * s, 4 * s, '#A59E8B'); break;
    case 'brazier': p.roundRect(c, x - 5 * s, y, 10 * s, 8 * s, 2 * s, '#5E5646'); p.circle(c, x, y - 3 * s, 5 * s, '#FF9F2E'); p.circle(c, x, y - 5 * s, 3 * s, '#FFE066'); break;
    case 'tower': case 'sign': case 'wire': p.rect(c, x - 5 * s, y - 20 * s, 10 * s, 30 * s, '#232C66'); for (let k = 0; k < 4; k++) p.rect(c, x - 3 * s, y - 16 * s + k * 7 * s, 6 * s, 2.5 * s, k % 2 ? th.accent : '#FF4FD8', 0.95); break;
    case 'cloud': p.circle(c, x, y, 8 * s, '#FFFFFF', 0.9); p.circle(c, x + 8 * s, y + 2 * s, 6 * s, '#FFFFFF', 0.9); p.circle(c, x - 8 * s, y + 3 * s, 5 * s, '#FFFFFF', 0.9); break;
    case 'crystal': { const b = Skia.PathBuilder.Make(); b.moveTo(x, y - 12 * s); b.lineTo(x + 5 * s, y); b.lineTo(x, y + 6 * s); b.lineTo(x - 5 * s, y); b.close(); c.drawPath(b.build(), p.fillPaint('#9BE7FF', 0.95)); break; }
    default: p.circle(c, x, y, 5 * s, '#FFFFFF', 0.7);
  }
}

// ---------------- dynamic layer ----------------
export interface BallDesign { id: string; name: string; color: string; accent: string; pattern: 'plain' | 'stripe' | 'dots' | 'star' | 'ring' | 'half' }
export const BALL_DESIGNS: readonly BallDesign[] = [
  { id: 'classic', name: 'Classic white', color: '#F4F4F2', accent: '#D8D8D4', pattern: 'plain' },
  { id: 'sun', name: 'Sunburst', color: '#FFC83D', accent: '#FF8A00', pattern: 'ring' },
  { id: 'cherry', name: 'Cherry', color: '#E5384B', accent: '#FFFFFF', pattern: 'dots' },
  { id: 'ocean', name: 'Ocean', color: '#2D9CDB', accent: '#FFFFFF', pattern: 'stripe' },
  { id: 'lime', name: 'Lime', color: '#8BD82F', accent: '#2F7D12', pattern: 'half' },
  { id: 'grape', name: 'Grape', color: '#8E5BD9', accent: '#E9D7FF', pattern: 'star' },
  { id: 'coral', name: 'Coral', color: '#FF7A6B', accent: '#FFE1DC', pattern: 'ring' },
  { id: 'mint', name: 'Mint', color: '#4FD1B5', accent: '#FFFFFF', pattern: 'dots' },
  { id: 'ink', name: 'Midnight', color: '#2C3350', accent: '#7FB6FF', pattern: 'star' },
  { id: 'gold', name: 'Gold', color: '#E7B94A', accent: '#FFF2B8', pattern: 'stripe' },
  { id: 'rose', name: 'Rose', color: '#FF8FB8', accent: '#FFFFFF', pattern: 'half' },
  { id: 'neon', name: 'Neon', color: '#32F0A8', accent: '#0A3D2C', pattern: 'ring' },
];
export const findBall = (id: unknown): BallDesign => BALL_DESIGNS.find(b => b.id === id) ?? BALL_DESIGNS[0];

export interface PutterDesign { id: string; name: string; shaft: string; head: string; grip: string; trim: string }
export const PUTTERS: readonly PutterDesign[] = [
  { id: 'classic', name: 'Classic steel', shaft: '#B9C0C8', head: '#8A939C', grip: '#2B2B2B', trim: '#D93B3B' },
  { id: 'wood', name: 'Hickory', shaft: '#C79A5E', head: '#8A5A2B', grip: '#4A2E15', trim: '#F5D493' },
  { id: 'carbon', name: 'Carbon', shaft: '#2D3137', head: '#1B1E22', grip: '#E5E5E5', trim: '#33C3FF' },
  { id: 'gold', name: 'Gold', shaft: '#E6C25A', head: '#C9992D', grip: '#5B3B12', trim: '#FFF3C2' },
  { id: 'ruby', name: 'Ruby', shaft: '#C94B5C', head: '#8F2535', grip: '#2A1A1A', trim: '#FFD0D6' },
  { id: 'jade', name: 'Jade', shaft: '#5CC59A', head: '#2F8F6B', grip: '#1F2F28', trim: '#D6FFF0' },
];
export const findPutter = (id: unknown): PutterDesign => PUTTERS.find(b => b.id === id) ?? PUTTERS[0];

const IDENT: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

export function drawMovers(c: SkCanvas, p: Painter, g: Gfx, l: GolfLayout, h: HoleDef, th: CourseTheme, t: number): void {
  const lift = 4 * l.s;
  for (const ms of moverStates(h, t)) {
    const m = ms.mover;
    if (m.t === 'windmill') {
      const x = gx(l, m.x); const y = gy(l, m.y);
      g.shadow(c, x + 3, y + lift + 2, 10 * l.s, 10 * l.s, 4, 0.2);
      for (let k = 0; k < m.blades; k++) {
        const a = (ms.angle ?? 0) + (k * Math.PI * 2) / m.blades; const ex = x + Math.cos(a) * m.len * l.s; const ey = y + Math.sin(a) * m.len * l.s;
        p.line(c, x, y + lift * 0.5, ex, ey + lift * 0.5, (m.thick ?? 5) * l.s + 1, th.wall[1], 1);
        p.line(c, x, y, ex, ey, (m.thick ?? 5) * l.s + 1, k % 2 ? th.accent : '#FFFFFF', 1);
        p.line(c, x, y, ex, ey, 1.2, darken(th.accent, 0.3), 0.8);
      }
      p.circle(c, x, y + lift * 0.4, 8 * l.s, th.wall[1]); p.circle(c, x, y, 7 * l.s, th.wall[0]); p.circle(c, x, y, 3 * l.s, lighten(th.wall[0], 0.5));
    } else if (m.t === 'slider') {
      const x = gx(l, (ms.cx ?? 0) - m.w / 2); const y = gy(l, (ms.cy ?? 0) - m.h / 2); const w = m.w * l.s; const hh = m.h * l.s;
      p.line(c, gx(l, m.a.x), gy(l, m.a.y), gx(l, m.b.x), gy(l, m.b.y), 1.4, '#00000030', 1);
      g.dropShadow(c, x, y, w, hh, 3, lift, 3, 0.4);
      c.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, y + lift * 0.6, w, hh), 3, 3), p.fillPaint(th.wall[1]));
      c.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, y, w, hh), 3, 3), p.fillPaint(th.accent));
      p.roundRectOutline(c, x, y, w, hh, 3, 1.2, darken(th.accent, 0.4), 0.9);
    } else if (m.t === 'gate') {
      const x = gx(l, m.x); const y = gy(l, m.y); const w = m.w * l.s; const hh = m.h * l.s;
      if (ms.open) { p.roundRect(c, x, y, 5 * l.s, hh, 2, th.wall[0], 0.9); p.roundRect(c, x + w - 5 * l.s, y, 5 * l.s, hh, 2, th.wall[0], 0.9); p.line(c, x + 5 * l.s, y + hh / 2, x + w - 5 * l.s, y + hh / 2, 1, th.accent, 0.35); }
      else { c.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, y + lift * 0.6, w, hh), 2.5, 2.5), p.fillPaint(th.wall[1])); c.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, y, w, hh), 2.5, 2.5), p.fillPaint(th.accent)); p.roundRectOutline(c, x, y, w, hh, 2.5, 1.2, darken(th.accent, 0.4), 0.9); for (let k = x + 8; k < x + w - 4; k += 14) p.line(c, k, y + 1, k + 5, y + hh - 1, 1.3, '#FFFFFF', 0.5); }
    } else if (m.t === 'bumper') {
      const x = gx(l, m.x); const y = gy(l, m.y); const r = m.r * l.s;
      g.shadow(c, x + 2, y + lift, r, r * 0.55, 3, 0.35);
      c.drawCircle(x, y + lift * 0.7, r, p.fillPaint(darken(th.accent, 0.4)));
      c.drawCircle(x, y, r, g.radialPaint(x - r * 0.3, y - r * 0.3, r * 1.4, [[0, lighten(th.accent, 0.5)], [1, th.accent]]));
      p.ring(c, x, y, r * 0.62, 1.4, '#FFFFFF', 0.7);
    }
  }
}

export function drawWaterActive(c: SkCanvas, p: Painter, l: GolfLayout, h: HoleDef, t: number): void {
  for (const hz of h.hazards ?? []) {
    if (!hz.timed || waterActive(hz, t)) continue;
    // while the water has retracted, planks cover it
    const s = hz.shape; if (s.t !== 'rect') continue;
    const x = gx(l, s.x); const y = gy(l, s.y); const w = s.w * l.s; const hh = s.h * l.s;
    c.drawRect(Skia.XYWHRect(x, y, w, hh), p.fillPaint('#B07E46'));
    for (let k = 0; k < hh; k += 10 * l.s) p.line(c, x, y + k, x + w, y + k, 1, '#6E4520', 0.5);
  }
}

export function drawGolfBall(c: SkCanvas, p: Painter, g: Gfx, sph: SphereRenderer, l: GolfLayout, key: number, b: GolfBall, design: BallDesign, orient: Mat3, alpha = 1, low = false): void {
  const r = BALL_R * l.s; const lift = b.z * l.s * 0.9 + (b.level === 1 ? 2 * l.s : 0);
  const x = gx(l, b.x); const y = gy(l, b.y);
  g.shadow(c, x + 1.5 + b.z * 0.08, y + 2.5, r * (1 + b.z * 0.01), r * 0.6, 2.5, 0.38 * alpha);
  const view = { m: [1, 0, 0, 1] as [number, number, number, number] };
  if (low || !sph.draw(c, key, x, y - lift, r, orient, view, { color: design.color, mode: 1, stripe: false })) {
    c.drawCircle(x, y - lift, r, g.radialPaint(x - r * 0.35, y - lift - r * 0.4, r * 1.6, [[0, lighten(design.color, 0.55)], [0.6, design.color], [1, darken(design.color, 0.3)]], alpha));
  }
  if (design.pattern !== 'plain') {
    c.save(); c.translate(x, y - lift);
    const ac = design.accent; const rr = r * 0.9;
    if (design.pattern === 'ring') p.ring(c, -r * 0.1, -r * 0.05, rr * 0.55, Math.max(1, r * 0.22), ac, 0.85 * alpha);
    else if (design.pattern === 'dots') { for (const [dx, dy] of [[-0.35, -0.25], [0.3, -0.35], [0.05, 0.3], [-0.4, 0.25]]) p.circle(c, dx * rr, dy * rr, r * 0.16, ac, 0.9 * alpha); }
    else if (design.pattern === 'stripe') p.line(c, -rr * 0.7, rr * 0.25, rr * 0.7, -rr * 0.25, Math.max(1, r * 0.3), ac, 0.85 * alpha);
    else if (design.pattern === 'half') { c.save(); c.clipRect(Skia.XYWHRect(-r, 0, r * 2, r), 1, true); c.drawCircle(0, 0, r * 0.92, p.fillPaint(ac, 0.55 * alpha)); c.restore(); }
    else if (design.pattern === 'star') for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 - Math.PI / 2; p.line(c, 0, 0, Math.cos(a) * rr * 0.55, Math.sin(a) * rr * 0.55, Math.max(1, r * 0.18), ac, 0.9 * alpha); }
    c.restore();
  }
  p.circle(c, x - r * 0.35, y - lift - r * 0.4, r * 0.18, '#FFFFFF', 0.7 * alpha);
}
export const IDENTITY_ORIENT = IDENT;

export function drawPutter(c: SkCanvas, p: Painter, g: Gfx, l: GolfLayout, ball: GolfBall, putter: PutterDesign, angle: number, pull: number, alpha = 1): void {
  // The putter sits behind the ball, opposite the shot direction, and draws back with `pull` (0..1).
  const x = gx(l, ball.x); const y = gy(l, ball.y);
  const back = (BALL_R + 3 + pull * 46) * l.s; const dx = Math.cos(angle); const dy = Math.sin(angle);
  c.save(); c.translate(x - dx * back, y - dy * back); c.rotate((angle * 180) / Math.PI, 0, 0);
  const sc = Math.max(0.8, l.s * 1.5); c.scale(sc, sc);
  // shaft leans back (to screen "up" in the putter's local frame)
  g.shadow(c, -4, 6, 20, 5, 3, 0.28 * alpha);
  const shaft = Skia.Paint(); shaft.setAntiAlias(true); shaft.setStyle(PaintStyle.Stroke); shaft.setStrokeWidth(2.6); shaft.setColor(Skia.Color(putter.shaft)); shaft.setAlphaf(alpha);
  c.drawLine(-4, 0, -60, -34, shaft);
  const grip = Skia.Paint(); grip.setAntiAlias(true); grip.setStyle(PaintStyle.Stroke); grip.setStrokeWidth(4.2); grip.setColor(Skia.Color(putter.grip)); grip.setAlphaf(alpha);
  c.drawLine(-44, -24, -66, -37, grip);
  // head: blade facing the ball (+x)
  c.drawRRect(Skia.RRectXY(Skia.XYWHRect(-9, -9, 10, 18), 2.5, 2.5), p.fillPaint(darken(putter.head, 0.25), alpha));
  c.drawRRect(Skia.RRectXY(Skia.XYWHRect(-9, -9.5, 9, 17), 2.5, 2.5), p.fillPaint(putter.head, alpha));
  p.rect(c, -2, -8.5, 2, 16, lighten(putter.head, 0.45), 0.9 * alpha);
  p.rect(c, -6.5, -1, 3, 2, putter.trim, alpha);
  c.restore();
}

export function drawAimGuide(c: SkCanvas, p: Painter, l: GolfLayout, pts: readonly Pt[], power: number, color: string): void {
  if (pts.length < 2) return;
  const b = Skia.PathBuilder.Make(); pts.forEach((q, i) => (i === 0 ? b.moveTo(gx(l, q.x), gy(l, q.y)) : b.lineTo(gx(l, q.x), gy(l, q.y))));
  const dash = Skia.PathEffect.MakeDash([7, 7], 0); const paint = Skia.Paint(); paint.setAntiAlias(true); paint.setStyle(PaintStyle.Stroke); paint.setStrokeWidth(2.4); paint.setColor(Skia.Color(color)); paint.setAlphaf(0.9); if (dash) paint.setPathEffect(dash); paint.setStrokeCap(1);
  c.drawPath(b.build(), paint);
  const e = pts[pts.length - 1]; p.ring(c, gx(l, e.x), gy(l, e.y), BALL_R * l.s, 1.6, color, 0.75);
  void power; void mix;
}

export function drawBurst(c: SkCanvas, p: Painter, x: number, y: number, t: number, color: string): void {
  const k = Math.min(1, t); p.ring(c, x, y, 6 + 26 * k, 3 * (1 - k) + 0.5, color, 1 - k);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; p.circle(c, x + Math.cos(a) * (8 + 22 * k), y + Math.sin(a) * (8 + 22 * k) - 10 * k * (1 - k), 2.4 * (1 - k) + 0.4, color, 1 - k); }
}
