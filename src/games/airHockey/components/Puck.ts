import type { SkCanvas } from '@shopify/react-native-skia';
import type { QualityProfile } from '../../shared/performance/GraphicsQuality';
import type { Painter } from '../../shared/rendering/Painter';
import type { Gfx } from '../../shared/rendering/premium/Gfx';

const INK = '#0B0B0F';

/** A comet of fading discs along the recent path; length and brightness grow with speed (`speed01`). */
export function drawPuckTrail(canvas: SkCanvas, p: Painter, trail: Float32Array, head: number, radius: number, _color: string, speed01: number): void {
  const n = trail.length / 2;
  const reach = Math.max(3, Math.round(n * (0.4 + 0.6 * speed01)));
  for (let i = 1; i < reach; i++) {
    const idx = (head - i + n * 2) % n;
    const age = i / reach;
    p.circle(canvas, trail[idx * 2], trail[idx * 2 + 1], radius * (1 - age * 0.55), '#000000', (0.06 + 0.2 * speed01) * (1 - age));
  }
}

/** Flat puck: ink body, a lighter inset face and a hard offset shadow. */
export function drawPuck(canvas: SkCanvas, p: Painter, _g: Gfx, x: number, y: number, radius: number, fill: string, rim: string, _glow: boolean, q: QualityProfile): void {
  if (q.shadows) p.circle(canvas, x + 5, y + 7, radius + 1, '#000000', 0.28);
  p.circle(canvas, x, y, radius + 2, INK);
  p.circle(canvas, x, y, radius * 0.62, fill === '#1B1F26' ? '#3A3A40' : fill);
  p.ring(canvas, x, y, radius * 0.62, 1.6, rim === '#FFFFFF' ? '#55555C' : rim, 0.9);
}
