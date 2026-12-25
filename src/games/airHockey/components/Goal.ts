import type { SkCanvas } from '@shopify/react-native-skia';
import type { QualityProfile } from '../../shared/performance/GraphicsQuality';
import type { Painter } from '../../shared/rendering/Painter';
import { Gfx, darken, lighten } from '../../shared/rendering/premium/Gfx';
import type { AirHockeyPhysicsParams } from '../AirHockeyConfig';
import { BOTTOM_Y, CENTER_X, TOP_Y } from '../AirHockeyGeometry';
import type { AirHockeyTheme } from '../AirHockeyThemes';

/** A goal mouth: a deep recessed slot in the end rail, two metal posts, and a light that floods the slot when a goal is scored. `lit` is 0..1. */
export function drawGoal(canvas: SkCanvas, p: Painter, g: Gfx, theme: AirHockeyTheme, params: AirHockeyPhysicsParams, top: boolean, lit: number, accent: string, q: QualityProfile): void {
  const y = top ? TOP_Y : BOTTOM_Y;
  const w = params.goalWidth;
  const slotY = top ? y - 16 : y;
  if (q.gradients) g.vGradRRect(canvas, CENTER_X - w / 2, slotY, w, 16, 3, top ? [[0, '#000000'], [1, '#12151D']] : [[0, '#12151D'], [1, '#000000']]);
  else p.rect(canvas, CENTER_X - w / 2, slotY, w, 16, '#05060A');
  if (lit > 0) {
    p.rect(canvas, CENTER_X - w / 2, slotY, w, 16, theme.goalGlow, 0.85 * lit);
    if (q.gradients) {
      g.glow(canvas, CENTER_X, y + (top ? 12 : -12), w * 0.75, theme.goalGlow, 0.55 * lit);
      for (let i = 1; i <= 3; i++) p.rect(canvas, CENTER_X - w / 2 + 4, top ? y + (i - 1) * 9 : y - i * 9, w - 8, 9, theme.goalGlow, 0.22 * lit * (1 - (i - 1) / 3));
    }
  } else if (q.gradients) {
    p.rect(canvas, CENTER_X - w / 2, top ? y - 3 : y, w, 3, accent, theme.glow ? 0.95 : 0.55);
  }
  for (const sx of [-1, 1]) {
    const px = CENTER_X + sx * (w / 2);
    if (q.gradients) g.sphere(canvas, px, y, params.postRadius, theme.rail); else p.circle(canvas, px, y, params.postRadius, theme.rail);
    p.ring(canvas, px, y, params.postRadius - 0.5, 1.6, darken(theme.rail, 0.6), 0.9);
    if (q.decorations) p.circle(canvas, px - params.postRadius * 0.3, y - params.postRadius * 0.34, params.postRadius * 0.28, lighten(theme.rail, 0.85), 0.85);
  }
}
