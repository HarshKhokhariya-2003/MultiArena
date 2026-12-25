import { createPicture, Skia, type SkCanvas, type SkPicture } from '@shopify/react-native-skia';
import { Gfx } from '../../shared/rendering/premium/Gfx';
import type { Painter } from '../../shared/rendering/Painter';
import { PEN_H, PEN_W, WORLD } from '../PenaltyShootoutConfig';
import { PROJECTION } from '../PenaltyShootoutPhysics';
import { themeOf, type StadiumTheme } from '../PenaltyShootoutStadiums';

const cache = new Map<string, SkPicture>();
const gfx = new Gfx();
const pt = { x: 0, y: 0, scale: 0, depth: 0 };
const pt2 = { x: 0, y: 0, scale: 0, depth: 0 };

export function lerpColor(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16); const pb = parseInt(b.slice(1), 16);
  const ch = (s: number): number => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
}

const rngOf = (seed: number): (() => number) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

const groundY = (z: number): number => PROJECTION.project(0, 0, z, pt).y;
const lineP = (c: SkCanvas, p: Painter, x1: number, z1: number, x2: number, z2: number, w: number, color: string, a = 1): void => {
  PROJECTION.project(x1, 0, z1, pt); PROJECTION.project(x2, 0, z2, pt2);
  p.line(c, pt.x, pt.y, pt2.x, pt2.y, w, color, a);
};

function drawStands(c: SkCanvas, p: Painter, th: StadiumTheme, top: number, bottom: number, rnd: () => number, detail: boolean): void {
  const h = bottom - top;
  const rows = Math.max(4, Math.round(h / 12));
  for (let r = 0; r < rows; r++) {
    const y = top + (r * h) / rows;
    p.rect(c, 0, y, PEN_W, h / rows + 1, lerpColor(th.stand, th.standLight, r / rows));
    if (!detail) continue;
    const step = 6 + r * 0.35;
    for (let x = rnd() * step; x < PEN_W; x += step) {
      const col = th.crowd[Math.floor(rnd() * th.crowd.length)];
      p.circle(c, x, y + h / rows * 0.55, 2.2 + r * 0.12, col, 0.9);
      p.circle(c, x, y + h / rows * 0.55 - 3.4 - r * 0.1, 1.5 + r * 0.08, '#F2C29B', 0.85);
    }
  }
}

