import type { SkCanvas } from '@shopify/react-native-skia';
import type { QualityProfile } from '../../shared/performance/GraphicsQuality';
import { Skia } from '@shopify/react-native-skia';
import type { Painter } from '../../shared/rendering/Painter';
import { Gfx, darken, lighten } from '../../shared/rendering/premium/Gfx';
import { SWORD_BALANCE as B } from '../SwordDuelConfig';
import type { Fighter } from '../SwordDuelTypes';

export type FighterLook = { armor: string; accent: string; ring: string };

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Blade angle for the fighter's current state, relative to where they face. Also returns how far the blade has swept (for the trail). */
export function bladeAngle(f: Fighter): { angle: number; from: number; to: number } {
  const ts = f.spec.timeScale;
  switch (f.state) {
    case 'attackWindup': {
      const spec = f.attack === 'heavy' ? B.heavy : B.light;
      const t = Math.min(1, f.stateT / (spec.windup * ts));
      const back = f.attack === 'heavy' ? 2.5 : 1.7;
      return { angle: lerp(0.7, back, t), from: back, to: back };
    }
    case 'attacking': {
      const spec = f.attack === 'heavy' ? B.heavy : B.light;
      const t = Math.min(1, f.stateT / (spec.active * ts));
      const back = f.attack === 'heavy' ? 2.5 : 1.7;
      return { angle: lerp(back, -back * 0.7, t), from: back, to: -back * 0.7 };
    }
    case 'attackRecovery': return { angle: lerp(-1.2, 0.7, Math.min(1, Math.max(0, f.stateT) / ((f.attack === 'heavy' ? B.heavy : B.light).recovery * ts))), from: 0, to: 0 };
    case 'blocking': return { angle: Math.PI / 2, from: 0, to: 0 };
    case 'hitStun': return { angle: 1.4, from: 0, to: 0 };
    case 'guardBreak': return { angle: 2.2, from: 0, to: 0 };
    case 'defeated': return { angle: 2.8, from: 0, to: 0 };
    default: return { angle: 0.7, from: 0, to: 0 };
  }
}

/** Visual enlargement of the fighter art over the collision radius (hit detection is unchanged). */
const VIS = 1.32;

/**
 * A top-down duellist drawn in a local frame (+x = facing): cape, boots that step, shaded cuirass with pauldrons,
 * a helmet with a visor and plume, a bladed sword with a crossguard that follows the combat state, and a round shield
 * that swings forward to block. A translucent sector shows the swing; hit-stun flashes; the defeated fade and grey out.
 */
