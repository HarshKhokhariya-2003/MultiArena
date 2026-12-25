import { Skia, type SkCanvas, type SkPath } from '@shopify/react-native-skia';
import type { QualityProfile } from '../../shared/performance/GraphicsQuality';
import type { Painter } from '../../shared/rendering/Painter';
import { Gfx, darken, lighten } from '../../shared/rendering/premium/Gfx';

export type SpinnerLook = { primary: string; secondary: string; blades: number };

/** Number of blades per spinner type, so each silhouette differs. */
export const BLADES: Record<string, number> = { striker: 3, guardian: 6, cyclone: 5, titan: 4, phantom: 3, balance: 4 };

/** Visual-only enlargement: the drawn blades reach a little past the collision circle, which stays unchanged. */
export const VISUAL_SCALE = 1.14;

const bladePaths = new Map<string, SkPath>();
/**
 * One curved fin in unit space (pointing along +x, inner edge at 0.28, tip at 1). The sweep differs with the blade
 * count so a 3-blade striker looks sharp and a 6-blade guardian looks like a shield.
 */
function bladePath(n: number): SkPath {
  const key = String(n);
  let path = bladePaths.get(key);
  if (!path) {
    const b = Skia.PathBuilder.Make();
    const span = (Math.PI * 2) / n;
    const lead = span * 0.5;
    const trail = -span * 0.34;
    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const r = 0.28 + 0.72 * t;
      const a = lead * Math.pow(t, 1.5);
      if (i === 0) b.moveTo(Math.cos(a) * r, Math.sin(a) * r); else b.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    for (let i = steps; i >= 0; i--) {
      const t = i / steps;
      const r = 0.28 + 0.72 * t;
      const a = trail + span * 0.2 * t;
      b.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    b.close();
    path = b.build();
    bladePaths.set(key, path);
  }
  return path;
}

/**
 * One spinning top seen from above, lit from the upper left: soft ground shadow, gunmetal base, curved attack blades
 * in the owner's colour with metal edges, a counter-rotating slotted ring, a domed core, and a fixed specular
 * crescent that does not turn with the top (so the light stays put while the metal spins under it).
 * `spin` is the rotation angle, `energy` (0..1) dims the ghosting and wobbles a dying top, `boost` (0..1) adds streaks.
 */
export function drawSpinner(canvas: SkCanvas, p: Painter, g: Gfx, x: number, y: number, r: number, spin: number, look: SpinnerLook, team: string, energy: number, boost: number, scale: number, vx: number, vy: number, time: number, q: QualityProfile): void {
  if (scale <= 0.02) return;
  const wobble = energy < 0.2 ? Math.sin(time * 40) * (1 - energy / 0.2) * 1.4 : 0;
  const cx = x + wobble;
  const R = r * scale * VISUAL_SCALE;
  const n = look.blades;

  // team-coloured light on the floor, then the soft shadow
  if (q.gradients) g.glow(canvas, cx, y, R * 1.7, team, 0.28 * scale);
  if (q.shadows) g.shadow(canvas, cx + R * 0.16, y + R * 0.3, R * 0.95, R * 0.8, 5, 0.5);

  if (boost > 0.02) {
    const sp = Math.hypot(vx, vy) || 1;
    const nx = vx / sp;
    const ny = vy / sp;
    for (let i = 1; i <= 5; i++) {
      p.circle(canvas, cx - nx * i * R * 0.42, y - ny * i * R * 0.42, R * (1 - i * 0.14), look.secondary, 0.26 * boost / i);
    }
    p.ring(canvas, cx, y, R + 4, 3, look.secondary, 0.75 * boost);
  }

  canvas.save();
  canvas.translate(cx, y);
  canvas.scale(R, R);
  const u = 1 / R; // one screen-ish unit in local space, to keep line widths constant

  // gunmetal base with a lit rim
  if (q.gradients) canvas.drawCircle(0, 0, 1, g.linearPaint(-1, -1, 1, 1, [[0, '#EEF2F8'], [0.3, '#8993A3'], [0.7, '#2D3440'], [1, '#12151B']]));
  else canvas.drawCircle(0, 0, 1, p.fillPaint('#4A5260'));
  canvas.drawCircle(0, 0, 0.9, p.fillPaint('#171B22'));

  // blur ghosts (spinning fast and still alive)
  canvas.save();
  canvas.rotate(((spin) * 180) / Math.PI, 0, 0);
  if (q.decorations && energy > 0.15) {
    for (let k = 2; k >= 1; k--) {
      canvas.save();
      canvas.rotate(-k * 11, 0, 0);
      for (let i = 0; i < n; i++) {
        canvas.save();
        canvas.rotate((i * 360) / n, 0, 0);
        canvas.drawPath(bladePath(n), p.fillPaint(look.primary, 0.17 * energy / k));
        canvas.restore();
      }
      canvas.restore();
    }
  }
  // blades
  for (let i = 0; i < n; i++) {
    canvas.save();
    canvas.rotate((i * 360) / n, 0, 0);
    const path = bladePath(n);
    if (q.gradients) canvas.drawPath(path, g.linearPaint(0.2, -0.5, 1, 0.7, [[0, lighten(look.primary, 0.45)], [0.5, look.primary], [1, darken(look.primary, 0.5)]]));
    else canvas.drawPath(path, p.fillPaint(look.primary));
    canvas.drawPath(path, p.strokePaint(lighten(look.primary, 0.7), 2.2 * u, 0.85));
    canvas.drawCircle(0.88, 0.04, 0.07, p.fillPaint(look.secondary)); // tip stud
    canvas.restore();
  }
  canvas.restore();

  // slotted inner ring turning the other way
  canvas.save();
  canvas.rotate((-spin * 1.4 * 180) / Math.PI, 0, 0);
  canvas.drawCircle(0, 0, 0.6, q.gradients ? g.linearPaint(-0.6, -0.6, 0.6, 0.6, [[0, '#E6EBF2'], [0.5, '#7E8898'], [1, '#2A303B']]) : p.fillPaint('#7E8898'));
  canvas.drawCircle(0, 0, 0.5, p.fillPaint('#1A1E26'));
  for (let i = 0; i < 6; i++) {
    canvas.save();
    canvas.rotate(i * 60, 0, 0);
    canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(0.42, -0.05, 0.14, 0.1), 0.03, 0.03), p.fillPaint(look.secondary, 0.9));
    canvas.restore();
  }
  canvas.restore();

  // domed core
  canvas.drawCircle(0, 0, 0.32, p.fillPaint('#0B0D12'));
  if (q.gradients) canvas.drawCircle(0, 0, 0.26, g.radialPaint(-0.08, -0.1, 0.4, [[0, lighten(look.secondary, 0.75)], [0.5, look.secondary], [1, darken(look.secondary, 0.55)]]));
  else canvas.drawCircle(0, 0, 0.26, p.fillPaint(look.secondary));
  canvas.drawCircle(0, 0, 0.07, p.fillPaint('#0B0D12', 0.8));

  // fixed specular crescent (does not rotate) + rim catch-light
  if (q.decorations) {
    canvas.drawArc(Skia.XYWHRect(-0.93, -0.93, 1.86, 1.86), 195, 80, false, p.strokePaint('#FFFFFF', 0.07, 0.55));
    canvas.drawCircle(-0.34, -0.38, 0.09, p.fillPaint('#FFFFFF', 0.45));
  }
  canvas.restore();
  // team ring just under the rim so each side stays identifiable
  p.ring(canvas, cx, y, R + 2.2, 2, team, 0.95 * scale);
}
