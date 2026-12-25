import { Skia, type SkCanvas } from '@shopify/react-native-skia';
import type { RenderContext } from '../../shared/core/GameTypes';
import type { Painter } from '../../shared/rendering/Painter';
import { Gfx, darken, lighten } from '../../shared/rendering/premium/Gfx';
import { rngFrom } from '../../shared/rendering/premium/Rng';
import type { SwordArena } from '../SwordDuelArenas';
import { FLOOR, SD_H, SD_W } from '../SwordDuelGeometry';

/**
 * The duelling floor: a raised stone or timber platform with a bevelled trim, mortar joints and wear, lit by braziers,
 * in front of an arena-specific backdrop. The structure is cached per arena and quality; flames flicker live.
 */
export function drawDuelFloor(canvas: SkCanvas, p: Painter, g: Gfx, arena: SwordArena, rc: RenderContext): void {
  const q = rc.quality;
  g.cached(canvas, `sd|${arena.id}|${q.level}`, SD_W, SD_H, c => record(c, p, g, arena, q.gradients, q.shadows, q.decorations));
  const pal = arena.palette;
  if (q.decorations) {
    const f = 0.7 + 0.3 * Math.sin(rc.time * 9) * Math.sin(rc.time * 5.3);
    for (const [bx, by] of [[FLOOR.left - 14, FLOOR.top - 14], [FLOOR.right + 14, FLOOR.top - 14], [FLOOR.left - 14, FLOOR.bottom + 14], [FLOOR.right + 14, FLOOR.bottom + 14]] as const) {
      if (q.gradients) g.glow(canvas, bx, by, 34 * f, arena.id === 'moonlight' ? '#9FC3FF' : '#FFB347', 0.5 * f);
      p.circle(canvas, bx, by - 3, 4.2 * f, arena.id === 'moonlight' ? '#CFE2FF' : '#FFE08A', 0.95);
    }
    if (arena.id === 'bamboo') for (let i = 0; i < 6; i++) p.line(canvas, 18 + i * 60, 0, 18 + i * 60 + Math.sin(rc.time * 0.8 + i) * 4, 120, 3, pal.deco, 0.12);
  }
}

