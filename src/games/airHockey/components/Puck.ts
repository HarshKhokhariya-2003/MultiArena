import type { SkCanvas } from '@shopify/react-native-skia';
import type { QualityProfile } from '../../shared/performance/GraphicsQuality';
import type { Painter } from '../../shared/rendering/Painter';
import { Gfx, darken, lighten } from '../../shared/rendering/premium/Gfx';

/** A comet of fading discs along the recent path; length and brightness grow with speed (`speed01`). */
export function drawPuckTrail(canvas: SkCanvas, p: Painter, trail: Float32Array, head: number, radius: number, color: string, speed01: number): void {
  const n = trail.length / 2;
  const reach = Math.max(3, Math.round(n * (0.4 + 0.6 * speed01)));
  for (let i = 1; i < reach; i++) {
    const idx = (head - i + n * 2) % n;
    const age = i / reach;
    p.circle(canvas, trail[idx * 2], trail[idx * 2 + 1], radius * (1 - age * 0.55), color, (0.1 + 0.3 * speed01) * (1 - age));
  }
}

/** The puck: visible thickness (a darker side wall under the top face), a bevelled rim, an embossed ring and a highlight. */
export function drawPuck(canvas: SkCanvas, p: Painter, g: Gfx, x: number, y: number, radius: number, fill: string, rim: string, glow: boolean, q: QualityProfile): void {
  if (q.shadows) g.shadow(canvas, x + 3, y + 7, radius * 1.02, radius * 0.7, 4, 0.55);
  if (glow && q.gradients) g.glow(canvas, x, y, radius * 2.1, rim, 0.38);
  // side wall (thickness)
  p.circle(canvas, x, y + 2.6, radius, darken(fill, 0.5));
  p.circle(canvas, x, y + 1.3, radius, darken(fill, 0.3));
  // top face
  if (q.gradients) g.sphere(canvas, x, y, radius, fill); else p.circle(canvas, x, y, radius, fill);
  p.ring(canvas, x, y, radius - 1.2, 2.4, rim, 0.95);
  p.ring(canvas, x, y, radius * 0.52, 1.4, lighten(fill, 0.4), 0.55);
  p.ring(canvas, x, y, radius * 0.52 + 1.4, 1, '#000000', 0.3);
  if (q.decorations) p.circle(canvas, x - radius * 0.36, y - radius * 0.4, radius * 0.2, '#FFFFFF', 0.55);
}
