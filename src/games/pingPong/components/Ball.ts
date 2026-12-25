import type { SkCanvas } from '@shopify/react-native-skia';
import type { QualityProfile } from '../../shared/performance/GraphicsQuality';
import type { Painter } from '../../shared/rendering/Painter';
import { Gfx } from '../../shared/rendering/premium/Gfx';

/** Fading dots along the recent path; length and brightness grow with `speed01` so a fast rally visibly streaks. */
export function drawTrail(canvas: SkCanvas, p: Painter, trail: Float32Array, head: number, radius: number, color: string, speed01: number): void {
  const n = trail.length / 2;
  const reach = Math.max(3, Math.round(n * (0.35 + 0.65 * speed01)));
  for (let i = 1; i < reach; i++) {
    const idx = (head - i + n * 2) % n;
    const age = i / reach;
    p.circle(canvas, trail[idx * 2], trail[idx * 2 + 1], radius * (1 - age * 0.6), color, (0.12 + 0.3 * speed01) * (1 - age));
  }
}

/** A lit celluloid ball: spherical shading, specular highlight, a rotating printed mark and a contact shadow. */
export function drawBall(canvas: SkCanvas, p: Painter, g: Gfx, x: number, y: number, radius: number, angle: number, fill: string, outline: string, q: QualityProfile): void {
  if (q.shadows) g.shadow(canvas, x + 4, y + 8, radius * 0.95, radius * 0.55, 3, 0.45);
  if (q.gradients) g.sphere(canvas, x, y, radius, fill);
  else p.circle(canvas, x, y, radius, fill);
  // printed star mark that turns with the spin so rotation reads
  const mx = x + Math.cos(angle) * radius * 0.42;
  const my = y + Math.sin(angle) * radius * 0.42;
  p.circle(canvas, mx, my, radius * 0.17, outline, 0.55);
  p.circle(canvas, x - Math.cos(angle) * radius * 0.42, y - Math.sin(angle) * radius * 0.42, radius * 0.1, outline, 0.3);
  if (q.decorations) p.circle(canvas, x - radius * 0.34, y - radius * 0.38, radius * 0.22, '#FFFFFF', 0.75);
}
