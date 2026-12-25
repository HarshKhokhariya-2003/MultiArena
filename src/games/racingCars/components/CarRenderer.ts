import { Skia, type SkCanvas } from '@shopify/react-native-skia';
import type { Painter } from '../../shared/rendering/Painter';
import { Gfx, darken, lighten } from '../../shared/rendering/premium/Gfx';
import type { CarUnit } from '../RacingCarsTypes';

/**
 * Top-down car in local car space (nose toward +x): soft contact shadow, wheels with rims that turn with the steering,
 * a lit body with a hood highlight and racing stripe, a glass canopy with a roof reflection, mirrors, a wing, working
 * head and brake lights (with beam / glow) and a nitro flame. Original shapes only.
 */
export function drawCar(c: SkCanvas, p: Painter, g: Gfx, car: CarUnit, time: number, detail: boolean, flash: boolean): void {
  const b = car.model.body;
  const L = b.length;
  const W = b.width;
  const lit = detail;
  c.save();
  c.translate(car.x, car.y);
  c.rotate((car.heading * 180) / Math.PI, 0, 0);
  // Contact shadow, offset away from the light.
  if (lit) g.shadow(c, 2, 3, L * 0.62, W * 0.62, 4, 0.5); else p.roundRect(c, -L / 2 + 2, -W / 2 + 3, L, W, 5, '#000000', 0.28);
  // Headlight beams.
  if (lit && car.speed > 0.5) c.drawPath(beam(L, W), g.radialPaint(L / 2, 0, L * 1.2, [[0, '#FFF6C233'], [1, '#FFF6C200']]));
  // Wheels: front pair turns with the steering angle.
  const wr = b.wheel;
  const wx = L * 0.3;
  const wy = W / 2 + 0.6;
  const wheel = (x: number, y: number, ang: number): void => {
    c.save(); c.translate(x, y); c.rotate((ang * 180) / Math.PI, 0, 0);
    p.roundRect(c, -wr, -wr * 0.55, wr * 2, wr * 1.1, 1.8, '#101015');
    p.roundRect(c, -wr * 0.55, -wr * 0.55, wr * 1.1, wr * 1.1, 1.2, '#4A4C5A', 0.95);
    if (detail) { const k = ((car.wheelRot * 3) % 1) * wr; p.rect(c, -wr + k, -wr * 0.5, 0.9, wr, '#2A2B34', 0.9); }
    c.restore();
  };
  wheel(wx, -wy, car.steer); wheel(wx, wy, car.steer); wheel(-wx, -wy, 0); wheel(-wx, wy, 0);
  // Body.
  const body = flash && Math.floor(time * 14) % 2 === 0 ? '#FFFFFF' : car.color;
  const noseL = L * b.nose * 0.5;
  if (lit) {
    g.vGradRRect(c, -L / 2, -W / 2, L, W, 5, [[0, lighten(body, 0.32)], [0.45, body], [1, darken(body, 0.42)]]);
    g.vGradRRect(c, L / 2 - noseL, -W * 0.36, noseL, W * 0.72, 4, [[0, lighten(body, 0.3)], [0.5, body], [1, darken(body, 0.4)]]);
  } else {
    p.roundRect(c, -L / 2, -W / 2, L, W, 5, body);
    p.roundRect(c, L / 2 - noseL, -W * 0.36, noseL, W * 0.72, 4, body);
  }
  p.roundRectOutline(c, -L / 2, -W / 2, L, W, 5, 0.9, '#000000', 0.45);
  if (b.stripe) { p.rect(c, -L / 2 + 2, -1.8, L - 4, 3.6, car.model.secondary, 0.95); p.rect(c, -L / 2 + 2, -1.8, L - 4, 1, '#FFFFFF', 0.3); }
  p.roundRect(c, -L / 2 + 2, -W / 2 + 1.2, L - 4, W * 0.18, 2, '#FFFFFF', 0.2); // hood sheen
  // Air intake and vents.
  p.rect(c, L * 0.22, -W * 0.14, L * 0.12, W * 0.28, '#10121A', 0.7);
  // Canopy: dark glass with a bright reflection and a roof.
  const cx = -L * 0.04 + L * b.cabin;
  p.roundRect(c, cx - L * 0.2, -W * 0.34, L * 0.4, W * 0.68, 3.4, '#161B28');
  p.roundRect(c, cx + L * 0.02, -W * 0.3, L * 0.14, W * 0.6, 2, '#8FD3FF', 0.8);
  p.roundRect(c, cx - L * 0.15, -W * 0.26, L * 0.15, W * 0.52, 2.4, darken(body, 0.2));
  p.line(c, cx + L * 0.03, -W * 0.22, cx + L * 0.12, -W * 0.22, 1, '#FFFFFF', 0.7);
  // Mirrors.
  p.roundRect(c, cx + L * 0.12, -W / 2 - 1.2, 3.2, 2.4, 1, darken(body, 0.3)); p.roundRect(c, cx + L * 0.12, W / 2 - 1.2, 3.2, 2.4, 1, darken(body, 0.3));
  if (b.spoiler) {
    p.rect(c, -L / 2 - 2.2, -W / 2 - 1, 3.6, W + 2, '#12131A');
    p.rect(c, -L / 2 - 2.2, -W / 2 - 1, 1.3, W + 2, car.model.secondary, 0.95);
    p.rect(c, -L / 2 - 2.6, -W / 2 - 1.4, 0.8, 1.6, '#12131A'); p.rect(c, -L / 2 - 2.6, W / 2 - 0.2, 0.8, 1.6, '#12131A');
  }
  // Head lamps always; brake lights glow when braking.
  for (const s of [-1, 1]) { p.circle(c, L / 2 - 1.6, s * W * 0.32, 1.9, '#FFF6C2'); p.circle(c, L / 2 - 1.6, s * W * 0.32, 0.8, '#FFFFFF'); }
  const tail = car.braking ? '#FF2D2D' : '#8A1F28';
  p.rect(c, -L / 2, -W * 0.38, 1.8, W * 0.22, tail); p.rect(c, -L / 2, W * 0.16, 1.8, W * 0.22, tail);
  if (car.braking && detail) { g.glow(c, -L / 2 - 1, -W * 0.27, 10, '#FF2D2D', 0.8); g.glow(c, -L / 2 - 1, W * 0.27, 10, '#FF2D2D', 0.8); }
  if (car.nitroLevel > 0.2) {
    const f = 7 + 8 * car.nitroLevel + Math.sin(time * 60) * 1.6;
    if (lit) g.glow(c, -L / 2 - f * 0.5, 0, f * 1.3, '#3DD6FF', 0.7);
    p.roundRect(c, -L / 2 - f, -2.8, f, 5.6, 2.8, '#3DD6FF', 0.85);
    p.roundRect(c, -L / 2 - f * 0.6, -1.4, f * 0.6, 2.8, 1.4, '#FFFFFF', 0.95);
  }
  c.restore();
}

/** Small ring marking each car, in the player's colour, so two similar cars are easy to tell apart in the shared view. */
export function drawCarTag(c: SkCanvas, p: Painter, car: CarUnit, color: string, label: string): void {
  p.ring(c, car.x, car.y, car.spec.length * 0.62, 1.6, color, 0.9);
  p.text(c, label, car.x, car.y - car.spec.length * 0.75, 9, color, 'center', 0.95);
}

import type { SkPath } from '@shopify/react-native-skia';
const beams = new Map<string, SkPath>();
function beam(L: number, W: number): SkPath {
  const key = `${L}|${W}`;
  let path = beams.get(key);
  if (!path) {
    const b = Skia.PathBuilder.Make();
    b.moveTo(L / 2, -W * 0.3); b.lineTo(L / 2 + L * 1.1, -W * 0.7); b.lineTo(L / 2 + L * 1.1, W * 0.7); b.lineTo(L / 2, W * 0.3); b.close();
    path = b.build();
    beams.set(key, path);
  }
  return path;
}
