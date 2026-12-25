import { Skia, type SkCanvas, type SkImage, type SkPaint } from '@shopify/react-native-skia';

const spritePaint: SkPaint = Skia.Paint();

/** Draw `image` centred at (x, y) scaled to w x h, optionally rotated. Works for any local texture (useImage). */
export function drawSprite(canvas: SkCanvas, image: SkImage, x: number, y: number, w: number, h: number, rotation = 0, alpha = 1): void {
  spritePaint.setAlphaf(alpha);
  canvas.save();
  canvas.translate(x, y);
  if (rotation !== 0) canvas.rotate((rotation * 180) / Math.PI, 0, 0);
  canvas.drawImageRect(image, Skia.XYWHRect(0, 0, image.width(), image.height()), Skia.XYWHRect(-w / 2, -h / 2, w, h), spritePaint);
  canvas.restore();
}

/** Render a texture once into an offscreen surface and keep the resulting image. Returns null if no GPU surface exists. */
export function makeTexture(size: number, draw: (canvas: SkCanvas) => void): SkImage | null {
  const surface = Skia.Surface.MakeOffscreen(size, size);
  if (!surface) return null;
  const canvas = surface.getCanvas();
  draw(canvas);
  surface.flush();
  return surface.makeImageSnapshot();
}
