import type { SkCanvas } from '@shopify/react-native-skia';
import type { Painter } from '../../shared/rendering/Painter';
import { Gfx, darken, lighten } from '../../shared/rendering/premium/Gfx';

export type MeterKind = 'spin' | 'boost' | 'stamina' | 'charge' | 'health' | 'guard' | 'energy';

/**
 * A slim glossy meter with a round icon badge and no text, so nothing can overlap or clip at any size:
 * `spin` shows a swirl, `boost` a lightning bolt. A ready boost pulses.
 */
export function drawMeter(canvas: SkCanvas, p: Painter, g: Gfx, kind: MeterKind, x: number, y: number, w: number, h: number, fraction: number, color: string, time: number, grad: boolean, ready = false): void {
  const f = Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 0));
  const r = h / 2;
  const bx = x + 16;
  const bw = w - 16;
  p.roundRect(canvas, bx - 1.5, y - 1.5, bw + 3, h + 3, r + 1.5, '#05070C', 0.82);
  if (f > 0.002) {
    const fw = Math.max(h, bw * f);
    if (grad) g.vGradRRect(canvas, bx, y, fw, h, r, [[0, lighten(color, 0.45)], [0.5, color], [1, darken(color, 0.35)]]);
    else p.roundRect(canvas, bx, y, fw, h, r, color);
    p.roundRect(canvas, bx + 3, y + 1, Math.max(0, fw - 6), Math.max(1.5, h * 0.28), 1, '#FFFFFF', 0.32);
  }
  for (let i = 1; i < 10; i++) p.line(canvas, bx + (bw * i) / 10, y + 1, bx + (bw * i) / 10, y + h - 1, 0.8, '#000000', 0.28);
  // badge
  const cx = x + 6;
  const cy = y + h / 2;
  const br = Math.max(7, h * 0.85);
  if (ready) g.glow(canvas, cx, cy, br * 2.2, color, 0.45 + 0.3 * Math.sin(time * 7));
  if (grad) g.sphere(canvas, cx, cy, br, '#2A3142'); else p.circle(canvas, cx, cy, br, '#2A3142');
  p.ring(canvas, cx, cy, br, 1.5, color, 0.95);
  const k = br * 0.52;
  if (kind === 'spin') {
    p.ring(canvas, cx, cy, br * 0.5, 1.8, '#FFFFFF', 0.95);
    p.line(canvas, cx + br * 0.5, cy, cx + br * 0.15, cy - br * 0.42, 1.8, '#FFFFFF', 0.95);
  } else if (kind === 'boost' || kind === 'energy') {
    p.line(canvas, cx + k * 0.25, cy - k, cx - k * 0.45, cy + k * 0.1, 2.2, '#FFE14D');
    p.line(canvas, cx - k * 0.45, cy + k * 0.1, cx + k * 0.45, cy - k * 0.1, 2.2, '#FFE14D');
    p.line(canvas, cx + k * 0.45, cy - k * 0.1, cx - k * 0.25, cy + k, 2.2, '#FFE14D');
  } else if (kind === 'health') {
    p.line(canvas, cx - k * 0.8, cy, cx + k * 0.8, cy, 2.6, '#FFFFFF');
    p.line(canvas, cx, cy - k * 0.8, cx, cy + k * 0.8, 2.6, '#FFFFFF');
  } else if (kind === 'stamina') {
    p.circle(canvas, cx, cy + k * 0.2, k * 0.62, '#FFFFFF');
    p.line(canvas, cx, cy - k * 0.9, cx - k * 0.55, cy, 2, '#FFFFFF');
    p.line(canvas, cx, cy - k * 0.9, cx + k * 0.55, cy, 2, '#FFFFFF');
  } else if (kind === 'charge') {
    p.line(canvas, cx - k * 0.7, cy - k * 0.7, cx, cy, 2.2, '#FFE14D');
    p.line(canvas, cx - k * 0.7, cy + k * 0.7, cx, cy, 2.2, '#FFE14D');
    p.line(canvas, cx, cy - k * 0.7, cx + k * 0.7, cy, 2.2, '#FFE14D');
    p.line(canvas, cx, cy + k * 0.7, cx + k * 0.7, cy, 2.2, '#FFE14D');
  } else {
    p.roundRect(canvas, cx - k * 0.6, cy - k * 0.7, k * 1.2, k * 1.4, 2.5, '#FFFFFF');
  }
}