export function drawFighter(canvas: SkCanvas, p: Painter, g: Gfx, f: Fighter, x: number, y: number, moving: number, look: FighterLook, time: number, win: boolean, q: QualityProfile): void {
  const r = B.fighterRadius;
  const S = (r * VIS) / 16; // local units are "fighter radius = 16"
  const down = f.state === 'defeated';
  const shake = f.state === 'hitStun' ? Math.sin(time * 70) * 1.4 : 0;
  const cx = x + shake;
  const fx = Math.cos(f.face); const fy = Math.sin(f.face);
  const alpha = down ? 0.55 : 1;
  const flash = f.state === 'hitStun' && Math.floor(time * 24) % 2 === 0;
  const armor = flash ? '#FFFFFF' : down ? '#8A8F99' : look.armor;
  const accent = look.accent;

  if (q.shadows) g.shadow(canvas, cx + r * 0.2, y + r * 0.55, r * 1.25, r * 1.0, 5, 0.45 * alpha);
  if (q.gradients) g.glow(canvas, x, y, r * 2.1, look.ring, 0.2 * alpha);
  p.ring(canvas, x, y, r * 1.18, 2.2, look.ring, alpha);
  if (f.state === 'dodging' && q.decorations) for (let i = 1; i <= 4; i++) p.circle(canvas, x - f.dodgeDx * i * 10, y - f.dodgeDy * i * 10, r * (1.05 - i * 0.18), look.armor, 0.22 / i);
  if (f.attackHeld && f.attackHeldT > 0.07 && !f.heavyDone) p.ring(canvas, x, y, r * 1.4, 3, '#FFD84A', Math.min(1, f.attackHeldT / B.heavyHold));

  const blade = bladeAngle(f);
  const len = (f.attack === 'heavy' ? B.heavy.range : B.light.range) * 0.85;
  // world-space hand for the swing sector
  const sxv = -fy; const syv = fx;
  const hw = { x: cx + sxv * r * VIS * -0.75 + fx * r * VIS * 0.3, y: y + syv * r * VIS * -0.75 + fy * r * VIS * 0.3 };
  if (f.state === 'attacking' && q.decorations) {
    const a0 = (f.face + Math.min(blade.from, blade.angle)) * 180 / Math.PI;
    const sweep = Math.abs(blade.from - blade.angle) * 180 / Math.PI;
    const oval = Skia.XYWHRect(hw.x - len, hw.y - len, len * 2, len * 2);
    canvas.drawArc(oval, a0, sweep, true, p.fillPaint('#FFFFFF', 0.2));
    canvas.drawArc(oval, a0, sweep, false, p.strokePaint('#FFFFFF', 2.4, 0.7));
  }

  canvas.save();
  canvas.translate(cx, y);
  canvas.rotate((f.face * 180) / Math.PI, 0, 0);
  canvas.scale(S, S);
  const u = 1 / S;
  const A = alpha;
  const blocking = f.state === 'blocking';
  const step = moving > 0.4 ? Math.sin(time * 14) : 0;

  // cape
  canvas.drawPath(capePath(Math.round(step * 2)), p.fillPaint(darken(accent, 0.25), 0.9 * A));
  // boots
  for (const side of [-1, 1]) canvas.drawOval(Skia.XYWHRect(3 + step * side * 3 - 4.2, side * 6.2 - 2.8, 8.4, 5.6), p.fillPaint('#2A2D36', A));
  // torso
  if (q.gradients) canvas.drawOval(Skia.XYWHRect(-9.5, -13, 19, 26), g.linearPaint(-9, -13, 9, 13, [[0, lighten(armor, 0.45)], [0.5, armor], [1, darken(armor, 0.5)]], A));
  else canvas.drawOval(Skia.XYWHRect(-9.5, -13, 19, 26), p.fillPaint(armor, A));
  canvas.drawOval(Skia.XYWHRect(-9.5, -13, 19, 26), p.strokePaint('#000000', 1.2 * u * 1, 0.4 * A));
  canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(-2, -5, 8, 10), 2.5, 2.5), p.fillPaint(accent, 0.9 * A)); // chest plate
  canvas.drawRect(Skia.XYWHRect(-9, -1.6, 18, 3.2), p.fillPaint('#1B1D24', 0.55 * A)); // belt
  // pauldrons
  for (const side of [-1, 1]) {
    if (q.gradients) g.sphere(canvas, 0, side * 11.5, 5.6, armor, A); else canvas.drawCircle(0, side * 11.5, 5.6, p.fillPaint(armor, A));
    canvas.drawCircle(0, side * 11.5, 5.6, p.strokePaint(darken(armor, 0.55), 1.1, 0.7 * A));
  }
  // shield: swings out in front when blocking
  if (blocking) {
    const perfect = f.blockT <= B.perfectBlockWindow;
    if (perfect && q.gradients) g.glow(canvas, 13, 0, 26, '#9FE3FF', 0.7);
    canvas.drawOval(Skia.XYWHRect(8, -14, 7, 28), g.linearPaint(8, -14, 15, 14, [[0, lighten(perfect ? '#9FE3FF' : accent, 0.5)], [1, darken(accent, 0.4)]], A));
    canvas.drawOval(Skia.XYWHRect(8, -14, 7, 28), p.strokePaint('#10131A', 1.6, 0.9 * A));
    canvas.drawCircle(11.5, 0, 2.6, p.fillPaint('#E9EEF5', A));
  } else {
    canvas.save(); canvas.translate(3, 13.5);
    if (q.gradients) g.sphere(canvas, 0, 0, 6.8, accent, 0.95 * A); else canvas.drawCircle(0, 0, 6.8, p.fillPaint(accent, A));
    canvas.drawCircle(0, 0, 6.8, p.strokePaint('#10131A', 1.4, 0.8 * A));
    canvas.drawCircle(0, 0, 2.2, p.fillPaint('#E9EEF5', A));
    canvas.restore();
  }
  // sword arm + sword
  canvas.save();
  canvas.translate(5, -12);
  canvas.rotate((blade.angle * 180) / Math.PI, 0, 0);
  const L = len / S;
  canvas.drawRect(Skia.XYWHRect(-4, -1.3, 7, 2.6), p.fillPaint('#6B4A22', A)); // grip
  canvas.drawRect(Skia.XYWHRect(2.4, -5, 2.4, 10), p.fillPaint('#E0B84A', A)); // crossguard
  canvas.drawPath(bladePoly(L), p.fillPaint('#6E7888', A));
  canvas.drawPath(bladePoly(L, 0.55), p.fillPaint('#EEF3FA', A));
  canvas.drawLine(5.5, 0, L * 0.96, 0, p.strokePaint('#FFFFFF', 0.9, 0.85 * A));
  canvas.restore();
  // helmet
  if (q.gradients) g.sphere(canvas, 1.5, 0, 7.6, down ? '#9AA0AB' : '#B8C2D0', A); else canvas.drawCircle(1.5, 0, 7.6, p.fillPaint('#B8C2D0', A));
  canvas.drawCircle(1.5, 0, 7.6, p.strokePaint('#10131A', 1.2, 0.7 * A));
  canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(6.2, -3.6, 2.6, 7.2), 1.2, 1.2), p.fillPaint('#10131A', 0.9 * A)); // visor slit
  canvas.drawRect(Skia.XYWHRect(-7, -1.7, 10, 3.4), p.fillPaint(accent, A)); // crest
  canvas.drawOval(Skia.XYWHRect(-12, -3.4, 8, 6.8), p.fillPaint(lighten(accent, 0.2), 0.95 * A)); // plume
  canvas.restore();

  if (f.state === 'guardBreak') for (let i = 0; i < 3; i++) { const a = time * 5 + (i / 3) * Math.PI * 2; p.circle(canvas, cx + Math.cos(a) * r, y - r * 1.4 + Math.sin(a) * 3, 3, '#FFD84A'); }
  if (win) { if (q.gradients) g.glow(canvas, x, y, r * 3, '#FFD84A', 0.5); p.ring(canvas, x, y, r * 1.5 + 2 * Math.sin(time * 8), 3, '#FFD84A', 0.9); }
  void fx; void fy;
}

