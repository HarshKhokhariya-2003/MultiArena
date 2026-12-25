import { createPicture, Skia, type SkPicture } from '@shopify/react-native-skia';
import { Gfx } from '../../shared/rendering/premium/Gfx';
import type { Painter } from '../../shared/rendering/Painter';
import { BB_H } from '../BasketballConfig';
import { courtTheme } from '../BasketballCourts';
import { lerpColor } from '../../penaltyShootout/components/StadiumBackdrop';

const cache = new Map<string, SkPicture>();
const gfx = new Gfx();

/** Wall, sky and floor colour fields for one court at one lane width. Does not depend on the view direction, so it is recorded once. */
export function courtPicture(p: Painter, courtId: string, width: number, floorY: number, detail: boolean): SkPicture {
  const key = `${courtId}|${width}|${Math.round(floorY)}|${detail ? 1 : 0}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const th = courtTheme(courtId);
  const pic = createPicture(c => {
    const bands = detail ? 14 : 4;
    for (let i = 0; i < bands; i++) p.rect(c, 0, (i * floorY) / bands, width, floorY / bands + 1, lerpColor(th.wallTop, th.wallBottom, i / (bands - 1)));
    if (th.deco === 'arena' || th.deco === 'neon') {
      // Crowd rows high on the wall.
      let seed = 7;
      const r = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      if (detail) for (let row = 0; row < 4; row++) for (let x = r() * 9; x < width; x += 9) p.circle(c, x, 96 + row * 14, 3, th.crowd[Math.floor(r() * th.crowd.length)], 0.45);
      if (th.deco === 'neon') { p.rect(c, 0, floorY - 6, width, 3, th.line, 0.9); p.rect(c, 0, 70, width, 2, '#FF3DA1', 0.7); }
    }
    if (th.deco === 'rooftop') {
      p.circle(c, width * 0.78, floorY * 0.5, 34, '#FFF2B0', 0.9);
      for (let i = 0; i < 9; i++) p.rect(c, i * (width / 8) - 6, floorY - 40 - (i % 4) * 18, 30, 50 + (i % 4) * 18, '#6B5B7A', 0.6);
    }
    if (th.deco === 'beach') {
      p.rect(c, 0, floorY - 60, width, 40, '#3FA7D6', 0.75);
      p.circle(c, width * 0.2, floorY * 0.35, 28, '#FFF7C2', 0.95);
    }
    if (th.deco === 'street') for (let i = 0; i < 8; i++) p.rect(c, 10 + i * (width / 8), 60 + (i % 3) * 60, width / 10, 26, ['#FF8A3D', '#39FF88', '#6EC6FF'][i % 3], 0.35);
    p.rect(c, 0, floorY, width, BB_H - floorY, th.floorA);
    // Floor planks as soft bands.
    for (let y = floorY, i = 0; y < BB_H; i++) { const h = 16 + i * 9; if (i % 2) p.rect(c, 0, y, width, h, th.floorB); y += h; }
    p.rect(c, 0, floorY - 2, width, 3, '#000000', 0.2);
    if (detail) {
      // Hardwood: long planks that fan out in perspective, a glossy sheen, and a pool of arena light on the key.
      const cx = width / 2;
      for (let i = -9; i <= 9; i++) p.line(c, cx + i * 5, floorY, cx + i * (width / 9), BB_H, 1, '#000000', 0.1);
      for (let y = floorY + 10, i = 0; y < BB_H; i++) { p.line(c, 0, y, width, y, 0.8, '#FFFFFF', 0.06); y += 8 + i * 5; }
      c.drawRect(Skia.XYWHRect(0, floorY, width, BB_H - floorY), gfx.linearPaint(0, floorY, 0, BB_H, [[0, '#00000055'], [0.3, '#FFFFFF10'], [1, '#00000040']]));
      c.drawRect(Skia.XYWHRect(0, floorY, width, BB_H - floorY), gfx.radialPaint(cx, floorY + 40, width * 0.8, [[0, '#FFFFFF2A'], [1, '#FFFFFF00']]));
      // Wall: darker toward the roof, spotlight cones, and a padded baseline wall edge.
      c.drawRect(Skia.XYWHRect(0, 0, width, floorY), gfx.linearPaint(0, 0, 0, floorY, [[0, '#000000A0'], [0.6, '#00000020'], [1, '#00000050']]));
      for (const lx of [width * 0.22, width * 0.78]) c.drawCircle(lx, floorY * 0.2, floorY * 0.7, gfx.radialPaint(lx, floorY * 0.2, floorY * 0.7, [[0, '#FFFFFF22'], [1, '#FFFFFF00']]));
      p.rect(c, 0, floorY - 14, width, 12, '#000000', 0.28);
    }
  }, Skia.XYWHRect(0, 0, width, BB_H));
  cache.set(key, pic);
  return pic;
}

export const clearCourtCache = (): void => cache.clear();
