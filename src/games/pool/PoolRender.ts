import { PaintStyle, Skia, type SkCanvas, type SkPath } from '@shopify/react-native-skia';
import { SeededRandom } from '../shared/ai/SeededRandom';
import type { Painter } from '../shared/rendering/Painter';
import { darken, lighten, type Gfx } from '../shared/rendering/premium/Gfx';
import { SphereRenderer, type Mat3, type ViewMap } from '../shared/precisionSports/SphereBall';
import type { CueDesign } from './PoolCues';
import { JAWS, POCKETS, SEGMENTS, type TableTheme } from './PoolTables';
import type { Prediction } from './ShotPredictor';
import { FOOT_X, HEAD_X, TABLE, type BallBody } from './PoolTypes';

const { L, W, R } = TABLE;
export const FRAME = 175;       // wood frame width outside the cushion nose line
const RUBBER = 58;              // cushion depth
const INNER = 62;               // felt extends under the cushions to here

/** Logical (mm) → screen mapping. The table is drawn long-side vertical; the head (cue-ball) end sits at the bottom. */
export interface PoolLayout { w: number; h: number; s: number; cx: number; cy: number; fx: number; fy: number }

export function makeLayout(w: number, h: number, zoom = 1, focus?: { x: number; y: number }): PoolLayout {
  const s0 = Math.min(w / (W + FRAME * 2), h / (L + FRAME * 2));
  const s = s0 * zoom;
  if (zoom <= 1 || !focus) return { w, h, s, cx: w / 2, cy: h / 2, fx: L / 2, fy: W / 2 };
  return { w, h, s, cx: w / 2, cy: h * 0.5, fx: focus.x, fy: focus.y };
}
export const toScreen = (l: PoolLayout, x: number, y: number): { x: number; y: number } => ({ x: l.cx - (y - l.fy) * l.s, y: l.cy - (x - l.fx) * l.s });
export const toLogical = (l: PoolLayout, sx: number, sy: number): { x: number; y: number } => ({ x: l.fx - (sy - l.cy) / l.s, y: l.fy - (sx - l.cx) / l.s });
/** Linear world→screen map for ball orientation (unit scale). */
export const VIEW_MAP: ViewMap = { m: [0, -1, -1, 0] };
const layoutKey = (l: PoolLayout): string => `${Math.round(l.w)}x${Math.round(l.h)}|${l.s.toFixed(4)}|${l.cx.toFixed(1)},${l.cy.toFixed(1)}|${l.fx.toFixed(0)},${l.fy.toFixed(0)}`;

function poly(pts: Array<[number, number]>): SkPath {
  const b = Skia.PathBuilder.Make();
  pts.forEach(([x, y], i) => (i === 0 ? b.moveTo(x, y) : b.lineTo(x, y)));
  b.close();
  return b.build();
}

