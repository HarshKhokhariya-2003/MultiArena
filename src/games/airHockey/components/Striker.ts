import type { SkCanvas } from '@shopify/react-native-skia';
import type { QualityProfile } from '../../shared/performance/GraphicsQuality';
import type { Painter } from '../../shared/rendering/Painter';
import { Gfx, darken, lighten } from '../../shared/rendering/premium/Gfx';

/**
 * An air-hockey mallet from above: a wide disc base with a bevelled metal edge and a grooved top in the player's
 * colour, and a raised knob handle that casts its own shadow so it clearly stands proud of the base.
 */
export function drawStriker(canvas: SkCanvas, p: Painter, g: Gfx, x: number, y: number, radius: number, color: string, glow: boolean, touching: boolean, q: QualityProfile): void {
  if (q.shadows) g.shadow(canvas, x + 3.5, y + 8, radius * 1.02, radius * 0.78, 5.5, 0.55);
  if (glow && q.gradients) g.glow(canvas, x, y, radius * 1.9, color, 0.42);
  // base edge (metal) and body
  if (q.gradients) {
    canvas.save(); canvas.translate(x, y);
    canvas.drawCircle(0, 0, radius, g.linearPaint(-radius, -radius, radius, radius, [[0, '#F4F7FB'], [0.5, '#7F8A9A'], [1, '#2A303B']]));
    canvas.restore();
    g.sphere(canvas, x, y, radius - 2.2, color);
  } else { p.circle(canvas, x, y, radius, '#7F8A9A'); p.circle(canvas, x, y, radius - 2.2, color); }
  p.ring(canvas, x, y, radius * 0.74, 1.6, darken(color, 0.55), 0.7);
  p.ring(canvas, x, y, radius * 0.74 + 1.6, 1, lighten(color, 0.6), 0.55);
  // handle: shadow on the base, then the knob
  const k = radius * 0.46;
  if (q.shadows) g.shadow(canvas, x + 3.2, y + 5.6, k * 1.05, k * 0.9, 3, 0.45);
  if (q.gradients) g.sphere(canvas, x, y, k, lighten(color, 0.1)); else p.circle(canvas, x, y, k, color);
  p.ring(canvas, x, y, k - 0.5, 1.2, darken(color, 0.55), 0.8);
  if (q.decorations) p.circle(canvas, x - k * 0.34, y - k * 0.38, k * 0.3, '#FFFFFF', 0.7);
  if (touching) p.ring(canvas, x, y, radius + 8, 2, '#FFFFFF', 0.5);
}
