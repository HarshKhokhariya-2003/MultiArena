import type { SkCanvas } from '@shopify/react-native-skia';
import type { Painter } from './Painter';

/** Flat in-canvas meter (energy, stamina, health, cooldown). Drawn by the renderer, so it never touches React state. */
export function drawBar(canvas: SkCanvas, p: Painter, x: number, y: number, w: number, h: number, fraction: number, color: string, label?: string): void {
  const f = Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 0));
  p.roundRect(canvas, x - 2, y - 2, w + 4, h + 4, (h + 4) / 2, '#0B0B12', 0.85);
  if (f > 0.001) p.roundRect(canvas, x, y, Math.max(h, w * f), h, h / 2, color);
  if (label) p.text(canvas, label, x + 6, y + h - 2, h + 1, '#FFFFFF', 'left', 0.95);
}
