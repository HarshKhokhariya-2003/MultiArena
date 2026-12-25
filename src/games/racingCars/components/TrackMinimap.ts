import type { SkCanvas } from '@shopify/react-native-skia';
import type { Painter } from '../../shared/rendering/Painter';
import type { RacingState } from '../RacingCarsTypes';
import { minimapPath } from '../track/TrackRenderer';

/** Minimap: the centre line scaled to a small box, with a dot per car. */
export function drawMinimap(c: SkCanvas, p: Painter, s: RacingState, x: number, y: number, w: number, h: number, p1Color: string, p2Color: string): void {
  const b = s.track.bounds;
  const bw = b.maxX - b.minX;
  const bh = b.maxY - b.minY;
  const k = Math.min((w - 8) / bw, (h - 8) / bh);
  const ox = x + (w - bw * k) / 2 - b.minX * k;
  const oy = y + (h - bh * k) / 2 - b.minY * k;
  p.roundRect(c, x, y, w, h, 8, '#0B0B12', 0.62);
  c.save();
  c.translate(ox, oy);
  c.scale(k, k);
  c.drawPath(minimapPath(s.track), p.strokePaint('#FFFFFF', 5 / k, 0.85));
  c.restore();
  const dot = (cx: number, cy: number, color: string, r: number): void => { p.circle(c, ox + cx * k, oy + cy * k, r + 1.6, '#0B0B12'); p.circle(c, ox + cx * k, oy + cy * k, r, color); };
  if (s.cars.p2.active) dot(s.cars.p2.x, s.cars.p2.y, p2Color, 3);
  dot(s.cars.p1.x, s.cars.p1.y, p1Color, 3.4);
}
