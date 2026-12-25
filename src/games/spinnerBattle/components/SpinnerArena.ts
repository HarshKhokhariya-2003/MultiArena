import { Skia, type SkCanvas } from '@shopify/react-native-skia';
import type { RenderContext } from '../../shared/core/GameTypes';
import type { Painter } from '../../shared/rendering/Painter';
import { Gfx, darken, lighten } from '../../shared/rendering/premium/Gfx';
import { rngFrom } from '../../shared/rendering/premium/Rng';
import type { SpinnerArena } from '../SpinnerBattleArenas';
import { CENTRE, SB_H, SB_W } from '../SpinnerBattleGeometry';

const arcRect = (r: number) => Skia.XYWHRect(CENTRE.x - r, CENTRE.y - r, r * 2, r * 2);

/**
 * A spinning-top stadium: raised bevelled metal rim with hazard stripes and rivets, a concave floor with engraved rings,
 * scratches and an emblem, and a dark pit beyond the edge. The static structure is one cached picture per arena and
 * quality level; only the pulsing glow and the sudden-death edge are drawn live.
 */
export function drawSpinnerArena(canvas: SkCanvas, p: Painter, g: Gfx, arena: SpinnerArena, radius: number, baseRadius: number, rc: RenderContext): void {
  const q = rc.quality;
  g.cached(canvas, `sb|${arena.id}|${q.level}`, SB_W, SB_H, c => record(c, p, g, arena, baseRadius, q.gradients, q.shadows, q.decorations));
  const pal = arena.palette;
  const { x, y } = CENTRE;
  const pulse = 0.5 + 0.5 * Math.sin(rc.time * 2.2);
  if (q.decorations) {
    if (arena.id === 'lava') {
      p.ring(canvas, x, y, baseRadius + 30, 22, pal.hazard, 0.2 + 0.14 * pulse);
      for (let i = 0; i < 10; i++) {
        const a = i * 0.63 + rc.time * 0.18;
        const r = baseRadius + 34 + 4 * Math.sin(rc.time * 2 + i);
        p.circle(canvas, x + Math.cos(a) * r, y + Math.sin(a) * r, 2.5 + (i % 3), pal.accent, 0.35 + 0.3 * pulse);
      }
    } else if (arena.id === 'neon') {
      p.ring(canvas, x, y, baseRadius + 4, 10, pal.edge, 0.1 + 0.12 * pulse);
    }
  }
  // Sudden death: the outer ring of the platform becomes pit, with a hot edge where the new boundary is.
  if (radius < baseRadius - 0.5) {
    const mid = (radius + baseRadius + 6) / 2;
    p.ring(canvas, x, y, mid, baseRadius + 6 - radius, pal.hazard, 0.94);
    p.ring(canvas, x, y, radius, 6, pal.edge, 0.3 + 0.2 * pulse);
    p.ring(canvas, x, y, radius, 2.5, pal.edge);
  }
}

