import type { SkCanvas } from '@shopify/react-native-skia';
import type { QualityProfile } from '../../shared/performance/GraphicsQuality';
import type { Painter } from '../../shared/rendering/Painter';
import type { Gfx } from '../../shared/rendering/premium/Gfx';

const INK = '#0B0B0F';

/** Fading dots along the recent path; length and opacity grow with `speed01` so a fast rally visibly streaks. */
export function drawTrail(canvas: SkCanvas, p: Painter, trail: Float32Array, head: number, radius: number, _color: string, speed01: number): void {
  const n = trail.length / 2;
  const reach = Math.max(3, Math.round(n * (0.35 + 0.65 * speed01)));
  for (let i = 1; i < reach; i++) {
    const idx = (head - i + n * 2) % n;
    const age = i / reach;
    p.circle(canvas, trail[idx * 2], trail[idx * 2 + 1], radius * (1 - age * 0.55), '#FFFFFF', (0.1 + 0.34 * speed01) * (1 - age));
  }
}

/** Flat ball: ink outline, solid fill, offset shadow, and a small mark that turns with the spin so rotation reads. */
export function drawBall(canvas: SkCanvas, p: Painter, _g: Gfx, x: number, y: number, radius: number, angle: number, fill: string, _outline: string, q: QualityProfile): void {
  if (q.shadows) p.circle(canvas, x + 6, y + 8, radius + 3, '#000000', 0.25);
  p.circle(canvas, x, y, radius + 3.5, INK);
  p.circle(canvas, x, y, radius, fill);
  p.circle(canvas, x + Math.cos(angle) * radius * 0.45, y + Math.sin(angle) * radius * 0.45, radius * 0.2, INK, 0.35);
}