/** Everything that never changes during play, recorded once into a cached picture. */
export function drawTable(c: SkCanvas, p: Painter, g: Gfx, l: PoolLayout, t: TableTheme, low: boolean): void {
  g.cached(c, `pool-table|${t.id}|${layoutKey(l)}|${low}`, l.w, l.h, cc => {
    // environment
    cc.drawRect(Skia.XYWHRect(0, 0, l.w, l.h), g.linearPaint(0, 0, 0, l.h, [[0, t.floor[0]], [1, t.floor[1]]]));
    if (!low) {
      cc.drawCircle(l.w / 2, l.h * 0.46, Math.max(l.w, l.h) * 0.8, g.radialPaint(l.w / 2, l.h * 0.46, Math.max(l.w, l.h) * 0.8, [[0, t.light], [0.55, `${t.light}00`], [1, '#00000000']], 0.28));
      const rng = new SeededRandom(7);
      for (let i = 0; i < 90; i++) { const y = rng.next() * l.h; cc.drawRect(Skia.XYWHRect(0, y, l.w, 1 + rng.next() * 2), p.fillPaint(rng.next() < 0.5 ? '#000000' : '#FFFFFF', 0.03)); }
    }
    cc.save();
    cc.concat([0, -l.s, l.cx + l.fy * l.s, -l.s, 0, l.cy + l.fx * l.s, 0, 0, 1]);
    // soft table shadow on the floor
    if (!low) g.dropShadow(cc, -FRAME, -FRAME, L + FRAME * 2, W + FRAME * 2, 70, 40, 60, 0.5);
    // wooden frame
    const frame = Skia.RRectXY(Skia.XYWHRect(-FRAME, -FRAME, L + FRAME * 2, W + FRAME * 2), 72, 72);
    cc.drawRRect(frame, g.linearPaint(0, -FRAME, 0, W + FRAME, [[0, lighten(t.frame[0], 0.18)], [0.3, t.frame[0]], [0.75, t.frame[1]], [1, darken(t.frame[1], 0.3)]]));
    cc.drawRRect(frame, p.strokePaint(t.frameEdge, 7));
    if (!low) {
      const rng = new SeededRandom(31);
      for (let i = 0; i < 60; i++) {
        const y = -FRAME + 14 + rng.next() * (W + FRAME * 2 - 28);
        cc.drawRect(Skia.XYWHRect(-FRAME + 30, y, L + FRAME * 2 - 60, 1.4 + rng.next() * 2.5), p.fillPaint(rng.next() < 0.55 ? darken(t.frame[1], 0.35) : lighten(t.frame[0], 0.3), 0.1));
      }
      cc.drawRRect(Skia.RRectXY(Skia.XYWHRect(-FRAME + 10, -FRAME + 10, L + FRAME * 2 - 20, W + FRAME * 2 - 20), 62, 62), p.strokePaint('#FFFFFF', 3, 0.14));
    }
    // brass trim around the cushions
    cc.drawRRect(Skia.RRectXY(Skia.XYWHRect(-INNER - 12, -INNER - 12, L + (INNER + 12) * 2, W + (INNER + 12) * 2), 28, 28), p.strokePaint(t.accent, 6, 0.9));
    // felt
    const feltRect = Skia.RRectXY(Skia.XYWHRect(-INNER, -INNER, L + INNER * 2, W + INNER * 2), 22, 22);
    cc.drawRRect(feltRect, g.radialPaint(L / 2, W / 2 - 80, L * 0.62, [[0, t.felt[0]], [1, t.felt[1]]]));
    if (!low) {
      const rng = new SeededRandom(99);
      for (let i = 0; i < 1500; i++) cc.drawRect(Skia.XYWHRect(rng.range(-INNER, L + INNER), rng.range(-INNER, W + INNER), 2.2, 2.2), p.fillPaint(rng.next() < 0.5 ? t.feltLine : lighten(t.felt[0], 0.3), 0.1));
      // overhead lamp: a soft pool of light over the middle of the cloth
      cc.drawCircle(L / 2, W / 2, 1100, g.radialPaint(L / 2, W / 2, 1100, [[0, '#FFFFFF'], [1, '#FFFFFF00']], 0.1));
    }
    // spots and the head string
    cc.drawCircle(FOOT_X, W / 2, 6, p.fillPaint(t.diamond, 0.45));
    cc.drawCircle(HEAD_X, W / 2, 6, p.fillPaint(t.diamond, 0.45));
    cc.drawLine(HEAD_X, 0, HEAD_X, W, p.strokePaint(t.diamond, 2.5, 0.14));
    // pockets (under the cushion tips)
    for (const k of POCKETS) {
      const r = k.corner ? 74 : 66;
      cc.drawCircle(k.x, k.y, r + 12, p.fillPaint(darken(t.frame[1], 0.2)));
      cc.drawCircle(k.x, k.y, r + 12, p.strokePaint(t.accent, 5, 0.85));
      cc.drawCircle(k.x, k.y, r, g.radialPaint(k.x, k.y, r, [[0, '#000000'], [0.7, t.pocket], [1, '#1A1A1A']]));
      if (!low) cc.drawCircle(k.x, k.y, r, p.strokePaint('#000000', 14, 0.5));
    }
    // cushions, built from the same segments and jaws the physics uses
    for (const sgm of SEGMENTS) {
      const tx = (sgm.bx - sgm.ax) / Math.hypot(sgm.bx - sgm.ax, sgm.by - sgm.ay); const ty = (sgm.by - sgm.ay) / Math.hypot(sgm.bx - sgm.ax, sgm.by - sgm.ay);
      const out = (px: number, py: number, d: number, bevel: number, dir: number): [number, number] => [px - sgm.nx * d + tx * bevel * dir, py - sgm.ny * d + ty * bevel * dir];
      const isCorner = (px: number, py: number) => (px < 100 || px > L - 100) && (py < 100 || py > W - 100);
      const bevA = isCorner(sgm.ax, sgm.ay) ? RUBBER + 6 : 34; const bevB = isCorner(sgm.bx, sgm.by) ? RUBBER + 6 : 34;
      const shape = poly([[sgm.ax, sgm.ay], [sgm.bx, sgm.by], out(sgm.bx, sgm.by, RUBBER, bevB, 1), out(sgm.ax, sgm.ay, RUBBER, bevA, -1)]);
      cc.drawPath(shape, g.linearPaint(sgm.ax, sgm.ay, sgm.ax - sgm.nx * RUBBER, sgm.ay - sgm.ny * RUBBER, [[0, lighten(t.rail[0], 0.2)], [0.25, t.rail[0]], [1, t.rail[1]]]));
      cc.drawLine(sgm.ax, sgm.ay, sgm.bx, sgm.by, p.strokePaint(lighten(t.rail[0], 0.45), 3, 0.7));
      cc.drawLine(sgm.ax - sgm.nx * 9, sgm.ay - sgm.ny * 9, sgm.bx - sgm.nx * 9, sgm.by - sgm.ny * 9, p.strokePaint('#000000', 4, 0.18));
    }
    for (const j of JAWS) { cc.drawCircle(j.x, j.y, j.r, p.fillPaint(t.rail[0])); cc.drawCircle(j.x - 2, j.y - 2, j.r * 0.55, p.fillPaint(lighten(t.rail[0], 0.4), 0.55)); }
    // diamond sights on the wooden rail
    const d = (x: number, y: number) => {
      cc.save(); cc.translate(x, y); cc.rotate(45, 0, 0);
      cc.drawRect(Skia.XYWHRect(-10, -10, 20, 20), p.fillPaint(t.diamond, 0.95)); cc.drawRect(Skia.XYWHRect(-10, -10, 20, 20), p.strokePaint(darken(t.diamond, 0.5), 1.5, 0.6));
      cc.restore();
    };
    const railMid = INNER + (FRAME - INNER) / 2;
    for (const k of [1, 2, 3, 5, 6, 7]) { d((L * k) / 8, -railMid); d((L * k) / 8, W + railMid); }
    for (const k of [1, 2, 3]) { d(-railMid, (W * k) / 4); d(L + railMid, (W * k) / 4); }
    cc.restore();
  });
}

