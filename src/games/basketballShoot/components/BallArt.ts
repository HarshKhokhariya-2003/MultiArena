import { Skia, type SkCanvas } from '@shopify/react-native-skia';
import { Gfx } from '../../shared/rendering/premium/Gfx';
import type { Painter } from '../../shared/rendering/Painter';
import type { ProjectileBody } from '../../shared/projectile/ProjectileBody';
import { findBasketball } from '../BasketballBalls';
import type { LaneView } from '../BasketballPhysics';

const gfx = new Gfx();
const pt = { x: 0, y: 0, scale: 0, depth: 0 };
const sh = { x: 0, y: 0, scale: 0, depth: 0 };

/** The ball with seams that turn with its backspin. Cosmetic only. */
export function drawBasketball(c: SkCanvas, p: Painter, view: LaneView, b: ProjectileBody, designId: string, shadow: boolean, detail: boolean): void {
  const d = findBasketball(designId);
  view.project(b.x, b.y, b.z, pt);
  const r = Math.max(2, b.radius * pt.scale);
  if (shadow) {
    view.project(b.x, 0, b.z, sh);
    const k = Math.max(0.3, 1 - b.y * 0.15);
    c.save(); c.translate(sh.x, sh.y); c.scale(1, 0.3);
    p.circle(c, 0, 0, r * 1.05 * k, '#000000', 0.28 * k);
    c.restore();
  }
  if (detail) gfx.sphere(c, pt.x, pt.y, r, d.primary); else p.circle(c, pt.x, pt.y, r, d.primary);
  c.save();
  c.clipRRect(Skia.RRectXY(Skia.XYWHRect(pt.x - r, pt.y - r, r * 2, r * 2), r, r), 1, true);
  const w = Math.max(1, r * 0.1);
  const roll = Math.sin(b.rotX) * r * 0.9;
  p.line(c, pt.x - r, pt.y + roll, pt.x + r, pt.y + roll, w, d.seam, 0.9);
  p.line(c, pt.x + roll * 0.2, pt.y - r, pt.x - roll * 0.2, pt.y + r, w, d.seam, 0.9);
  p.ring(c, pt.x - r * 1.45, pt.y + roll * 0.4, r * 1.05, w, d.seam, 0.9);
  p.ring(c, pt.x + r * 1.45, pt.y + roll * 0.4, r * 1.05, w, d.seam, 0.9);
  if (d.pattern === 'galaxy' && detail) for (let i = 0; i < 5; i++) p.circle(c, pt.x + Math.cos(i * 2.4 + b.rotX) * r * 0.5, pt.y + Math.sin(i * 1.7) * r * 0.55, Math.max(0.6, r * 0.07), d.accent, 0.9);
  if (d.pattern === 'neon') p.ring(c, pt.x, pt.y, r * 0.98, Math.max(1, r * 0.08), d.accent, 0.8);
  c.restore();
  if (detail) { c.drawCircle(pt.x, pt.y, r, gfx.radialPaint(pt.x + r * 0.35, pt.y + r * 0.4, r * 1.3, [[0.6, '#00000000'], [1, '#00000055']])); p.circle(c, pt.x - r * 0.32, pt.y - r * 0.34, r * 0.22, '#FFFFFF', 0.25); p.ring(c, pt.x, pt.y, r - 0.4, 1, '#000000', 0.35); }
}

export function ballCentre(view: LaneView, b: ProjectileBody, out: { x: number; y: number; r: number }): void {
  view.project(b.x, b.y, b.z, pt);
  out.x = pt.x; out.y = pt.y; out.r = Math.max(2, b.radius * pt.scale);
}
