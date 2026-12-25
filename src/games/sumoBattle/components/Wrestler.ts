import type { SkCanvas } from '@shopify/react-native-skia';
import type { QualityProfile } from '../../shared/performance/GraphicsQuality';
import type { Painter } from '../../shared/rendering/Painter';
import { Gfx, darken, lighten } from '../../shared/rendering/premium/Gfx';
import type { SumoAction } from '../SumoBattleTypes';

export type WrestlerLook = { skin: string; mawashi: string; ring: string };

/**
 * A sumo wrestler seen from above at a slight tilt: planted feet that step as he walks, a heavy shaded torso with a
 * belly, a belt (mawashi) with a hanging apron, arms that swing, brace or push, and a head with a topknot and a face
 * that turns toward the screen when he faces down. The pose follows the action so charge, guard and stagger read at a glance.
 */
export function drawWrestler(canvas: SkCanvas, p: Painter, g: Gfx, x: number, y: number, r: number, face: number, action: SumoAction, look: WrestlerLook, stride: number, time: number, scale: number, q: QualityProfile): void {
  if (scale <= 0.03) return;
  const breathe = action === 'idle' ? 1 + Math.sin(time * 2.4) * 0.018 : 1;
  const R = r * scale * 1.1 * breathe;
  const fx = Math.cos(face); const fy = Math.sin(face);
  const sx = -fy; const sy = fx;
  const lunge = action === 'charge' ? 0.2 * R : action === 'recover' ? -0.07 * R : action === 'guard' ? -0.05 * R : 0;
  const tilt = action === 'stagger' ? Math.sin(time * 40) * 1.6 : 0;
  const cx = x + fx * lunge + tilt;
  const cy = y + fy * lunge;
  const skin = look.skin;
  const dark = darken(skin, 0.38);

  if (q.shadows) g.shadow(canvas, x + R * 0.1, y + R * 0.34, R * 1.12, R * 0.9, 5.5, 0.5);
  if (q.gradients) g.glow(canvas, x, y, R * 1.6, look.ring, 0.22 * scale);
  p.ring(canvas, x, y, R * 1.12, 2, look.ring, 0.9 * scale);

  // feet: alternate steps along the facing direction
  const step = action === 'walk' ? Math.sin(stride * 0.22) : 0;
  const spread = action === 'guard' ? 0.62 : action === 'charge' ? 0.5 : 0.46;
  for (const side of [-1, 1]) {
    const fwd = (action === 'charge' ? 0.62 : 0.34) + step * side * 0.3;
    const fxp = cx + sx * side * R * spread + fx * R * fwd;
    const fyp = cy + sy * side * R * spread + fy * R * fwd;
    p.circle(canvas, fxp + 1.4, fyp + 2.4, R * 0.24, '#000000', 0.3);
    if (q.gradients) g.sphere(canvas, fxp, fyp, R * 0.23, darken(skin, 0.08)); else p.circle(canvas, fxp, fyp, R * 0.23, skin);
  }

  // arms behind the torso edge: shoulder → fist
  const swing = action === 'walk' ? Math.sin(stride * 0.22) * 0.5 : 0;
  const guard = action === 'guard';
  for (const side of [-1, 1]) {
    const reach = guard ? 0.6 : action === 'charge' ? 0.85 : action === 'stagger' ? 0.1 : 0.34 + swing * side * 0.4;
    const spreadA = guard ? 0.5 : action === 'charge' ? 0.55 : 0.88;
    const ax = cx + sx * side * R * spreadA + fx * R * reach;
    const ay = cy + sy * side * R * spreadA + fy * R * reach;
    p.line(canvas, cx + sx * side * R * 0.55, cy + sy * side * R * 0.55, ax + 1.2, ay + 2, R * 0.38, '#000000', 0.18);
    p.line(canvas, cx + sx * side * R * 0.55, cy + sy * side * R * 0.55, ax, ay, R * 0.36, skin);
    p.line(canvas, cx + sx * side * R * 0.55 - fx * 0, cy + sy * side * R * 0.55, ax, ay, R * 0.12, lighten(skin, 0.25), 0.7);
    if (q.gradients) g.sphere(canvas, ax, ay, R * 0.21, skin); else p.circle(canvas, ax, ay, R * 0.21, skin);
  }

  // torso
  if (q.gradients) g.sphere(canvas, cx, cy, R, skin); else p.circle(canvas, cx, cy, R, skin);
  p.ring(canvas, cx, cy, R - 0.8, 1.6, dark, 0.55);
  // belly highlight + navel when facing the screen
  const bellyFace = Math.max(0, fy);
  p.circle(canvas, cx + fx * R * 0.12, cy + fy * R * 0.12 - R * 0.05, R * 0.46, lighten(skin, 0.2), 0.3);
  if (bellyFace > 0.2) p.circle(canvas, cx + fx * R * 0.35, cy + fy * R * 0.35, R * 0.04, dark, 0.7 * bellyFace);
  // mawashi: band around the waist plus an apron toward the facing direction
  p.ring(canvas, cx, cy, R * 0.66, R * 0.3, look.mawashi, 0.96);
  p.ring(canvas, cx, cy, R * 0.66 + R * 0.13, 1.4, lighten(look.mawashi, 0.5), 0.6);
  p.ring(canvas, cx, cy, R * 0.66 - R * 0.13, 1.2, darken(look.mawashi, 0.5), 0.6);
  p.line(canvas, cx + fx * R * 0.5, cy + fy * R * 0.5, cx + fx * R * 0.88, cy + fy * R * 0.88, R * 0.3, look.mawashi);
  p.line(canvas, cx + fx * R * 0.5, cy + fy * R * 0.5, cx + fx * R * 0.88, cy + fy * R * 0.88, R * 0.1, lighten(look.mawashi, 0.45), 0.6);

  // head with topknot, leading toward the facing direction
  const hx = cx + fx * R * 0.3; const hy = cy + fy * R * 0.3 - R * 0.06;
  const hr = R * 0.36;
  if (q.shadows) p.circle(canvas, hx + 1, hy + 2.4, hr, '#000000', 0.25);
  if (q.gradients) g.sphere(canvas, hx, hy, hr, skin); else p.circle(canvas, hx, hy, hr, skin);
  const front = fy; // >0 facing the viewer: show the face; <0: show the back of the head
  p.circle(canvas, hx + sx * hr * 0.95, hy + sy * hr * 0.95, hr * 0.2, skin); // ears
  p.circle(canvas, hx - sx * hr * 0.95, hy - sy * hr * 0.95, hr * 0.2, skin);
  if (front < 0.35) { // hair seen from behind/above, with the knot
    p.circle(canvas, hx - fx * hr * 0.1, hy - fy * hr * 0.1, hr * 0.92, '#1B1410', 0.95);
    p.circle(canvas, hx - fx * hr * 0.75, hy - fy * hr * 0.75, hr * 0.38, '#2A211A');
    p.circle(canvas, hx - fx * hr * 0.55 - hr * 0.2, hy - fy * hr * 0.55 - hr * 0.25, hr * 0.14, '#FFFFFF', 0.25);
  }
  if (front > -0.2) { // face: eyes, brow, mouth
    const a = Math.min(1, 0.4 + front);
    const ex = fx * hr * 0.28; const ey = fy * hr * 0.28 + hr * 0.1;
    for (const side of [-1, 1]) {
      p.circle(canvas, hx + sx * side * hr * 0.38 + ex, hy + sy * side * hr * 0.38 + ey, hr * 0.12, '#1B1410', a);
      p.line(canvas, hx + sx * side * hr * 0.55 + ex, hy + sy * side * hr * 0.55 + ey - hr * 0.2, hx + sx * side * hr * 0.2 + ex, hy + sy * side * hr * 0.2 + ey - hr * 0.26 + (action === 'charge' ? hr * 0.12 * side * -1 : 0), 1.6, '#1B1410', a * 0.9);
    }
    const open = action === 'charge' || action === 'winded';
    p.line(canvas, hx + sx * hr * 0.22 + ex, hy + sy * hr * 0.22 + ey + hr * 0.5, hx - sx * hr * 0.22 + ex, hy - sy * hr * 0.22 + ey + hr * 0.5, open ? 3 : 1.8, '#5A2418', a);
    p.circle(canvas, hx + ex, hy + ey + hr * 0.28, hr * 0.09, darken(skin, 0.2), a * 0.7);
  }
  if (q.decorations) p.circle(canvas, hx - hr * 0.35, hy - hr * 0.42, hr * 0.18, '#FFFFFF', 0.3);

  if (guard) {
    p.ring(canvas, cx + fx * R * 0.2, cy + fy * R * 0.2, R * 1.2, 3, '#6EC1FF', 0.85);
    p.ring(canvas, cx + fx * R * 0.2, cy + fy * R * 0.2, R * 1.3, 6, '#6EC1FF', 0.2);
  }
  if (action === 'charge') for (let i = 1; i <= 4; i++) p.circle(canvas, cx - fx * i * R * 0.5, cy - fy * i * R * 0.5 + 3, R * (0.7 - i * 0.12), '#E8D9B5', 0.18 / i * 2); // dust kick
  if (action === 'winded') for (let i = 0; i < 3; i++) p.circle(canvas, cx + sx * (i - 1) * R * 0.4, cy - R - 6 - i * 2, 2.5, '#FFFFFF', 0.85);
}
