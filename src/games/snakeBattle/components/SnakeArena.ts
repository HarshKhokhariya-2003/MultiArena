import { Skia, type SkCanvas } from '@shopify/react-native-skia';
import type { RenderContext } from '../../shared/core/GameTypes';
import type { Painter } from '../../shared/rendering/Painter';
import { Gfx, darken, lighten } from '../../shared/rendering/premium/Gfx';
import { rngFrom } from '../../shared/rendering/premium/Rng';
import { FIELD, FIELD_H, FIELD_W, type SnakeArena } from '../SnakeBattleArenas';

const STARS = Array.from({ length: 46 }, (_, i) => ({ x: (i * 97.3) % 360, y: (i * 53.7 + (i % 5) * 31) % 560, r: 0.6 + (i % 4) * 0.35, ph: i * 1.3 }));

/**
 * Each arena is a themed terrain: mown lawn with a hedge, rippled dunes with ruins, glittering ice with snow drifts, a
 * neon grid, or a nebula with craters. Static structure is cached per arena and quality; twinkles and glows are live.
 */
export function drawSnakeArena(canvas: SkCanvas, p: Painter, g: Gfx, a: SnakeArena, rc: RenderContext): void {
  const q = rc.quality;
  g.cached(canvas, `sn|${a.id}|${q.level}|${rc.height}`, rc.width, rc.height, c => record(c, p, g, a, rc.width, rc.height, q.gradients, q.shadows, q.decorations));
  const t = rc.time;
  if (!q.decorations) return;
  if (a.style === 'neon') {
    if (q.gradients) p.roundRectOutline(canvas, FIELD.left - 1, FIELD.top - 1, FIELD_W + 2, FIELD_H + 2, 6, 9, a.palette.border, 0.1 + 0.08 * Math.sin(t * 3));
    p.roundRectOutline(canvas, FIELD.left - 1, FIELD.top - 1, FIELD_W + 2, FIELD_H + 2, 6, 2.5, a.palette.border, 0.55 + 0.35 * Math.sin(t * 3));
  } else if (a.style === 'space') {
    for (const s of STARS) p.circle(canvas, s.x, s.y, s.r, '#FFFFFF', 0.35 + 0.4 * Math.sin(t * 2 + s.ph));
  } else if (a.style === 'frozen') {
    for (let i = 0; i < 10; i++) p.circle(canvas, FIELD.left + ((i * 71 + Math.sin(t + i) * 8) % FIELD_W), FIELD.top + ((t * 14 + i * 53) % FIELD_H), 1.4, '#FFFFFF', 0.7);
  } else if (a.style === 'garden') {
    for (let i = 0; i < 5; i++) p.circle(canvas, FIELD.left + 24 + i * 66, FIELD.top - 5 + Math.sin(t * 2 + i) * 1.2, 2.6, '#FFE9F0', 0.85);
  }
}

