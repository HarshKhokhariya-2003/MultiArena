import type { SkCanvas } from '@shopify/react-native-skia';
import type { RenderContext } from '../../shared/core/GameTypes';
import type { Painter } from '../../shared/rendering/Painter';
import type { Gfx } from '../../shared/rendering/premium/Gfx';
import { ARENA, PP_H, PP_W } from '../PingPongGeometry';
import type { PingPongTheme } from '../PingPongThemes';

/** Frame (rails) drawn around the playing surface, outside the physics rectangle. */
const RAIL = 11;

/**
 * Table, floor, net and markings for one theme and quality level. Nothing here changes during play, so it is recorded
 * once into a Skia picture and replayed as a single draw call. Scores and effects are drawn on top by the renderer.
 */
export function drawPingPongArena(canvas: SkCanvas, p: Painter, g: Gfx, theme: PingPongTheme, rc: RenderContext, p1Color: string, p2Color: string): void {
  const q = rc.quality;
  g.cached(canvas, `pp|${theme.id}|${q.level}`, PP_W, PP_H, c => record(c, p, g, theme, q.gradients, q.shadows, q.decorations, p1Color, p2Color));
}

const INK = '#0B0B0F';

/** Flat sticker-style table: saturated floor, thick black frame, white markings. Quality only toggles the soft extras. */
function record(c: SkCanvas, p: Painter, g: Gfx, t: PingPongTheme, _grad: boolean, shadows: boolean, deco: boolean, p1: string, p2: string): void {
  const { x, y, width: w, height: h } = ARENA;
  p.rect(c, -600, -1200, PP_W + 1200, PP_H + 2400, t.backdrop);
  if (deco) for (let i = 0; i < 6; i++) p.rect(c, -600, 60 + i * 110, PP_W + 1200, 55, t.backdropBottom, 0.35); // faint floor stripes

  // hard offset shadow, then the black frame, then the playing surface
  if (shadows) p.roundRect(c, x - RAIL + 7, y - RAIL + 9, w + RAIL * 2, h + RAIL * 2, 8, '#000000', 0.22);
  p.roundRect(c, x - RAIL, y - RAIL, w + RAIL * 2, h + RAIL * 2, 8, INK);
  p.roundRect(c, x, y, w, h, 3, t.table);
  if (deco) p.rect(c, x, y + h / 2, w, h / 2, t.tableAlt, 0.55); // lower half slightly deeper, like the reference

  // goal zones tinted with each owner's colour
  p.rect(c, x, y, w, 44, p2, 0.16);
  p.rect(c, x, y + h - 44, w, 44, p1, 0.16);

  // white boundary + centre line
  p.rectOutline(c, x + 10, y + 10, w - 20, h - 20, 4, t.line);
  p.rect(c, x + w / 2 - 2.5, y + 10, 5, h - 20, t.line);

  // net: black tape with a white band, posts outside the frame
  const cy = y + h / 2;
  if (shadows) p.rect(c, x, cy + 6, w, 7, '#000000', 0.2);
  p.rect(c, x - 4, cy - 7, w + 8, 14, INK);
  p.rect(c, x, cy - 3.5, w, 7, '#FFFFFF');
  p.roundRect(c, x - RAIL - 6, cy - 12, 14, 24, 4, INK);
  p.roundRect(c, x + w + RAIL - 8, cy - 12, 14, 24, 4, INK);
}
