import { Skia, TileMode, type SkCanvas } from '@shopify/react-native-skia';
import type { QualityProfile } from '../performance/GraphicsQuality';
import type { ArenaBounds } from '../physics/PhysicsWorld';
import type { Painter } from './Painter';

export type ArenaStyle = {
  background: string;
  backgroundBottom?: string;
  floor: string;
  line: string;
  border: string;
  borderWidth?: number;
  radius?: number;
  /** Draw a centre line (dashed look) and circle. */
  centerLine?: 'horizontal' | 'vertical' | null;
  centerCircle?: boolean;
};

const gradientCache = new Map<string, ReturnType<typeof Skia.Paint>>();

/** Vertical-gradient backdrop (flat colour when gradients are off or no second colour is given). */
export function drawBackdrop(canvas: SkCanvas, p: Painter, width: number, height: number, top: string, bottom: string | undefined, q: QualityProfile): void {
  if (q.gradients && bottom) {
    const key = `${top}|${bottom}|${height}`;
    let paint = gradientCache.get(key);
    if (!paint) {
      paint = Skia.Paint();
      paint.setShader(Skia.Shader.MakeLinearGradient({ x: 0, y: 0 }, { x: 0, y: height }, [Skia.Color(top), Skia.Color(bottom)], null, TileMode.Clamp));
      gradientCache.set(key, paint);
    }
    canvas.drawRect(Skia.XYWHRect(0, 0, width, height), paint);
  } else {
    p.rect(canvas, 0, 0, width, height, top);
  }
}

/** Paints the backdrop, the playing floor with its outline, and optional centre markings. */
export function drawArena(canvas: SkCanvas, p: Painter, width: number, height: number, bounds: ArenaBounds, style: ArenaStyle, q: QualityProfile): void {
  drawBackdrop(canvas, p, width, height, style.background, style.backgroundBottom, q);
  const r = style.radius ?? 18;
  if (q.shadows) p.roundRect(canvas, bounds.x + q.shadowOffset, bounds.y + q.shadowOffset + 2, bounds.width, bounds.height, r, 'rgba(0,0,0,0.30)');
  p.roundRect(canvas, bounds.x, bounds.y, bounds.width, bounds.height, r, style.floor);
  if (style.centerLine === 'horizontal') p.line(canvas, bounds.x, bounds.y + bounds.height / 2, bounds.x + bounds.width, bounds.y + bounds.height / 2, 3, style.line, 0.7);
  if (style.centerLine === 'vertical') p.line(canvas, bounds.x + bounds.width / 2, bounds.y, bounds.x + bounds.width / 2, bounds.y + bounds.height, 3, style.line, 0.7);
  if (style.centerCircle) p.ring(canvas, bounds.x + bounds.width / 2, bounds.y + bounds.height / 2, Math.min(bounds.width, bounds.height) * 0.14, 3, style.line, 0.7);
  p.roundRectOutline(canvas, bounds.x, bounds.y, bounds.width, bounds.height, r, style.borderWidth ?? 5, style.border);
}
