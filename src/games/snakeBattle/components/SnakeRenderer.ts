import { Skia, StrokeCap, StrokeJoin, PaintStyle, type SkCanvas, type SkPaint, type SkPathBuilder } from '@shopify/react-native-skia';
import type { QualityProfile } from '../../shared/performance/GraphicsQuality';
import type { Painter } from '../../shared/rendering/Painter';
import { SNAKE } from '../SnakeBattleConfig';
import { segmentsOf, wrapAngle } from '../SnakeBattleMovement';
import type { SnakeSkin } from '../SnakeBattleSkins';
import type { SnakeUnit } from '../SnakeBattleTypes';

const BODY_W = 10;
const SAMPLE = SNAKE.segGap / 2;
const MAX_SAMPLES = Math.ceil((SNAKE.maxLen * SNAKE.segGap) / SAMPLE) + 4;
const RAINBOW = Array.from({ length: 24 }, (_, i) => hsl((i / 24) * 360, 0.85, 0.58));

function hsl(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number): string => {
    const k = (n + h / 30) % 12;
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * c).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/** Reusable drawing resources: round-capped stroke paints by colour/width, a path builder and the sample buffer. */
export class SnakeDrawKit {
  private strokes = new Map<string, SkPaint>();
  private builder: SkPathBuilder | null = null;
  readonly xs = new Float32Array(MAX_SAMPLES);
  readonly ys = new Float32Array(MAX_SAMPLES);
  count = 0;
  private readonly tmp = { x: 0, y: 0 };

  stroke(color: string, width: number, alpha = 1): SkPaint {
    const a = Math.round(alpha * 16) / 16;
    const key = `${color}|${width}|${a}`;
    let pt = this.strokes.get(key);
    if (!pt) {
      pt = Skia.Paint();
      pt.setAntiAlias(true);
      pt.setStyle(PaintStyle.Stroke);
      pt.setStrokeWidth(width);
      pt.setStrokeCap(StrokeCap.Round);
      pt.setStrokeJoin(StrokeJoin.Round);
      pt.setColor(Skia.Color(color));
      if (a < 1) pt.setAlphaf(a);
      this.strokes.set(key, pt);
    }
    return pt;
  }

  /** Sample the body (head to tail) every half segment into the reusable buffer. */
  sampleBody(u: SnakeUnit): void {
    this.count = 0;
    this.xs[0] = u.x; this.ys[0] = u.y; this.count = 1;
    for (let d = SAMPLE; d <= u.length + 2 && this.count < MAX_SAMPLES; d += SAMPLE) {
      if (!u.trail.sample(d, this.tmp)) break;
      this.xs[this.count] = this.tmp.x; this.ys[this.count] = this.tmp.y; this.count++;
    }
  }

  drawPolyline(canvas: SkCanvas, paint: SkPaint, dx = 0, dy = 0): void {
    if (this.count < 2) return;
    this.builder ??= Skia.PathBuilder.Make();
    const b = this.builder;
    b.reset();
    b.moveTo(this.xs[0] + dx, this.ys[0] + dy);
    for (let i = 1; i < this.count; i++) b.lineTo(this.xs[i] + dx, this.ys[i] + dy);
    canvas.drawPath(b.detach(), paint);
  }

  dispose(): void { this.strokes.clear(); this.builder = null; }
}

