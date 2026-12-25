import type { SkCanvas } from '@shopify/react-native-skia';
import type { QualityProfile } from '../../shared/performance/GraphicsQuality';
import type { Painter } from '../../shared/rendering/Painter';
import type { Gfx } from '../../shared/rendering/premium/Gfx';
import type { PingPongPhysicsParams } from '../PingPongConfig';

const INK = '#0B0B0F';
const OL = 3.5;

/**
 * A flat sticker-style bat: black outline, solid player colour, short handle pointing away from the net and a hard
 * offset shadow. The blade is exactly the collision body (`paddleWidth` × `paddleHeight`). `hit` (0..1) pulses it.
 * `towardTop` is true for the top player, whose handle points up.
 */
export function drawPaddle(canvas: SkCanvas, p: Painter, _g: Gfx, x: number, y: number, params: PingPongPhysicsParams, color: string, _glow: boolean, hit: number, q: QualityProfile, towardTop = false): void {
  const w = params.paddleWidth + hit * 3;
  const h = params.paddleHeight + hit * 3;
  const left = x - w / 2;
  const top = y - h / 2;
  const dir = towardTop ? -1 : 1;
  const hw = Math.max(9, h * 0.62);
  const hl = h * 0.95;
  const hy = dir > 0 ? y + h / 2 - 2 : y - h / 2 - hl + 2;
  if (q.shadows) p.roundRect(canvas, left + 6, top + 8, w, h, h / 2, '#000000', 0.25);
  p.roundRect(canvas, x - hw / 2 - OL, hy - OL, hw + OL * 2, hl + OL * 2, 4, INK); // handle outline
  p.roundRect(canvas, x - hw / 2, hy, hw, hl, 2, '#D9A25F'); // wooden grip
  p.roundRect(canvas, left - OL, top - OL, w + OL * 2, h + OL * 2, h / 2 + OL, INK); // blade outline
  p.roundRect(canvas, left, top, w, h, h / 2, color);
  p.roundRect(canvas, left + w * 0.18, top + h * 0.2, w * 0.3, h * 0.16, h * 0.08, '#FFFFFF', 0.4); // flat highlight
  if (hit > 0) p.ring(canvas, x, y, w / 2 + 8 + (1 - hit) * 12, 3, '#FFFFFF', 0.7 * hit);
}