import type { SkPath } from '@shopify/react-native-skia';
const blades = new Map<string, SkPath>();
/** A tapered blade from the guard (x=4.8) to a point at x=L; `k` narrows it for the bright inner bevel. */
function bladePoly(L: number, k = 1): SkPath {
  const key = `${Math.round(L * 2)}|${k}`;
  let path = blades.get(key);
  if (!path) {
    const b = Skia.PathBuilder.Make();
    b.moveTo(4.8, -2.1 * k); b.lineTo(L - 6, -1.6 * k); b.lineTo(L, 0); b.lineTo(L - 6, 1.6 * k); b.lineTo(4.8, 2.1 * k); b.close();
    path = b.build();
    blades.set(key, path);
  }
  return path;
}

const capes = new Map<number, SkPath>();
/** Cape shape for a quantised stride phase (five cached shapes, so nothing is built per frame). */
function capePath(k: number): SkPath {
  let path = capes.get(k);
  if (!path) {
    const st = k / 2;
    const b = Skia.PathBuilder.Make();
    b.moveTo(-3, -11); b.lineTo(-27 - Math.abs(st) * 2, -3 + st * 2); b.lineTo(-27 - Math.abs(st) * 2, 3 + st * 2); b.lineTo(-3, 11); b.close();
    path = b.build();
    capes.set(k, path);
  }
  return path;
}
