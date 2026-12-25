import { Skia, type SkCanvas, type SkPath } from '@shopify/react-native-skia';
import type { RenderContext } from '../../shared/core/GameTypes';
import type { Painter } from '../../shared/rendering/Painter';
import { Gfx, darken, lighten } from '../../shared/rendering/premium/Gfx';
import { ARENA, PP_H, PP_W } from '../PingPongGeometry';
import type { PingPongTheme } from '../PingPongThemes';

/** Frame (rails) drawn around the playing surface, outside the physics rectangle. */
const RAIL = 9;
const SKIRT = 9;

/**
 * Table, floor, net and markings for one theme and quality level. Nothing here changes during play, so it is recorded
 * once into a Skia picture and replayed as a single draw call. Scores and effects are drawn on top by the renderer.
 */
export function drawPingPongArena(canvas: SkCanvas, p: Painter, g: Gfx, theme: PingPongTheme, rc: RenderContext, p1Color: string, p2Color: string): void {
  const q = rc.quality;
  g.cached(canvas, `pp|${theme.id}|${q.level}`, PP_W, PP_H, c => record(c, p, g, theme, q.gradients, q.shadows, q.decorations, p1Color, p2Color));
}

function record(c: SkCanvas, p: Painter, g: Gfx, t: PingPongTheme, grad: boolean, shadows: boolean, deco: boolean, p1: string, p2: string): void {
  const { x, y, width: w, height: h } = ARENA;

  // ---- room floor with a light pool over the table ----
  if (grad) {
    g.vGradRRect(c, -600, -1200, PP_W + 1200, PP_H + 2400, 0, [[0, t.backdrop], [0.5, t.backdrop], [0.5, t.backdropBottom], [1, t.backdropBottom]]);
    c.save();
    c.translate(PP_W / 2, PP_H / 2);
    c.drawRect({ x: -PP_W / 2, y: -PP_H / 2, width: PP_W, height: PP_H }, g.radialPaint(0, 0, 420, [[0, lighten(t.backdrop, 0.16)], [1, `${t.backdropBottom}00`]]));
    c.restore();
  } else {
    p.rect(c, -600, -1200, PP_W + 1200, PP_H + 2400, t.backdrop);
  }
  if (deco) for (let i = 0; i < 14; i++) p.line(c, 0, 20 + i * 48, PP_W, 20 + i * 48, 1, '#000000', 0.12); // floor boards

  // ---- table body: soft ground shadow, side skirt, rails ----
  const fx = x - RAIL;
  const fy = y - RAIL;
  const fw = w + RAIL * 2;
  const fh = h + RAIL * 2;
  if (shadows) g.dropShadow(c, fx, fy, fw, fh + SKIRT, 24, 14, 13, 0.55);
  const rail = t.wood ? '#7A4A24' : t.frost ? '#DCEFFB' : t.glow ? '#1B1747' : darken(t.table, 0.62);
  g.vGradRRect(c, fx, fy + SKIRT * 0.6, fw, fh, 24, [[0, darken(rail, 0.5)], [1, darken(rail, 0.7)]]); // visible table thickness
  if (grad) g.vGradRRect(c, fx, fy, fw, fh, 24, [[0, lighten(rail, 0.28)], [0.5, rail], [1, darken(rail, 0.3)]]);
  else p.roundRect(c, fx, fy, fw, fh, 24, rail);
  p.roundRectOutline(c, fx + 1, fy + 1, fw - 2, fh - 2, 23, 1.5, t.glow ? t.border : lighten(rail, 0.5), 0.55); // bevel highlight

  // ---- playing surface ----
  if (grad) {
    g.vGradRRect(c, x, y, w, h, 16, [[0, lighten(t.table, 0.12)], [0.5, t.table], [1, darken(t.table, 0.18)]]);
  } else {
    p.roundRect(c, x, y, w, h, 16, t.table);
  }
  if (deco) {
    for (let i = 0; i < 8; i += 2) p.rect(c, x + 4, y + 8 + (i * (h - 16)) / 8, w - 8, (h - 16) / 8, t.tableAlt, 0.35);
    // fine laminate grain so the surface reads as a material, not a flat fill
    for (let i = 0; i < 46; i++) p.line(c, x + 8, y + 12 + i * 13, x + w - 8, y + 12 + i * 13 + ((i * 7) % 5) - 2, 0.8, '#FFFFFF', 0.035);
    if (t.wood) for (let i = 1; i < 18; i++) p.line(c, x + 6, y + i * (h / 18), x + w - 6, y + i * (h / 18) + (i % 2 ? 3 : -3), 1.2, '#4A2A12', 0.22);
    if (t.frost) for (let i = 0; i < 9; i++) p.line(c, x + 14 + i * 36, y + 10, x - 10 + i * 36 + 40, y + 80, 1.4, '#FFFFFF', 0.35);
  }

  // goal zones, tinted with the owner's colour (behind each paddle)
  if (grad) {
    g.vGradRRect(c, x + 4, y + 4, w - 8, 46, 12, [[0, p2], [1, `${p2}00`]], 0.2);
    g.vGradRRect(c, x + 4, y + h - 50, w - 8, 46, 12, [[0, `${p1}00`], [1, p1]], 0.2);
  } else {
    p.roundRect(c, x + 4, y + 4, w - 8, 34, 14, p2, 0.18);
    p.roundRect(c, x + 4, y + h - 38, w - 8, 34, 14, p1, 0.18);
  }

  // ---- table-tennis markings: boundary line + centre line (lengthwise) ----
  const lineCol = t.line;
  p.roundRectOutline(c, x + 6, y + 6, w - 12, h - 12, 10, 3, lineCol, 0.9);
  p.line(c, x + w / 2, y + 6, x + w / 2, y + h - 6, 2, lineCol, 0.55);

  // ---- net across the middle ----
  const cy = y + h / 2;
  if (shadows) { p.rect(c, x + 2, cy + 3, w - 4, 7, '#000000', 0.22); p.rect(c, x + 2, cy + 8, w - 4, 4, '#000000', 0.1); }
  p.rect(c, x, cy - 5, w, 10, '#FFFFFF', 0.16); // mesh body
  if (deco) for (let dx = x + 4; dx < x + w - 2; dx += 6) p.line(c, dx, cy - 5, dx, cy + 5, 0.8, '#FFFFFF', 0.4);
  p.line(c, x, cy - 5, x + w, cy - 5, 2.4, '#F4F6FA', 0.95); // tape
  p.line(c, x, cy + 5, x + w, cy + 5, 1, '#FFFFFF', 0.4);
  for (const px of [fx + 1, x + w + RAIL - 7]) { // clamp posts
    g.vGradRRect(c, px, cy - 9, 8, 18, 3, [[0, '#EEF1F6'], [1, '#7A8596']]);
  }

  // ---- surface sheen (reflection of the overhead lights) ----
  if (grad && deco) {
    c.save();
    c.translate(x, y);
    c.clipRRect({ rect: { x: 0, y: 0, width: w, height: h }, rx: 16, ry: 16 }, 1, true);
    c.drawPath(sheen(w, h), g.linearPaint(0, 0, w, h, [[0, '#FFFFFF1E'], [0.55, '#FFFFFF08'], [1, '#FFFFFF00']]));
    c.restore();
  }

  // ---- neon edge for the arcade theme ----
  if (t.glow && grad) {
    p.roundRectOutline(c, fx, fy, fw, fh, 24, 8, t.border, 0.14);
    p.roundRectOutline(c, fx, fy, fw, fh, 24, 3, t.border, 0.9);
  }
}

let sheenPath: SkPath | null = null;
function sheen(w: number, h: number): SkPath {
  if (!sheenPath) {
    const b = Skia.PathBuilder.Make();
    b.moveTo(0, 0); b.lineTo(w * 0.62, 0); b.lineTo(0, h * 0.42); b.close();
    sheenPath = b.build();
  }
  return sheenPath;
}