function record(c: SkCanvas, p: Painter, g: Gfx, arena: SpinnerArena, R: number, grad: boolean, shadows: boolean, deco: boolean): void {
  const pal = arena.palette;
  const { x, y } = CENTRE;

  // ---- room / pit ----
  if (grad) {
    c.drawRect(Skia.XYWHRect(-600, -1200, SB_W + 1200, SB_H + 2400), g.radialPaint(x, y, 460, [[0, lighten(pal.bgTop, 0.1)], [0.5, pal.bgTop], [1, pal.bgBottom]]));
  } else p.rect(c, -600, -1200, SB_W + 1200, SB_H + 2400, pal.bgBottom);
  p.circle(c, x, y, R + 46, pal.hazard);
  if (grad) c.drawCircle(x, y, R + 46, g.radialPaint(x, y, R + 46, [[0.6, `${pal.hazard}00`], [1, '#00000099']]));

  // ---- raised rim ----
  if (shadows) g.shadow(c, x + 4, y + 12, R + 18, R + 14, 11, 0.6);
  const rimLight = lighten(pal.rim, 0.5);
  const rimDark = darken(pal.rim, 0.55);
  c.save();
  c.translate(x, y);
  if (grad) {
    c.drawCircle(0, 0, R + 15, g.linearPaint(-R, -R, R, R, [[0, rimLight], [0.5, pal.rim], [1, rimDark]]));
    c.drawCircle(0, 0, R + 7, g.linearPaint(-R, -R, R, R, [[0, rimDark], [1, rimLight]])); // inner lip faces the other way
  } else {
    p.circle(c, 0, 0, R + 15, pal.rim);
    p.circle(c, 0, 0, R + 7, darken(pal.rim, 0.3));
  }
  c.restore();
  // hazard stripes on the rim band
  if (deco) {
    for (let i = 0; i < 28; i++) {
      const a0 = (i / 28) * 360;
      c.drawArc(arcRect(R + 11), a0, 360 / 28 - 1.5, false, p.strokePaint(i % 2 ? pal.accent : '#14161C', 4.5, 0.7));
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.2;
      const rx = x + Math.cos(a) * (R + 11);
      const ry = y + Math.sin(a) * (R + 11);
      if (grad) g.sphere(c, rx, ry, 2.6, '#B8C0CC'); else p.circle(c, rx, ry, 2.2, '#B8C0CC');
    }
  }

  // ---- concave floor ----
  if (grad) {
    c.drawCircle(x, y, R, g.radialPaint(x - R * 0.18, y - R * 0.2, R * 1.25, [[0, pal.floorInner], [0.62, pal.floor], [1, darken(pal.floor, 0.42)]]));
    c.drawCircle(x, y, R, g.radialPaint(x, y, R, [[0.72, '#00000000'], [1, '#00000066']])); // inner shadow: the bowl curves down at the lip
  } else {
    p.circle(c, x, y, R, pal.floor);
    p.circle(c, x, y, R * 0.66, pal.floorInner, 0.9);
  }
  // engraved rings (a dark line with a light line beside it reads as a groove)
  for (const f of [0.82, 0.58, 0.34]) {
    p.ring(c, x, y, R * f, 2.2, '#000000', 0.32);
    p.ring(c, x, y, R * f + 1.8, 1.2, '#FFFFFF', 0.2);
  }
  if (deco) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      p.line(c, x + Math.cos(a) * R * 0.36, y + Math.sin(a) * R * 0.36, x + Math.cos(a) * R * 0.94, y + Math.sin(a) * R * 0.94, 1.6, '#000000', 0.18);
      p.line(c, x + Math.cos(a) * R * 0.36 + 1.2, y + Math.sin(a) * R * 0.36 + 1.2, x + Math.cos(a) * R * 0.94 + 1.2, y + Math.sin(a) * R * 0.94 + 1.2, 1, '#FFFFFF', 0.1);
    }
    // battle scratches
    const rnd = rngFrom(arena.id.length * 977 + 13);
    for (let i = 0; i < 46; i++) {
      const a = rnd() * Math.PI * 2;
      const d = R * (0.12 + rnd() * 0.8);
      const len = 6 + rnd() * 22;
      const dir = rnd() * Math.PI * 2;
      const sx = x + Math.cos(a) * d;
      const sy = y + Math.sin(a) * d;
      p.line(c, sx, sy, sx + Math.cos(dir) * len, sy + Math.sin(dir) * len, 0.9, i % 3 ? '#FFFFFF' : '#000000', 0.1 + rnd() * 0.12);
    }
    // emblem
    p.ring(c, x, y, R * 0.14, 2.5, pal.accent, 0.8);
    const star = Skia.PathBuilder.Make();
    for (let i = 0; i < 12; i++) {
      const rad = i % 2 ? R * 0.045 : R * 0.12;
      const a = -Math.PI / 2 + (i * Math.PI) / 6;
      if (i === 0) star.moveTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); else star.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    star.close();
    c.drawPath(star.detach(), p.fillPaint(pal.accent, 0.75));
  }
  if (arena.id === 'ice' && deco) for (let i = 0; i < 6; i++) p.line(c, x - R * 0.6 + i * 26, y - 40 + i * 12, x - R * 0.28 + i * 26, y - 6 + i * 12, 2, '#FFFFFF', 0.55);
  // ---- the boundary: the line a spinner's centre must not cross ----
  if (arena.id === 'neon' || arena.id === 'lava') {
    p.ring(c, x, y, R, 10, pal.edge, 0.16);
    p.ring(c, x, y, R, 5, pal.edge, 0.3);
  }
  p.ring(c, x, y, R, 3, pal.edge);
  if (grad) {
    // light from the top-left across the bowl
    c.drawCircle(x, y, R, g.radialPaint(x - R * 0.42, y - R * 0.46, R * 0.95, [[0, '#FFFFFF2C'], [1, '#FFFFFF00']]));
  }
}
