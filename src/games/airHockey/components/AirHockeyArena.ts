import { ClipOp, PointMode, Skia, type SkCanvas, type SkPath, type SkPoint } from '@shopify/react-native-skia';
import type { RenderContext } from '../../shared/core/GameTypes';
import type { Painter } from '../../shared/rendering/Painter';
import { Gfx, darken, lighten } from '../../shared/rendering/premium/Gfx';
import type { AirHockeyPhysicsParams } from '../AirHockeyConfig';
import { AH_H, AH_W, ARENA, BOTTOM_Y, CENTER_X, CORNER, MID_Y, TOP_Y } from '../AirHockeyGeometry';
import type { AirHockeyTheme } from '../AirHockeyThemes';

const FRAME = 12;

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

let glare: SkPath | null = null;
const glarePath = (): SkPath => {
  if (!glare) {
    const b = Skia.PathBuilder.Make();
    b.moveTo(ARENA.x, ARENA.y + 40); b.lineTo(ARENA.x + 150, ARENA.y); b.lineTo(ARENA.x + 215, ARENA.y); b.lineTo(ARENA.x, ARENA.y + 190); b.close();
    b.moveTo(ARENA.x + ARENA.width, BOTTOM_Y - 40); b.lineTo(ARENA.x + ARENA.width - 150, BOTTOM_Y); b.lineTo(ARENA.x + ARENA.width - 215, BOTTOM_Y); b.lineTo(ARENA.x + ARENA.width, BOTTOM_Y - 190); b.close();
    glare = b.build();
  }
  return glare;
};

/** Table, frame, rails, markings and the room around it, recorded once per theme and quality level. Goals and effects are drawn live. */
export function drawAirHockeyArena(canvas: SkCanvas, p: Painter, g: Gfx, theme: AirHockeyTheme, params: AirHockeyPhysicsParams, rc: RenderContext): void {
  const q = rc.quality;
  g.cached(canvas, `ah|${theme.id}|${q.level}`, AH_W, AH_H, c => record(c, p, g, theme, params, q.gradients, q.shadows, q.decorations));
}

