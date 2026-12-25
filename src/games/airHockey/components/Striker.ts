import type { SkCanvas } from '@shopify/react-native-skia';
import type { QualityProfile } from '../../shared/performance/GraphicsQuality';
import type { Painter } from '../../shared/rendering/Painter';
import type { Gfx } from '../../shared/rendering/premium/Gfx';

const INK = '#0B0B0F';

/** Flat mallet seen from above: black outline, concentric colour rings, a hard offset shadow. */
export function drawStriker(canvas: SkCanvas, p: Painter, _g: Gfx, x: number, y: number, radius: number, color: string, _glow: boolean, touching: boolean, q: QualityProfile): void {
  if (q.shadows) p.circle(canvas, x + 6, y + 8, radius, '#000000', 0.28);
  p.circle(canvas, x, y, radius + 2.5, INK);
  p.circle(canvas, x, y, radius, color);
  p.circle(canvas, x, y, radius * 0.58, INK);
  p.circle(canvas, x, y, radius * 0.44, color);
  p.circle(canvas, x - radius * 0.16, y - radius * 0.16, radius * 0.1, '#FFFFFF', 0.55);
  if (touching) p.ring(canvas, x, y, radius + 9, 3, '#FFFFFF', 0.7);
}