// ---------- balls ----------
export const BALL_COLORS: Record<number, string> = {
  0: '#F7F4EA', 1: '#F2C21B', 2: '#1B56C4', 3: '#D8302B', 4: '#5A2D8C', 5: '#EC7A1B', 6: '#17894A', 7: '#8B2A2A', 8: '#101010',
  9: '#F2C21B', 10: '#1B56C4', 11: '#D8302B', 12: '#5A2D8C', 13: '#EC7A1B', 14: '#17894A', 15: '#8B2A2A',
};

export interface BallDrawState { orient: Mat3 }

export function drawBall(c: SkCanvas, p: Painter, g: Gfx, sp: SphereRenderer, b: BallBody, o: Mat3, l: PoolLayout, low: boolean, scale = 1, alpha = 1, at?: { x: number; y: number }): void {
  const pos = at ?? toScreen(l, b.x, b.y);
  const r = R * l.s * scale;
  if (!low) g.shadow(c, pos.x + r * 0.16, pos.y + r * 0.2, r * 1.02, r * 0.9, r * 0.35, 0.42 * alpha);
  else c.drawCircle(pos.x + r * 0.12, pos.y + r * 0.15, r, p.fillPaint('#000000', 0.25 * alpha));
  const color = BALL_COLORS[b.id] ?? '#CCCCCC';
  const mode = b.id === 0 ? 2 : 0;
  const drawn = sp.draw(c, b.id, pos.x, pos.y, r, o, VIEW_MAP, { color, mode: mode as 0 | 2, stripe: b.id >= 9 });
  if (!drawn) g.sphere(c, pos.x, pos.y, r, color);
  if (b.id === 0) return;
  // number discs: the same two patches the shader paints white, transformed by the ball's current orientation
  const frames: Array<{ n: [number, number, number]; r: [number, number, number]; u: [number, number, number] }> = [
    { n: [0, 0, 1], r: [1, 0, 0], u: [0, -1, 0] }, { n: [0, 0, -1], r: [1, 0, 0], u: [0, 1, 0] },
  ];
  const label = String(b.id);
  for (const f of frames) {
    const w = (v: [number, number, number]): [number, number, number] => [o[0] * v[0] + o[1] * v[1] + o[2] * v[2], o[3] * v[0] + o[4] * v[1] + o[5] * v[2], o[6] * v[0] + o[7] * v[1] + o[8] * v[2]];
    const wn = w(f.n);
    // viewer is on +z of the screen frame; the world z axis points to the viewer.
    if (wn[2] < 0.18) continue;
    const wr = w(f.r); const wu = w(f.u);
    // world → screen linear map (VIEW_MAP): sx = -wy, sy = -wx
    const S = (v: [number, number, number]): [number, number] => [-v[1], -v[0]];
    const sn = S(wn); const sr = S(wr); const su = S(wu);
    const k = r / 40;
    c.save();
    c.concat([sr[0] * k, su[0] * k, pos.x + sn[0] * r, sr[1] * k, su[1] * k, pos.y + sn[1] * r, 0, 0, 1]);
    const fade = Math.min(1, (wn[2] - 0.18) / 0.25) * alpha;
    const pr = 40 * 0.4;
    c.drawCircle(0, 0, pr * 0.9, p.fillPaint('#F6F1E4', 0));
    p.text(c, label, 0, 40 * 0.2, label.length > 1 ? 21 : 26, '#16110C', 'center', fade);
    c.restore();
  }
}

