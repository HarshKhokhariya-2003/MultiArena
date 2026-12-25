import type { SkCanvas } from '@shopify/react-native-skia';
import type { QualityProfile } from '../performance/GraphicsQuality';
import type { PhysicsBody } from '../physics/PhysicsBody';
import type { Painter } from './Painter';

export type BodyStyle = { fill: string; outline?: string; outlineWidth?: number; highlight?: boolean };

/** Position blended between the previous and current simulation step, so motion stays smooth at any refresh rate. */
export const interpolated = (b: PhysicsBody, alpha: number): { x: number; y: number } => ({
  x: b.prevPosition.x + (b.position.x - b.prevPosition.x) * alpha,
  y: b.prevPosition.y + (b.position.y - b.prevPosition.y) * alpha,
});

/** Draws one body in the app's sticker style: hard offset shadow, flat fill, ink outline. */
export function drawBody(canvas: SkCanvas, p: Painter, b: PhysicsBody, alpha: number, style: BodyStyle, q: QualityProfile): void {
  const pos = interpolated(b, alpha);
  const ink = style.outline ?? '#0B0B12';
  const w = style.outlineWidth ?? 3;
  const s = b.shape;
  if (s.kind === 'circle') {
    if (q.shadows) p.circle(canvas, pos.x + q.shadowOffset, pos.y + q.shadowOffset + 1, s.radius, 'rgba(0,0,0,0.30)');
    p.circle(canvas, pos.x, pos.y, s.radius, style.fill);
    p.ring(canvas, pos.x, pos.y, s.radius - w / 2, w, ink);
    if (style.highlight && q.decorations) p.circle(canvas, pos.x - s.radius * 0.3, pos.y - s.radius * 0.3, s.radius * 0.22, 'rgba(255,255,255,0.55)');
  } else if (s.kind === 'rect') {
    const x = pos.x - s.width / 2;
    const y = pos.y - s.height / 2;
    const r = Math.min(s.width, s.height) / 2;
    if (q.shadows) p.roundRect(canvas, x + q.shadowOffset, y + q.shadowOffset + 1, s.width, s.height, r, 'rgba(0,0,0,0.30)');
    p.roundRect(canvas, x, y, s.width, s.height, r, style.fill);
    p.roundRectOutline(canvas, x + w / 2, y + w / 2, s.width - w, s.height - w, Math.max(0, r - w / 2), w, ink);
  } else {
    p.line(canvas, pos.x, pos.y, pos.x + s.dx, pos.y + s.dy, w + 3, ink);
    p.line(canvas, pos.x, pos.y, pos.x + s.dx, pos.y + s.dy, w, style.fill);
  }
}

/** Collision-boundary visualisation for the developer playground. */
export function drawBodyDebug(canvas: SkCanvas, p: Painter, b: PhysicsBody, alpha: number): void {
  const pos = interpolated(b, alpha);
  const s = b.shape;
  const color = b.isSensor ? '#FFB52A' : b.type === 'static' ? '#22C55E' : b.type === 'kinematic' ? '#19A7E8' : '#FF4B4B';
  if (s.kind === 'circle') p.ring(canvas, pos.x, pos.y, s.radius, 1.5, color);
  else if (s.kind === 'rect') p.rectOutline(canvas, pos.x - s.width / 2, pos.y - s.height / 2, s.width, s.height, 1.5, color);
  else p.line(canvas, pos.x, pos.y, pos.x + s.dx, pos.y + s.dy, 1.5, color);
  if (b.type !== 'static') p.line(canvas, pos.x, pos.y, pos.x + b.velocity.x * 0.08, pos.y + b.velocity.y * 0.08, 1.5, '#FFFFFF', 0.8);
}