function drawPattern(canvas: SkCanvas, p: Painter, kit: SnakeDrawKit, skin: SnakeSkin, time: number): void {
  const n = kit.count;
  for (let i = 2; i < n - 1; i += 2) {
    const seg = i / 2;
    const x = kit.xs[i];
    const y = kit.ys[i];
    const nx = kit.xs[i - 1] - kit.xs[i + 1];
    const ny = kit.ys[i - 1] - kit.ys[i + 1];
    const m = Math.hypot(nx, ny) || 1;
    const px = -ny / m;
    const py = nx / m;
    switch (skin.pattern) {
      case 'bands': if (seg % 2 === 0) canvas.drawLine(x + px * 4.2, y + py * 4.2, x - px * 4.2, y - py * 4.2, kit.stroke(skin.secondary, 2.6, 0.9)); break;
      case 'scales': p.circle(canvas, x + px * 1.8 * (seg % 2 ? 1 : -1), y + py * 1.8 * (seg % 2 ? 1 : -1), 2.2, skin.secondary, 0.8); break;
      case 'dots': p.circle(canvas, x, y, 1.7, skin.secondary, 0.95); break;
      case 'diamond': if (seg % 2 === 0) { canvas.drawLine(x - 2.6 * (m ? nx / m : 0), y - 2.6 * (m ? ny / m : 0), x + 2.6 * (nx / m), y + 2.6 * (ny / m), kit.stroke(skin.secondary, 3.4, 0.9)); } break;
      case 'spots': p.circle(canvas, x + px * 1.5 * (seg % 2 ? 1 : -1), y + py * 1.5 * (seg % 2 ? 1 : -1), 2.6, skin.secondary, 0.9); break;
      case 'rainbow': p.circle(canvas, x, y, 4.3, RAINBOW[(seg + Math.floor(time * 6)) % RAINBOW.length]); break;
      case 'mist': if (seg % 3 === 0) p.circle(canvas, x, y, 7.5, skin.secondary, 0.18 + 0.08 * Math.sin(time * 3 + seg)); p.circle(canvas, x, y, 1.4, skin.secondary, 0.8); break;
      case 'stripes': break;
    }
  }
}

function drawTail(canvas: SkCanvas, p: Painter, kit: SnakeDrawKit, skin: SnakeSkin, time: number): void {
  const n = kit.count;
  if (n < 4) return;
  const x = kit.xs[n - 1];
  const y = kit.ys[n - 1];
  const ang = Math.atan2(y - kit.ys[n - 3], x - kit.xs[n - 3]);
  // Taper: shrinking discs over the last stretch of body.
  for (let k = 0; k < 5 && n - 1 - k >= 0; k++) {
    const i = n - 1 - k;
    p.circle(canvas, kit.xs[i], kit.ys[i], BODY_W / 2 * (0.5 + 0.1 * k) + 0.6, skin.belly);
    p.circle(canvas, kit.xs[i], kit.ys[i], BODY_W / 2 * (0.5 + 0.1 * k) - 0.4, skin.primary);
  }
  canvas.save();
  canvas.translate(x, y);
  canvas.rotate((ang * 180) / Math.PI, 0, 0);
  const wag = Math.sin(time * 6) * 0.4;
  switch (skin.tail) {
    case 'point': p.line(canvas, 0, 0, 7, wag, 2.4, skin.primary); break;
    case 'fin': p.line(canvas, 0, 0, 6, 3 + wag, 2.4, skin.secondary); p.line(canvas, 0, 0, 6, -3 - wag, 2.4, skin.secondary); break;
    case 'flame': p.circle(canvas, 5, wag, 3.2 + Math.sin(time * 14) * 0.6, '#FF8A3D', 0.9); p.circle(canvas, 6.5, wag, 1.8, '#FFD84A'); break;
    case 'rattle': for (let i = 0; i < 3; i++) p.circle(canvas, 3 + i * 3.4, wag * i * 0.5, 2.6 - i * 0.4, skin.secondary, 0.9); break;
    case 'spade': p.circle(canvas, 5, 0, 2.6, skin.secondary); p.line(canvas, 3, -2.8, 7, 0, 1.6, skin.secondary); p.line(canvas, 3, 2.8, 7, 0, 1.6, skin.secondary); break;
  }
  canvas.restore();
}