function record(c: SkCanvas, p: Painter, g: Gfx, t: AirHockeyTheme, params: AirHockeyPhysicsParams, grad: boolean, shadows: boolean, deco: boolean): void {
  const { x, y, width: w, height: h } = ARENA;
  // room
  if (grad) {
    g.vGradRRect(c, -600, -1200, AH_W + 1200, AH_H + 2400, 0, [[0, t.backdrop], [0.5, t.backdrop], [0.5, t.backdropBottom], [1, t.backdropBottom]]);
    c.save(); c.translate(AH_W / 2, AH_H / 2);
    c.drawRect({ x: -700, y: -1300, width: 1400, height: 2600 }, g.radialPaint(0, 0, 400, [[0, lighten(t.backdrop, 0.14)], [1, `${t.backdropBottom}00`]]));
    c.restore();
  } else p.rect(c, -600, -1200, AH_W + 1200, AH_H + 2400, t.backdrop);

  // body: soft cast shadow, thickness, frame
  if (shadows) g.dropShadow(c, x - FRAME, y - FRAME, w + FRAME * 2, h + FRAME * 2, 34, 12, 13, 0.6);
  const rail = t.rail;
  g.vGradRRect(c, x - FRAME, y - FRAME + 7, w + FRAME * 2, h + FRAME * 2, 34, [[0, darken(rail, 0.55)], [1, darken(rail, 0.75)]]);
  if (grad) g.dGradRRect(c, x - FRAME, y - FRAME, w + FRAME * 2, h + FRAME * 2, 34, [[0, lighten(rail, 0.6)], [0.35, rail], [0.7, darken(rail, 0.35)], [1, lighten(rail, 0.2)]]);
  else p.roundRect(c, x - FRAME, y - FRAME, w + FRAME * 2, h + FRAME * 2, 34, rail);
  p.roundRectOutline(c, x - FRAME + 1.2, y - FRAME + 1.2, w + FRAME * 2 - 2.4, h + FRAME * 2 - 2.4, 33, 1.6, '#FFFFFF', 0.45); // chrome edge
  p.roundRectOutline(c, x - 3, y - 3, w + 6, h + 6, 30, 3, '#000000', 0.45); // inner lip shadow

  // glossy surface
  if (grad) g.vGradRRect(c, x, y, w, h, 28, [[0, lighten(t.table, t.id === 'classic' ? 0.0 : 0.1)], [0.5, t.table], [1, darken(t.table, 0.14)]]);
  else p.roundRect(c, x, y, w, h, 28, t.table);

  c.save();
  c.clipRect(Skia.XYWHRect(x, y, w, h), ClipOp.Intersect, true);
  if (t.stars && deco) for (const [sx, sy, r] of STARS) p.circle(c, sx, sy, r, '#FFFFFF', 0.5);
  // air-hole grid
  if (deco) c.drawPoints(PointMode.Points, holes(), p.strokePaint(t.id === 'classic' ? '#7A8794' : '#FFFFFF', 1.9, t.id === 'classic' ? 0.28 : 0.12));
  const lw = t.gold ? 2.5 : 3;
  p.line(c, x, MID_Y, x + w, MID_Y, lw, t.line, 0.9);
  p.ring(c, CENTER_X, MID_Y, 46, lw, t.line, 0.9);
  p.circle(c, CENTER_X, MID_Y, 5, t.line, 0.95);
  p.ring(c, CENTER_X, TOP_Y, params.goalWidth * 0.78, lw, t.p2, 0.85);
  p.ring(c, CENTER_X, BOTTOM_Y, params.goalWidth * 0.78, lw, t.p1, 0.85);
  if (deco) for (const fx of [x + w * 0.22, x + w * 0.78]) for (const fy of [y + h * 0.3, y + h * 0.7]) { p.ring(c, fx, fy, 6, 1.6, t.line, 0.6); p.circle(c, fx, fy, 2.5, t.line, 0.7); }
  if (grad && deco) { // overhead-light reflections
    c.drawPath(glarePath(), g.linearPaint(x, y, x + w, y + h, [[0, '#FFFFFF2E'], [1, '#FFFFFF05']]));
    c.drawRect(Skia.XYWHRect(x, y, w, h), g.radialPaint(CENTER_X, MID_Y, 330, [[0, '#FFFFFF14'], [1, '#FFFFFF00']]));
  }
  c.restore();

  // rails + neon
  if (t.glow && grad) { p.roundRectOutline(c, x - 2, y - 2, w + 4, h + 4, 30, 14, t.rail, 0.12); p.roundRectOutline(c, x, y, w, h, 28, 8, t.rail, 0.22); }
  p.roundRectOutline(c, x, y, w, h, 28, 4, t.railHighlight, t.glow ? 0.95 : 0.8);
  // diagonal corner guards in metal
  const cw = 11;
  for (const [x1, y1, x2, y2] of [
    [x - 2, TOP_Y + CORNER + 2, x + CORNER + 2, TOP_Y - 2], [x + w - CORNER - 2, TOP_Y - 2, x + w + 2, TOP_Y + CORNER + 2],
    [x - 2, BOTTOM_Y - CORNER - 2, x + CORNER + 2, BOTTOM_Y + 2], [x + w - CORNER - 2, BOTTOM_Y + 2, x + w + 2, BOTTOM_Y - CORNER - 2],
  ] as const) {
    p.line(c, x1, y1, x2, y2, cw, darken(rail, 0.35));
    p.line(c, x1, y1, x2, y2, cw - 4, rail);
    p.line(c, x1 - 1, y1 - 1, x2 - 1, y2 - 1, 1.6, '#FFFFFF', 0.5);
  }
}