// ---------- cue, guides ----------
export function drawCue(c: SkCanvas, p: Painter, g: Gfx, cue: CueDesign, l: PoolLayout, ball: BallBody, aimAngle: number, pullMm: number, alpha = 1): void {
  const pos = toScreen(l, ball.x, ball.y);
  const s = l.s;
  // screen direction of the aim vector
  const dx = Math.cos(aimAngle); const dy = Math.sin(aimAngle);
  const ang = (Math.atan2(-dx, -dy) * 180) / Math.PI;
  c.save();
  c.translate(pos.x, pos.y);
  c.rotate(ang, 0, 0);
  c.scale(s, s);
  // local x axis = direction of the aim; the cue extends back along -x
  const tipX = -(R + 14 + pullMm);
  const seg = (x0: number, x1: number, h0: number, h1: number, base: string, dark: string, shade = 0.35) => {
    const path = poly([[x0, -h0 / 2], [x1, -h1 / 2], [x1, h1 / 2], [x0, h0 / 2]]);
    const hh = Math.max(h0, h1) / 2;
    c.drawPath(path, g.linearPaint(0, -hh, 0, hh, [[0, lighten(base, shade)], [0.35, base], [1, dark]], alpha));
  };
  // soft cast shadow
  if (alpha > 0.2) { c.save(); c.translate(7, 9); seg(tipX - 1400, tipX, 26, 8, '#000000', '#000000', 0); c.restore(); }
  let x = tipX;
  const tip = (-1) * 8; seg(x + tip, x, 9, 9.4, cue.tip, darken(cue.tip, 0.4), 0.4); x += tip;
  seg(x - 24, x, 9.6, 9.6, '#F4F1E8', '#BDB7A8'); x -= 24;
  seg(x - 720, x, 12.6, 9.6, cue.shaft[0], cue.shaft[1], 0.3); x -= 720;
  seg(x - 12, x, 13, 13, cue.ring, darken(cue.ring, 0.45), 0.5); x -= 12;
  const buttLen = 560;
  seg(x - buttLen, x, 24, 13, cue.butt[0], cue.butt[1], 0.35);
  // inlays: three diamond-shaped marks and a thin stripe
  for (let i = 0; i < 3; i++) {
    const ix = x - 90 - i * 70;
    c.drawPath(poly([[ix, 0], [ix - 18, -4.5], [ix - 36, 0], [ix - 18, 4.5]]), p.fillPaint(cue.inlay, 0.95 * alpha));
  }
  c.drawLine(x - 10, 0, x - buttLen + 150, 0, p.strokePaint(cue.inlay, 1.6, 0.5 * alpha));
  x -= buttLen;
  seg(x - 260, x, 25, 24, cue.grip, lighten(cue.grip, 0.25), 0.12);
  for (let i = 0; i < 12; i++) c.drawLine(x - 12 - i * 20, -12, x - 12 - i * 20 - 14, 12, p.strokePaint(lighten(cue.grip, 0.3), 1.2, 0.22 * alpha));
  x -= 260;
  seg(x - 36, x, 26, 27, cue.ring, darken(cue.ring, 0.5), 0.45);
  c.restore();
}

