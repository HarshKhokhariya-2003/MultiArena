import type { SkCanvas } from '@shopify/react-native-skia';
import type { QualityProfile } from '../../shared/performance/GraphicsQuality';
import type { Painter } from '../../shared/rendering/Painter';
import type { Gfx } from '../../shared/rendering/premium/Gfx';
import type { AirHockeyPhysicsParams } from '../AirHockeyConfig';
import { BOTTOM_Y, CENTER_X, TOP_Y } from '../AirHockeyGeometry';
import type { AirHockeyTheme } from '../AirHockeyThemes';

const INK = '#0B0B0F';

/** A goal mouth in the flat style: a black slot cut into the frame with the owner's colour bar, black posts, and a bright flood when scored. `lit` is 0..1. */
export function drawGoal(canvas: SkCanvas, p: Painter, _g: Gfx, theme: AirHockeyTheme, params: AirHockeyPhysicsParams, top: boolean, lit: number, accent: string, _q: QualityProfile): void {
  const y = top ? TOP_Y : BOTTOM_Y;
  const w = params.goalWidth;
  const slotY = top ? y - 16 : y;
  p.rect(canvas, CENTER_X - w / 2, slotY, w, 16, INK);
  p.rect(canvas, CENTER_X - w / 2 + 3, top ? y - 6 : y + 2, w - 6, 4, accent);
  if (lit > 0) {
    p.rect(canvas, CENTER_X - w / 2, slotY, w, 16, theme.goalGlow, 0.9 * lit);
    for (let i = 1; i <= 3; i++) p.rect(canvas, CENTER_X - w / 2 + 4, top ? y + (i - 1) * 9 : y - i * 9, w - 8, 9, theme.goalGlow, 0.3 * lit * (1 - (i - 1) / 3));
  }
  for (const sx of [-1, 1]) {
    const px = CENTER_X + sx * (w / 2);
    p.circle(canvas, px, y, params.postRadius + 2, INK);
    p.circle(canvas, px, y, params.postRadius - 1, '#FFFFFF');
  }
}