function drawHead(canvas: SkCanvas, p: Painter, u: SnakeUnit, skin: SnakeSkin, time: number, scale: number): void {
  const look = wrapAngle(u.target - u.dir);
  canvas.save();
  canvas.translate(u.x, u.y);
  canvas.rotate((u.dir * 180) / Math.PI, 0, 0);
  canvas.scale(scale, scale);
  const out = skin.belly;
  const body = skin.primary;
  switch (skin.head) {
    case 'dragon':
      p.line(canvas, -1, -5, -6, -10, 2.6, skin.secondary); p.line(canvas, -1, 5, -6, 10, 2.6, skin.secondary);
      p.circle(canvas, 0, 0, 7.4, out); p.circle(canvas, 0.5, 0, 6.5, body); p.circle(canvas, 5.5, 0, 3.8, skin.secondary, 0.85);
      p.circle(canvas, 8, -1.6, 0.8, out); p.circle(canvas, 8, 1.6, 0.8, out);
      break;
    case 'viper':
      p.line(canvas, -4, -5.5, 7, 0, 3.2, out); p.line(canvas, -4, 5.5, 7, 0, 3.2, out); p.line(canvas, -4, -5.5, -4, 5.5, 3.2, out);
      p.circle(canvas, 0, 0, 6.2, body); p.circle(canvas, 4, 0, 3.6, body);
      p.line(canvas, 2, 0, 7, 0, 1.2, skin.secondary);
      break;
    case 'python':
      p.circle(canvas, 0, 0, 7.8, out); p.circle(canvas, 0.6, 0, 6.9, body); p.circle(canvas, 6, 0, 4.4, body);
      p.circle(canvas, -1, 0, 2.4, skin.secondary, 0.8);
      break;
    case 'cobra':
      p.circle(canvas, -2, 0, 9.6 * (0.9 + 0.1 * Math.sin(time * 3)), out); p.circle(canvas, -2, 0, 8.6, body);
      p.circle(canvas, -3, -2.4, 1.7, skin.secondary); p.circle(canvas, -3, 2.4, 1.7, skin.secondary);
      p.circle(canvas, 3, 0, 5.4, out); p.circle(canvas, 3.3, 0, 4.7, body);
      break;
    case 'frost':
      for (let i = -1; i <= 1; i++) p.line(canvas, -3, i * 4, -9, i * 6.5, 2, skin.secondary, 0.95);
      p.circle(canvas, 0, 0, 7.2, out); p.circle(canvas, 0.4, 0, 6.4, body); p.circle(canvas, 5, 0, 3.4, skin.secondary, 0.9);
      break;
    case 'shadow':
      p.circle(canvas, -3, 0, 10.5, skin.secondary, 0.14 + 0.06 * Math.sin(time * 4));
      p.circle(canvas, 0, 0, 7.2, out); p.circle(canvas, 0.4, 0, 6.4, body); p.circle(canvas, 5, 0, 3.2, out, 0.7);
      break;
    case 'runner':
      for (let i = 0; i < 3; i++) p.circle(canvas, -3 - i * 1.6, (i - 1) * 4.2, 2.4, RAINBOW[(i * 5 + Math.floor(time * 8)) % 24]);
      p.circle(canvas, 0, 0, 7.4, out); p.circle(canvas, 0.4, 0, 6.6, body); p.circle(canvas, 4.8, 3.2, 1.6, '#FF9CC8', 0.8); p.circle(canvas, 4.8, -3.2, 1.6, '#FF9CC8', 0.8);
      break;
    default:
      p.circle(canvas, 0, 0, 7.4, out); p.circle(canvas, 0.4, 0, 6.6, body); p.circle(canvas, 5, 0, 3.6, body);
  }
  // Eyes: each follows the direction the player is asking to turn toward, and they blink.
  const blink = (time * 1.1 + (u.id === 'p1' ? 0 : 0.5)) % 3.4 > 3.3;
  const px = Math.cos(look) * 0.9;
  const py = Math.sin(look) * 0.9;
  for (const side of [-1, 1]) {
    const ex = 3.3;
    const ey = side * 3.5;
    if (blink) { p.line(canvas, ex - 1.5, ey, ex + 1.5, ey, 1.2, out); continue; }
    switch (skin.eye) {
      case 'slit': p.circle(canvas, ex, ey, 2.3, skin.eyeColor); p.line(canvas, ex + px * 0.5, ey - 1.7 + py * 0.3, ex + px * 0.5, ey + 1.7 + py * 0.3, 1, '#14100A'); break;
      case 'round': p.circle(canvas, ex, ey, 2.4, skin.eyeColor); p.circle(canvas, ex + px, ey + py, 1.2, '#14100A'); break;
      case 'glow': p.circle(canvas, ex, ey, 3.6, skin.eyeColor, 0.3); p.circle(canvas, ex, ey, 2, skin.eyeColor); p.circle(canvas, ex + px * 0.4, ey + py * 0.4, 0.8, '#FFFFFF'); break;
      case 'wide': p.circle(canvas, ex, ey, 3, '#FFFFFF'); p.circle(canvas, ex + px * 1.1, ey + py * 1.1, 1.6, skin.eyeColor); p.circle(canvas, ex + px * 1.1, ey + py * 1.1, 0.7, '#0A0A12'); break;
      default: p.circle(canvas, ex, ey, 2.2, skin.eyeColor); p.circle(canvas, ex + px, ey + py, 1, '#14100A');
    }
  }
  canvas.restore();
}

