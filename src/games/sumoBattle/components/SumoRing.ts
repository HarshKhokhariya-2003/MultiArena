import { Skia, type SkCanvas } from '@shopify/react-native-skia';
import type { RenderContext } from '../../shared/core/GameTypes';
import type { Painter } from '../../shared/rendering/Painter';
import { Gfx, darken, lighten } from '../../shared/rendering/premium/Gfx';
import { rngFrom } from '../../shared/rendering/premium/Rng';
import type { SumoArena } from '../SumoBattleArenas';
import { CENTRE, SU_H, SU_W } from '../SumoBattleGeometry';

/**
 * A dohyo: a raised wooden platform around a clay ring edged with straw bales, set in a lit hall. The structure is
 * recorded once per arena and quality; only the shrinking sudden-death band and ambient sparkle are live.
 */
export function drawSumoRing(canvas: SkCanvas, p: Painter, g: Gfx, arena: SumoArena, radius: number, baseRadius: number, rc: RenderContext): void {
  const q = rc.quality;
  g.cached(canvas, `su|${arena.id}|${q.level}`, SU_W, SU_H, c => record(c, p, g, arena, baseRadius, q.gradients, q.shadows, q.decorations));
  const pal = arena.palette;
  if (q.decorations && arena.id === 'ice') {
    for (let i = 0; i < 8; i++) p.circle(canvas, 30 + ((i * 97) % 280), 30 + ((i * 151) % 500), 2 + (i % 3), '#FFFFFF', 0.16 + 0.12 * Math.sin(rc.time * 1.4 + i));
  }
  if (radius < baseRadius - 0.5) {
    const { x, y } = CENTRE;
    p.ring(canvas, x, y, (radius + baseRadius + 3) / 2, baseRadius + 3 - radius, darken(pal.ring, 0.55), 0.9);
    p.ring(canvas, x, y, radius, 3.5, pal.accent, 0.95);
  }
}

function record(c: SkCanvas, p: Painter, g: Gfx, arena: SumoArena, R: number, grad: boolean, shadows: boolean, deco: boolean): void {
  const pal = arena.palette;
  const { x, y } = CENTRE;
  const wood = arena.id === 'dojo' || arena.id === 'championship';
  // ---- hall ----
  if (grad) {
    c.drawRect(Skia.XYWHRect(-600, -1200, SU_W + 1200, SU_H + 2400), g.radialPaint(x, y, 480, [[0, lighten(pal.bgTop, 0.12)], [0.55, pal.bgTop], [1, pal.bgBottom]]));
  } else p.rect(c, -600, -1200, SU_W + 1200, SU_H + 2400, pal.bgBottom);
  if (deco) {
    const rnd = rngFrom(arena.id.length * 31 + 5);
    if (wood) for (let i = -8; i < 24; i++) { p.line(c, -40, i * 40, SU_W + 40, i * 40, 1.4, '#000000', 0.22); if (i % 2) p.line(c, 30 + ((i * 53) % 260), i * 40, 30 + ((i * 53) % 260), i * 40 + 40, 1, '#000000', 0.14); }
    else for (let i = 0; i < 26; i++) p.circle(c, rnd() * SU_W, rnd() * SU_H, 6 + rnd() * 22, pal.deco, 0.12 + rnd() * 0.12);
    // lanterns / banners in the corners
    for (const [lx, ly] of [[28, 40], [SU_W - 28, 40], [28, SU_H - 40], [SU_W - 28, SU_H - 40]] as const) {
      if (grad) g.glow(c, lx, ly, 46, pal.accent, 0.32);
      g.vGradRRect(c, lx - 10, ly - 14, 20, 28, 7, [[0, lighten(pal.accent, 0.35)], [1, darken(pal.accent, 0.3)]]);
      p.line(c, lx - 10, ly - 14, lx + 10, ly - 14, 3, '#1B1410'); p.line(c, lx - 10, ly + 14, lx + 10, ly + 14, 3, '#1B1410');
    }
  }
  // ---- raised platform ----
  const half = R + 36;
  if (shadows) g.dropShadow(c, x - half, y - half, half * 2, half * 2, 14, 14, 12, 0.6);
  g.vGradRRect(c, x - half, y - half + 9, half * 2, half * 2, 14, [[0, darken(pal.floor, 0.5)], [1, darken(pal.floor, 0.75)]]); // front lip
  if (grad) g.dGradRRect(c, x - half, y - half, half * 2, half * 2, 14, [[0, lighten(pal.floor, 0.3)], [1, darken(pal.floor, 0.2)]]);
  else p.roundRect(c, x - half, y - half, half * 2, half * 2, 14, pal.floor);
  if (deco) for (let i = 1; i < 8; i++) p.line(c, x - half + 6, y - half + i * (half / 4), x + half - 6, y - half + i * (half / 4), 1, '#000000', 0.12);

  // ---- clay ring ----
  if (shadows) g.shadow(c, x + 2, y + 5, R + 22, R + 20, 6, 0.4);
  p.circle(c, x, y, R + 16, darken(pal.floor, 0.35));
  if (grad) c.drawCircle(x, y, R + 4, g.radialPaint(x - R * 0.2, y - R * 0.25, R * 1.5, [[0, lighten(pal.ring, 0.2)], [0.6, pal.ring], [1, darken(pal.ring, 0.25)]]));
  else p.circle(c, x, y, R + 4, pal.ring);
  if (deco) { // raked-clay texture
    const rnd = rngFrom(99);
    for (let i = 0; i < 70; i++) {
      const a = rnd() * Math.PI * 2; const d = rnd() * R * 0.92; const len = 8 + rnd() * 26; const dir = a + Math.PI / 2 + (rnd() - 0.5) * 0.5;
      const sx = x + Math.cos(a) * d; const sy = y + Math.sin(a) * d;
      p.line(c, sx, sy, sx + Math.cos(dir) * len, sy + Math.sin(dir) * len, 1, i % 2 ? '#000000' : '#FFFFFF', 0.06 + rnd() * 0.06);
    }
  }
  // starting lines (shikiri-sen)
  for (const dy of [-50, 50]) { p.roundRect(c, x - 34, y + dy - 3, 68, 6, 3, '#FFFFFF', 0.92); p.roundRect(c, x - 34, y + dy - 3, 68, 2, 1, '#FFFFFF', 1); }
  p.ring(c, x, y, 5, 2, pal.accent, 0.5);
  // ---- straw-bale boundary ----
  const n = 28;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 360;
    c.drawArc(Skia.XYWHRect(x - (R + 9), y - (R + 9), (R + 9) * 2, (R + 9) * 2), a + 0.8, 360 / n - 1.6, false, p.strokePaint(i % 2 ? '#D9B25C' : '#C09A44', 13, 1));
    c.drawArc(Skia.XYWHRect(x - (R + 12), y - (R + 12), (R + 12) * 2, (R + 12) * 2), a + 0.8, 360 / n - 1.6, false, p.strokePaint('#F3D88A', 3, 0.7));
  }
  p.ring(c, x, y, R + 2.5, 1.5, '#000000', 0.35);
  p.ring(c, x, y, R, 3.5, pal.edge, 0.95);
  for (let i = 0; i < 4; i++) { // rope ties
    const a = (i / 4) * Math.PI * 2 + 0.4;
    p.circle(c, x + Math.cos(a) * (R + 9), y + Math.sin(a) * (R + 9), 3.4, '#6B4A22');
  }
  if (grad) c.drawCircle(x, y, R + 16, g.radialPaint(x - R * 0.4, y - R * 0.46, R * 1.2, [[0, '#FFFFFF22'], [1, '#FFFFFF00']]));
}
