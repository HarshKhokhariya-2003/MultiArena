import { ClipOp, PointMode, Skia, type SkCanvas, type SkPoint } from '@shopify/react-native-skia';
import type { RenderContext } from '../../shared/core/GameTypes';
import type { Painter } from '../../shared/rendering/Painter';
import type { Gfx } from '../../shared/rendering/premium/Gfx';
import type { AirHockeyPhysicsParams } from '../AirHockeyConfig';
import { AH_H, AH_W, ARENA, BOTTOM_Y, CENTER_X, CORNER, MID_Y, TOP_Y } from '../AirHockeyGeometry';
import type { AirHockeyTheme } from '../AirHockeyThemes';

const FRAME = 13;

const INK = '#0B0B0F';

/** Deterministic star field (fixed positions, no per-frame randomness). */
const STARS: ReadonlyArray<readonly [number, number, number]> = (() => {
  const out: Array<readonly [number, number, number]> = [];
  let seed = 7;
  const next = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 46; i++) out.push([ARENA.x + 8 + next() * (ARENA.width - 16), TOP_Y + 8 + next() * (ARENA.height - 16), 0.8 + next() * 1.4]);
  return out;
})();

let airHoles: SkPoint[] | null = null;
const holes = (): SkPoint[] => {
  if (!airHoles) {
    airHoles = [];
    for (let y = ARENA.y + 12; y < ARENA.y + ARENA.height - 8; y += 11) {
      const off = (Math.round((y - ARENA.y) / 11) % 2) * 5.5;
      for (let x = ARENA.x + 12 + off; x < ARENA.x + ARENA.width - 8; x += 11) airHoles.push({ x, y });
    }
  }
  return airHoles;
};

/** Table, frame, rails, markings and the room around it, recorded once per theme and quality level. Goals and effects are drawn live. */
export function drawAirHockeyArena(canvas: SkCanvas, p: Painter, g: Gfx, theme: AirHockeyTheme, params: AirHockeyPhysicsParams, rc: RenderContext): void {
  const q = rc.quality;
  g.cached(canvas, `ah|${theme.id}|${q.level}`, AH_W, AH_H, c => record(c, p, g, theme, params, q.gradients, q.shadows, q.decorations));
}

function record(c: SkCanvas, p: Painter, _g: Gfx, t: AirHockeyTheme, params: AirHockeyPhysicsParams, _grad: boolean, shadows: boolean, deco: boolean): void {
  const { x, y, width: w, height: h } = ARENA;
  p.rect(c, -600, -1200, AH_W + 1200, AH_H + 2400, t.backdrop);

  // flat sticker table: hard shadow, thick black frame, bright surface
  if (shadows) p.roundRect(c, x - FRAME + 7, y - FRAME + 9, w + FRAME * 2, h + FRAME * 2, 14, '#000000', 0.25);
  p.roundRect(c, x - FRAME, y - FRAME, w + FRAME * 2, h + FRAME * 2, 14, INK);
  p.roundRect(c, x, y, w, h, 6, t.table);

  c.save();
  c.clipRect(Skia.XYWHRect(x, y, w, h), ClipOp.Intersect, true);
  if (t.stars && deco) for (const [sx, sy, r] of STARS) p.circle(c, sx, sy, r, '#FFFFFF', 0.5);
  // faint air-hole grid
  if (deco) c.drawPoints(PointMode.Points, holes(), p.strokePaint(t.id === 'classic' ? '#7A8794' : '#FFFFFF', 1.9, t.id === 'classic' ? 0.16 : 0.1));
  // a soft grey wall strip down the left side gives the surface depth, as in the reference
  p.rect(c, x, y, 26, h, '#000000', 0.12);
  p.rect(c, x, MID_Y - 5, w, 10, t.line);
  p.ring(c, CENTER_X, MID_Y, 46, 4, t.line);
  p.ring(c, CENTER_X, TOP_Y, params.goalWidth * 0.78, 4, t.p2, 0.9);
  p.ring(c, CENTER_X, BOTTOM_Y, params.goalWidth * 0.78, 4, t.p1, 0.9);
  c.restore();

  // black corner guards
  for (const [x1, y1, x2, y2] of [
    [x - 2, TOP_Y + CORNER + 2, x + CORNER + 2, TOP_Y - 2], [x + w - CORNER - 2, TOP_Y - 2, x + w + 2, TOP_Y + CORNER + 2],
    [x - 2, BOTTOM_Y - CORNER - 2, x + CORNER + 2, BOTTOM_Y + 2], [x + w - CORNER - 2, BOTTOM_Y + 2, x + w + 2, BOTTOM_Y - CORNER - 2],
  ] as const) p.line(c, x1, y1, x2, y2, 12, INK);
}