function record(c: SkCanvas, p: Painter, g: Gfx, arena: SwordArena, grad: boolean, shadows: boolean, deco: boolean): void {
  const pal = arena.palette;
  const w = FLOOR.right - FLOOR.left;
  const h = FLOOR.bottom - FLOOR.top;
  const rnd = rngFrom(arena.id.length * 71 + 3);
  // ---- backdrop ----
  if (grad) {
    c.drawRect(Skia.XYWHRect(-600, -1200, SD_W + 1200, SD_H + 2400), g.linearPaint(0, -300, 0, SD_H + 300, [[0, lighten(pal.bgTop, 0.06)], [0.5, pal.bgTop], [1, pal.bgBottom]]));
    c.drawRect(Skia.XYWHRect(-600, -1200, SD_W + 1200, SD_H + 2400), g.radialPaint(SD_W / 2, SD_H / 2, 430, [[0, '#FFFFFF14'], [1, '#00000066']]));
  } else p.rect(c, -600, -1200, SD_W + 1200, SD_H + 2400, pal.bgBottom);
  if (deco) {
    if (arena.id === 'courtyard') {
      for (let i = 0; i < 5; i++) for (const sx of [10, SD_W - 28]) { g.vGradRRect(c, sx, 30 + i * 100, 18, 70, 3, [[0, lighten(pal.deco, 0.25)], [1, darken(pal.deco, 0.3)]]); p.line(c, sx, 30 + i * 100 + 22, sx + 18, 30 + i * 100 + 22, 1, '#000000', 0.25); }
    } else if (arena.id === 'bamboo') {
      for (let i = 0; i < 12; i++) { const x = 4 + ((i * 67) % (SD_W - 8)); const top = -20 + (i % 3) * 14; for (let k = 0; k < 9; k++) g.vGradRRect(c, x, top + k * 58, 9, 56, 3, [[0, lighten(pal.deco, 0.3)], [1, darken(pal.deco, 0.3)]]); }
    } else if (arena.id === 'desert') {
      if (grad) g.glow(c, 290, 60, 90, '#FFD68A', 0.7); p.circle(c, 290, 60, 30, '#FFE3A8', 0.95);
      for (const [px, py] of [[34, 70], [SD_W - 34, SD_H - 70], [40, SD_H - 80]] as const) { g.vGradRRect(c, px - 14, py - 40, 28, 90, 4, [[0, lighten(pal.deco, 0.3)], [1, darken(pal.deco, 0.4)]]); p.rect(c, px - 18, py - 46, 36, 8, pal.deco, 0.95); }
    } else {
      if (grad) g.glow(c, 270, 60, 100, '#CFE0FF', 0.6); p.circle(c, 270, 60, 28, '#EEF3FF', 0.95); p.circle(c, 260, 54, 24, pal.bgTop, 0.55);
      for (let i = 0; i < 40; i++) p.circle(c, rnd() * SD_W, rnd() * SD_H, 0.7 + rnd() * 1.3, '#FFFFFF', 0.3 + rnd() * 0.5);
    }
  }
  // ---- platform ----
  if (shadows) g.dropShadow(c, FLOOR.left - 10, FLOOR.top - 10, w + 20, h + 20, 16, 12, 12, 0.6);
  g.vGradRRect(c, FLOOR.left - 10, FLOOR.top - 10 + 8, w + 20, h + 20, 16, [[0, darken(pal.trim, 0.55)], [1, darken(pal.trim, 0.8)]]);
  if (grad) g.dGradRRect(c, FLOOR.left - 10, FLOOR.top - 10, w + 20, h + 20, 16, [[0, lighten(pal.trim, 0.3)], [0.6, pal.trim], [1, darken(pal.trim, 0.35)]]);
  else p.roundRect(c, FLOOR.left - 10, FLOOR.top - 10, w + 20, h + 20, 16, pal.trim);
  if (grad) g.vGradRRect(c, FLOOR.left, FLOOR.top, w, h, 8, [[0, lighten(pal.floor, 0.1)], [1, darken(pal.floor, 0.16)]]);
  else p.roundRect(c, FLOOR.left, FLOOR.top, w, h, 8, pal.floor);
  c.save();
  c.clipRRect({ rect: Skia.XYWHRect(FLOOR.left, FLOOR.top, w, h), rx: 8, ry: 8 }, 1, true);
  const timber = arena.id === 'bamboo';
  if (timber) {
    for (let i = 0; i < 11; i++) { p.line(c, FLOOR.left, FLOOR.top + i * (h / 11), FLOOR.right, FLOOR.top + i * (h / 11), 1.6, '#000000', 0.3); if (i % 2) for (let k = 0; k < 3; k++) p.line(c, FLOOR.left + 30 + ((i * 47 + k * 97) % (w - 60)), FLOOR.top + i * (h / 11), FLOOR.left + 30 + ((i * 47 + k * 97) % (w - 60)), FLOOR.top + (i + 1) * (h / 11), 1, '#000000', 0.2); }
  } else {
    const cols = 5; const rows = 5; const tw = w / cols; const th = h / rows;
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      if ((r + k) % 2 === 0) p.rect(c, FLOOR.left + k * tw, FLOOR.top + r * th, tw, th, pal.floorAlt, 0.5);
      p.rectOutline(c, FLOOR.left + k * tw, FLOOR.top + r * th, tw, th, 1.4, '#000000', 0.22);
      p.line(c, FLOOR.left + k * tw + 2, FLOOR.top + r * th + 2, FLOOR.left + (k + 1) * tw - 2, FLOOR.top + r * th + 2, 1, '#FFFFFF', 0.1);
    }
  }
  if (deco) for (let i = 0; i < 60; i++) { const x = FLOOR.left + rnd() * w; const y = FLOOR.top + rnd() * h; p.line(c, x, y, x + (rnd() - 0.5) * 18, y + (rnd() - 0.5) * 10, 0.9, rnd() > 0.5 ? '#FFFFFF' : '#000000', 0.08 + rnd() * 0.08); }
  p.rect(c, FLOOR.left, FLOOR.top + h / 2 - 1.5, w, 3, pal.trim, 0.4);
  p.ring(c, FLOOR.left + w / 2, FLOOR.top + h / 2, 30, 2.5, pal.accent, 0.55);
  p.ring(c, FLOOR.left + w / 2, FLOOR.top + h / 2, 22, 1.5, pal.accent, 0.35);
  if (grad) c.drawRect(Skia.XYWHRect(FLOOR.left, FLOOR.top, w, h), g.radialPaint(FLOOR.left + w * 0.3, FLOOR.top + h * 0.25, w * 0.9, [[0, '#FFFFFF22'], [1, '#FFFFFF00']]));
  c.restore();
  // brazier stands
  for (const [bx, by] of [[FLOOR.left - 14, FLOOR.top - 14], [FLOOR.right + 14, FLOOR.top - 14], [FLOOR.left - 14, FLOOR.bottom + 14], [FLOOR.right + 14, FLOOR.bottom + 14]] as const) {
    if (grad) g.sphere(c, bx, by, 8, '#4A4F5C'); else p.circle(c, bx, by, 8, '#4A4F5C');
    p.ring(c, bx, by, 8, 1.5, '#12141A', 0.8);
  }
}
