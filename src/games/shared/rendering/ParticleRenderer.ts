import type { SkCanvas } from '@shopify/react-native-skia';
import type { ParticleSystem } from './ParticleSystem';
import type { Painter } from './Painter';

export function drawParticles(canvas: SkCanvas, p: Painter, system: ParticleSystem): void {
  const palette = system.palette;
  system.forEach((x, y, size, alpha, ci) => p.circle(canvas, x, y, size, palette[ci] ?? '#FFFFFF', alpha));
}

/** Spark streaks: each particle is a short bright line along its velocity, with a hot white core. */
export function drawSparks(canvas: SkCanvas, p: Painter, system: ParticleSystem): void {
  const palette = system.palette;
  system.forEach((x, y, size, alpha, ci, vx, vy) => {
    const sp = Math.hypot(vx, vy) || 1;
    const len = Math.min(14, 2 + sp * 0.045);
    const nx = vx / sp;
    const ny = vy / sp;
    p.line(canvas, x, y, x - nx * len, y - ny * len, size * 0.9, palette[ci] ?? '#FFFFFF', alpha);
    p.line(canvas, x, y, x - nx * len * 0.45, y - ny * len * 0.45, size * 0.45, '#FFFFFF', alpha);
  });
}