/** Everything that never moves: sky, stands, advertising boards, striped pitch with its markings and the stadium dressing. Recorded once per stadium. */
export function stadiumPicture(p: Painter, id: string, detail: boolean): SkPicture {
  const key = `${id}|${detail ? 1 : 0}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const th = themeOf(id);
  const rnd = rngOf(id.length * 7919 + id.charCodeAt(0));
  const boardsZ = WORLD.goalZ + 4.5;
  const boardsY = groundY(boardsZ);
  const pic = createPicture(c => {
    // Sky in soft bands.
    const bands = detail ? 14 : 5;
    for (let i = 0; i < bands; i++) p.rect(c, 0, (i * boardsY) / bands, PEN_W, boardsY / bands + 1, lerpColor(th.skyTop, th.skyBottom, i / (bands - 1)));
    if (th.deco === 'dunes') {
      for (let i = 0; i < 3; i++) { p.circle(c, 60 + i * 130, 76 + i * 6, 70 + i * 12, lerpColor(th.skyBottom, '#D9A15A', 0.6 + i * 0.1), 0.9); }
      p.circle(c, 286, 36, 22, '#FFF2B0', 0.9);
    }
    if (th.deco === 'snowfall') for (let i = 0; i < 6; i++) p.circle(c, 30 + i * 62, 90 + (i % 3) * 8, 52, '#F5FAFF', 0.7);
    drawStands(c, p, th, 26, boardsY - 22, rnd, detail);
    // Roof / upper edge of the stand.
    p.rect(c, 0, 20, PEN_W, 8, lerpColor(th.stand, '#000000', 0.35));
    if (th.lights) {
      for (const x of [34, 326]) {
        p.rect(c, x - 2, 0, 4, 40, '#12162B');
        p.roundRect(c, x - 16, 0, 32, 14, 3, '#2A3158');
        for (let i = 0; i < 4; i++) p.circle(c, x - 10 + i * 6.5, 7, 2.4, '#FFFBE0');
        p.circle(c, x, 8, 26, '#FFF6C0', 0.12);
      }
    }
    if (th.deco === 'graffiti') {
      p.rect(c, 0, boardsY - 70, PEN_W, 40, '#6A5A52', 0.55);
      const cols = ['#FF3DA1', '#39FF88', '#FFD84A', '#6EC6FF'];
      for (let i = 0; i < 7; i++) { p.roundRect(c, 14 + i * 50, boardsY - 64 + (i % 2) * 8, 38, 14, 7, cols[i % 4], 0.8); p.circle(c, 33 + i * 50, boardsY - 46 + (i % 3) * 3, 5, cols[(i + 2) % 4], 0.7); }
    }
    // Advertising boards (generic, made-up words only).
    p.rect(c, 0, boardsY - 22, PEN_W, 22, lerpColor(th.stand, '#000000', 0.45));
    const words = ['ARENA', 'PLAY', 'GOAL', 'STRIKE', 'CUP', 'FIELD'];
    for (let i = 0; i < 6; i++) {
      const bx = i * 60;
      p.rect(c, bx + 1, boardsY - 20, 58, 18, i % 2 ? '#1C2442' : '#E6EDF7');
      p.text(c, words[i], bx + 30, boardsY - 7, 10, i % 2 ? '#FFD84A' : '#1C2442', 'center');
    }
    // Pitch: perspective bands.
    const bandsZ = [-4, -1.5, 0.5, 2.5, 4.5, 6.5, 8.5, 10.5, 12.5, 14.5, 16.5, 18.5];
    p.rect(c, 0, boardsY, PEN_W, PEN_H - boardsY, th.pitchA);
    for (let i = 0; i < bandsZ.length - 1; i++) {
      if (i % 2 === 0) continue;
      const y0 = groundY(Math.min(bandsZ[i + 1], boardsZ)); const y1 = Math.min(PEN_H, groundY(bandsZ[i]));
      if (y1 > y0) p.rect(c, 0, y0, PEN_W, y1 - y0, th.pitchB);
    }
    if (th.deco === 'snowfall' || th.deco === 'dunes') {
      for (let i = 0; i < 40; i++) p.circle(c, rnd() * PEN_W, boardsY + rnd() * (PEN_H - boardsY), 1 + rnd() * 3, '#FFFFFF', th.deco === 'snowfall' ? 0.5 : 0.12);
    }
    // Markings: goal line, goal area, penalty spot (all drawn with the same camera as the ball).
    const G = WORLD.goalZ; const ga = WORLD.halfGoal + 5.5;
    lineP(c, p, -60, G, 60, G, 2.4, th.line, 0.95);
    lineP(c, p, -ga, G, -ga, G - 5.5, 2, th.line, 0.95);
    lineP(c, p, ga, G, ga, G - 5.5, 2, th.line, 0.95);
    lineP(c, p, -ga, G - 5.5, ga, G - 5.5, 2, th.line, 0.95);
    lineP(c, p, -20.16, G, -20.16, G - 16.5, 2, th.line, 0.85);
    lineP(c, p, 20.16, G, 20.16, G - 16.5, 2, th.line, 0.85);
    PROJECTION.project(0, 0, WORLD.spotZ, pt);
    c.save();
    c.translate(pt.x, pt.y); c.scale(1, 0.32);
    p.circle(c, 0, 0, pt.scale * 0.2, th.line, 0.85);
    c.restore();
    if (detail) {
      // Lighting: crowd falls into shade toward the top, the pitch is brightest near the goal and darkens toward the camera, with floodlight pools and grass grain.
      c.drawRect(Skia.XYWHRect(0, 0, PEN_W, boardsY - 22), gfx.linearPaint(0, 0, 0, boardsY - 22, [[0, '#000000A0'], [0.55, '#00000030'], [1, '#00000000']]));
      c.drawRect(Skia.XYWHRect(0, boardsY, PEN_W, PEN_H - boardsY), gfx.linearPaint(0, boardsY, 0, PEN_H, [[0, '#FFFFFF1A'], [0.4, '#FFFFFF00'], [1, '#00000066']]));
      c.drawRect(Skia.XYWHRect(0, boardsY, PEN_W, PEN_H - boardsY), gfx.radialPaint(PEN_W / 2, boardsY + 60, 260, [[0, '#FFFFFF22'], [1, '#FFFFFF00']]));
      for (let i = 0; i < 260; i++) { const gx = rnd() * PEN_W; const gy = boardsY + 4 + rnd() * (PEN_H - boardsY - 4); const gl = 2 + ((gy - boardsY) / (PEN_H - boardsY)) * 5; p.line(c, gx, gy, gx + (rnd() - 0.5) * 2, gy - gl, 0.8, rnd() > 0.5 ? '#FFFFFF' : '#000000', 0.07); }
      c.drawRect(Skia.XYWHRect(0, boardsY - 22, PEN_W, 5), gfx.linearPaint(0, boardsY - 22, 0, boardsY - 17, [[0, '#00000066'], [1, '#00000000']]));
    }
    // Soft vignette at the bottom of the screen where the controls sit.
    p.rect(c, 0, PEN_H - 90, PEN_W, 90, '#000000', 0.08);
  }, Skia.XYWHRect(0, 0, PEN_W, PEN_H));
  cache.set(key, pic);
  return pic;
}

export function clearStadiumCache(): void { cache.clear(); }