export function drawGuide(c: SkCanvas, p: Painter, l: PoolLayout, pr: Prediction, cueBall: BallBody, color = '#FFFFFF'): void {
  const path = (pts: Array<{ x: number; y: number }>, width: number, alpha: number, dashed: boolean) => {
    if (pts.length < 2) return;
    const b = Skia.PathBuilder.Make();
    pts.forEach((q, i) => { const sp = toScreen(l, q.x, q.y); if (i === 0) b.moveTo(sp.x, sp.y); else b.lineTo(sp.x, sp.y); });
    const paint = p.strokePaint(color, width, alpha);
    c.drawPath(b.build(), paint);
    void dashed;
  };
  const start = [{ x: cueBall.x, y: cueBall.y }, ...pr.cuePath.slice(1)];
  path(start, 2.2, 0.8, false);
  if (pr.contact) {
    const q = toScreen(l, pr.contact.x, pr.contact.y);
    c.drawCircle(q.x, q.y, R * l.s, p.strokePaint(color, 2, 0.9));
    path(pr.objectPath, 2.4, 0.85, false);
    path(pr.cueAfter, 1.8, 0.45, false);
  } else if (pr.cushion) {
    const q = toScreen(l, pr.cushion.x, pr.cushion.y);
    c.drawCircle(q.x, q.y, R * l.s * 0.5, p.strokePaint(color, 2, 0.6));
  }
}

export function drawPlacementZone(c: SkCanvas, p: Painter, l: PoolLayout, zone: 'any' | 'head', valid: boolean, at: { x: number; y: number }): void {
  if (zone === 'head') {
    const a = toScreen(l, HEAD_X, 0); const b = toScreen(l, HEAD_X, W);
    c.drawLine(a.x, a.y, b.x, b.y, p.strokePaint('#FFFFFF', 2, 0.6));
  }
  const q = toScreen(l, at.x, at.y);
  c.drawCircle(q.x, q.y, R * l.s * 1.25, p.strokePaint(valid ? '#48E08A' : '#FF5A4D', 3, 0.95));
  c.drawCircle(q.x, q.y, R * l.s * 1.25, p.fillPaint(valid ? '#48E08A' : '#FF5A4D', 0.15));
}

export function newPaintStyle(): number { return PaintStyle.Stroke; }
