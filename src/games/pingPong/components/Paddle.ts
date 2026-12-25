import type { SkCanvas } from '@shopify/react-native-skia';
import type { QualityProfile } from '../../shared/performance/GraphicsQuality';
import type { Painter } from '../../shared/rendering/Painter';
import { Gfx, darken, lighten } from '../../shared/rendering/premium/Gfx';
import type { PingPongPhysicsParams } from '../PingPongConfig';

/**
 * A table-tennis bat seen from above: wooden rim, rubber face with a satin highlight and pimple texture, and a soft
 * contact shadow. The drawn size is exactly the collision body (`paddleWidth` × `paddleHeight`).
 * `hit` (0..1) squashes the rubber briefly after contact.
 */
export function drawPaddle(canvas: SkCanvas, p: Painter, g: Gfx, x: number, y: number, params: PingPongPhysicsParams, color: string, glow: boolean, hit: number, q: QualityProfile): void {
  const w = params.paddleWidth;
  const h = params.paddleHeight;
  const left = x - w / 2;
  const top = y - h / 2;
  if (q.shadows) g.shadow(canvas, x + 3, y + 8, w * 0.52, h * 0.7, 5, 0.5);
  if (glow && q.gradients) g.glow(canvas, x, y, w * 0.78, color, 0.35);
  // rim
  if (q.gradients) g.vGradRRect(canvas, left, top, w, h, h / 2, [[0, '#E2B27A'], [0.5, '#B07A44'], [1, '#6E4322']]);
  else p.roundRect(canvas, left, top, w, h, h / 2, '#B07A44');
  // rubber face (slightly inset, squashes on hit)
  const inset = 2.2 + hit * 1.2;
  if (q.gradients) g.vGradRRect(canvas, left + inset, top + inset, w - inset * 2, h - inset * 2, (h - inset * 2) / 2, [[0, lighten(color, 0.38)], [0.45, color], [1, darken(color, 0.4)]]);
  else p.roundRect(canvas, left + inset, top + inset, w - inset * 2, h - inset * 2, (h - inset * 2) / 2, color);
  if (q.decorations) {
    for (let dx = left + 9; dx < left + w - 7; dx += 6) p.circle(canvas, dx, y + 0.5, 0.9, '#000000', 0.2); // pimple rubber
    p.roundRect(canvas, left + 8, top + inset + 0.6, w - 16, 2.2, 1.1, '#FFFFFF', 0.5); // satin highlight
  }
  if (hit > 0) p.ring(canvas, x, y, w / 2 + 4 + (1 - hit) * 10, 2, '#FFFFFF', 0.5 * hit);
}