function record(c: SkCanvas, p: Painter, g: Gfx, a: SnakeArena, w: number, h: number, grad: boolean, shadows: boolean, deco: boolean): void {
  const pal = a.palette;
  const rnd = rngFrom(a.id.length * 131 + 7);
  // ---- surroundings ----
  if (grad) {
    c.drawRect(Skia.XYWHRect(-600, -1200, w + 1200, h + 2400), g.radialPaint(w / 2, h / 2, 440, [[0, lighten(pal.bg, 0.16)], [1, darken(pal.bg, 0.5)]]));
  } else p.rect(c, -600, -1200, w + 1200, h + 2400, pal.bg);
  if (deco) {
    if (a.style === 'garden') for (let i = 0; i < 26; i++) { const x = rnd() * w; const y = rnd() * h; if (g && (x > FIELD.left - 16 && x < FIELD.right + 16 && y > FIELD.top - 16 && y < FIELD.bottom + 16)) continue; g.sphere(c, x, y, 9 + rnd() * 9, '#2D8040'); }
    if (a.style === 'desert') for (let i = 0; i < 14; i++) { const x = rnd() * w; const y = rnd() * h; p.roundRect(c, x, y, 28, 7, 3.5, '#9C6B2E', 0.5); p.roundRect(c, x + 2, y + 1, 22, 2.5, 1.2, '#FFFFFF', 0.12); }
    if (a.style === 'frozen') for (let i = 0; i < 16; i++) g.sphere(c, rnd() * w, rnd() * h, 6 + rnd() * 10, '#DDF1FF', 0.5);
    if (a.style === 'space') { c.drawCircle(80, 480, 110, g.radialPaint(80, 480, 110, [[0, '#6B3FD655'], [1, '#6B3FD600']])); c.drawCircle(300, 60, 90, g.radialPaint(300, 60, 90, [[0, '#2AA7D655'], [1, '#2AA7D600']])); }
  }
  // ---- frame ----
  const fx = FIELD.left; const fy = FIELD.top;
  if (shadows) g.dropShadow(c, fx - 9, fy - 9, FIELD_W + 18, FIELD_H + 18, 16, 8, 9, 0.55);
  if (grad) g.vGradRRect(c, fx - 9, fy - 9, FIELD_W + 18, FIELD_H + 18, 16, [[0, lighten(pal.wall, 0.3)], [1, darken(pal.wall, 0.4)]]);
  else p.roundRect(c, fx - 9, fy - 9, FIELD_W + 18, FIELD_H + 18, 16, pal.wall);
  if (a.style === 'garden' && deco) for (let i = 0; i < 70; i++) { const t = i / 70; const per = 2 * (FIELD_W + FIELD_H); const d = t * per; let x: number; let y: number; if (d < FIELD_W) { x = fx + d; y = fy - 5; } else if (d < FIELD_W + FIELD_H) { x = fx + FIELD_W + 5; y = fy + (d - FIELD_W); } else if (d < 2 * FIELD_W + FIELD_H) { x = fx + FIELD_W - (d - FIELD_W - FIELD_H); y = fy + FIELD_H + 5; } else { x = fx - 5; y = fy + FIELD_H - (d - 2 * FIELD_W - FIELD_H); } p.circle(c, x, y, 3.4 + rnd() * 1.4, lighten(pal.wall, 0.25 + rnd() * 0.2), 0.85); }
  p.roundRect(c, fx - 3.5, fy - 3.5, FIELD_W + 7, FIELD_H + 7, 9, pal.border);
  p.roundRectOutline(c, fx - 3.5, fy - 3.5, FIELD_W + 7, FIELD_H + 7, 9, 1.2, '#FFFFFF', 0.35);
  // ---- field ----
  if (grad) g.vGradRRect(c, fx, fy, FIELD_W, FIELD_H, 6, [[0, lighten(pal.field, 0.06)], [1, darken(pal.field, 0.1)]]);
  else p.roundRect(c, fx, fy, FIELD_W, FIELD_H, 6, pal.field);
  c.save();
  c.clipRRect({ rect: Skia.XYWHRect(fx, fy, FIELD_W, FIELD_H), rx: 6, ry: 6 }, 1, true);
  const cell = 20;
  for (let r = 0; r * cell < FIELD_H; r++) for (let k = 0; k * cell < FIELD_W; k++) {
    if ((r + k) % 2 === 0) continue;
    p.rect(c, fx + k * cell, fy + r * cell, cell, cell, pal.field2, a.style === 'neon' || a.style === 'space' ? 1 : 0.85);
  }
  if (a.style === 'garden' && deco) {
    for (let i = 0; i < 160; i++) { const x = fx + rnd() * FIELD_W; const y = fy + rnd() * FIELD_H; p.line(c, x, y, x + (rnd() - 0.5) * 3, y - 3 - rnd() * 3, 1, rnd() > 0.5 ? '#2F7D3C' : '#7FD68A', 0.35); }
    for (let i = 0; i < 12; i++) { const x = fx + rnd() * FIELD_W; const y = fy + rnd() * FIELD_H; p.circle(c, x, y, 1.6, ['#FFFFFF', '#FFD7E4', '#FFF2A8'][i % 3], 0.8); }
  } else if (a.style === 'desert' && deco) {
    for (let i = 0; i < 12; i++) { const y = fy + 10 + i * 27 + (i % 2) * 6; for (let k = 0; k < 8; k++) c.drawArc(Skia.XYWHRect(fx + k * 46 - 10, y, 60, 14), 190, 160, false, p.strokePaint('#B98543', 1.3, 0.3)); }
  } else if (a.style === 'frozen' && deco) {
    for (let i = 0; i < 9; i++) { const x = fx + rnd() * FIELD_W; const y = fy + rnd() * FIELD_H; p.line(c, x, y, x + 20 + rnd() * 20, y + 10 + rnd() * 12, 1, '#FFFFFF', 0.7); p.line(c, x + 12, y + 7, x + 20, y - 8, 0.9, '#FFFFFF', 0.5); }
    if (grad) c.drawRect(Skia.XYWHRect(fx, fy, FIELD_W, FIELD_H), g.radialPaint(fx + FIELD_W * 0.3, fy + FIELD_H * 0.2, FIELD_W, [[0, '#FFFFFF44'], [1, '#FFFFFF00']]));
  } else if (a.style === 'neon') {
    for (let x = fx; x <= FIELD.right; x += cell) p.line(c, x, fy, x, FIELD.bottom, 1, pal.line, 0.7);
    for (let y = fy; y <= FIELD.bottom; y += cell) p.line(c, fx, y, FIELD.right, y, 1, pal.line, 0.7);
    if (grad) c.drawRect(Skia.XYWHRect(fx, fy, FIELD_W, FIELD_H), g.radialPaint(fx + FIELD_W / 2, fy + FIELD_H / 2, FIELD_W * 0.8, [[0, '#7B5CFF22'], [1, '#7B5CFF00']]));
  } else if (a.style === 'space' && deco) {
    for (let i = 0; i < 30; i++) p.circle(c, fx + rnd() * FIELD_W, fy + rnd() * FIELD_H, 0.6 + rnd() * 1.1, '#FFFFFF', 0.2 + rnd() * 0.3);
  }
  c.restore();
  // ---- obstacles: bushes / ruined pillars / ice rocks / asteroids ----
  for (const o of a.obstacles) {
    if (shadows) g.shadow(c, o.x + o.r * 0.25, o.y + o.r * 0.5, o.r * 1.15, o.r * 0.85, 3.5, 0.5);
    if (grad) g.sphere(c, o.x, o.y, o.r, pal.obstacle); else p.circle(c, o.x, o.y, o.r, pal.obstacle);
    if (grad) g.sphere(c, o.x - o.r * 0.12, o.y - o.r * 0.18, o.r * 0.66, pal.obstacleTop, 0.92); else p.circle(c, o.x - o.r * 0.2, o.y - o.r * 0.25, o.r * 0.62, pal.obstacleTop, 0.9);
    if (a.style === 'desert') { p.line(c, o.x - o.r * 0.6, o.y, o.x + o.r * 0.5, o.y - 2, 1.2, darken(pal.obstacle, 0.4), 0.8); p.ring(c, o.x, o.y, o.r, 1.4, '#5E4F3E', 0.7); }
    if (a.style === 'frozen') { p.line(c, o.x - o.r * 0.5, o.y - o.r * 0.3, o.x + o.r * 0.1, o.y + o.r * 0.5, 1.2, '#FFFFFF', 0.8); p.ring(c, o.x, o.y, o.r, 1.4, '#2F6C99', 0.8); }
    if (a.style === 'neon') { if (grad) g.glow(c, o.x, o.y, o.r * 2.4, pal.obstacle, 0.55); p.ring(c, o.x, o.y, o.r + 2, 2, pal.obstacle, 0.8); }
    if (a.style === 'space') { for (const [dx, dy, rr] of [[0.3, 0.2, 0.22], [-0.35, 0.35, 0.16], [0.05, -0.4, 0.13]] as const) { p.circle(c, o.x + o.r * dx, o.y + o.r * dy, o.r * rr, '#3E3850'); p.ring(c, o.x + o.r * dx, o.y + o.r * dy, o.r * rr, 1, '#9C93B5', 0.6); } }
    if (a.style === 'garden') for (let i = 0; i < 6; i++) p.circle(c, o.x + Math.cos(i * 1.05) * o.r * 0.55, o.y + Math.sin(i * 1.05) * o.r * 0.55, 1.6, '#C94A62', 0.9);
  }
}

export function disposeSnakeArena(): void { /* cached pictures live in the renderer's Gfx and are released with it */ }