/** One snake: shadow, outline, body, pattern, tail taper, boost trail, head with animated eyes, shield. All in a handful of draw calls, not per-segment views. */
export function drawSnake(canvas: SkCanvas, p: Painter, kit: SnakeDrawKit, u: SnakeUnit, skin: SnakeSkin, time: number, q: QualityProfile): void {
  const dying = !u.alive;
  const fade = dying ? Math.max(0, 1 - u.deadT / 0.9) : 1;
  if (fade <= 0) return;
  const blinkGrace = u.grace > 0 && Math.floor(time * 12) % 2 === 0;
  if (blinkGrace && u.effects.shield <= 0) return;
  kit.sampleBody(u);
  if (kit.count < 2) return;
  const fa = dying ? fade : 1;
  if (q.shadows) kit.drawPolyline(canvas, kit.stroke('#000000', BODY_W + 1, 0.22 * fa), 1.5, 3);
  kit.drawPolyline(canvas, kit.stroke(skin.belly, BODY_W + 3, fa));
  kit.drawPolyline(canvas, kit.stroke(skin.primary, BODY_W, fa));
  kit.drawPolyline(canvas, kit.stroke(skin.primary === skin.secondary ? skin.belly : '#FFFFFF', 2.4, 0.16 * fa), -1.6, -1.6);
  if (skin.pattern === 'stripes') kit.drawPolyline(canvas, kit.stroke(skin.secondary, 2.6, 0.9 * fa));
  if (!dying) drawPattern(canvas, p, kit, skin, time);
  drawTail(canvas, p, kit, skin, time);
  if (u.boosting && !dying && q.decorations) {
    for (let k = 1; k <= 5; k++) {
      const i = Math.min(kit.count - 1, k * 2);
      p.circle(canvas, kit.xs[i], kit.ys[i], 7 - k * 0.8, skin.glow, 0.34 - k * 0.05);
    }
    const a = u.dir + Math.PI;
    for (let k = 0; k < 3; k++) p.line(canvas, u.x + Math.cos(a + (k - 1) * 0.5) * 8, u.y + Math.sin(a + (k - 1) * 0.5) * 8, u.x + Math.cos(a + (k - 1) * 0.5) * (16 + 5 * Math.sin(time * 30 + k)), u.y + Math.sin(a + (k - 1) * 0.5) * (16 + 5 * Math.sin(time * 30 + k)), 1.8, skin.glow, 0.7);
  }
  if (!dying) {
    drawHead(canvas, p, u, skin, time, 1 + 0.22 * u.eat + 0.08 * u.growPulse);
    if (u.effects.shield > 0) {
      const warn = u.effects.shield < 3 && Math.floor(time * 8) % 2 === 0;
      if (!warn) { p.ring(canvas, u.x, u.y, 12 + Math.sin(time * 7), 2.4, '#5BC8FF', 0.9); p.circle(canvas, u.x, u.y, 12, '#5BC8FF', 0.14); }
    }
    if (u.slowed) p.ring(canvas, u.x, u.y, 10, 1.6, '#B28CFF', 0.8);
  } else {
    canvas.save();
    p.circle(canvas, u.x, u.y, 7 + u.deadT * 14, skin.glow, 0.3 * fa);
    canvas.restore();
  }
}

export const bodySegments = segmentsOf;
