import type { SkCanvas } from '@shopify/react-native-skia';
import type { QualityProfile } from '../../shared/performance/GraphicsQuality';
import type { Painter } from '../../shared/rendering/Painter';
import { Gfx, darken, lighten } from '../../shared/rendering/premium/Gfx';
import { FOOD_TABLE, SNAKE, type PowerKind } from '../SnakeBattleConfig';
import { POWER_COLOR } from '../SnakeBattlePowerUps';
import type { FoodItem, PowerItem, SlowField } from '../SnakeBattleTypes';

/** Each fruit has its own silhouette: a glossy apple with a leaf, a faceted golden fruit, an energy cell and a crystal. They pop in and bob gently. */
export function drawFood(canvas: SkCanvas, p: Painter, g: Gfx, f: FoodItem, time: number, q: QualityProfile): void {
  const base = SNAKE.food.r;
  const grow = f.born < 1 ? 1 - Math.pow(1 - f.born, 3) : 1;
  const bob = Math.sin(time * 4 + f.id) * 0.7;
  const blink = f.life > 0 && f.life - f.age < 2.5 && Math.floor(time * 6) % 2 === 0;
  if (blink) return;
  const r = base * grow * (f.kind === 'crystal' ? 1.05 : 1);
  const x = f.x;
  const y = f.y + bob;
  const color = FOOD_TABLE[f.kind].color;
  if (q.shadows) g.shadow(canvas, x + r * 0.2, y + r * 0.9, r * 0.95, r * 0.55, 2.5, 0.4);
  if (q.gradients) g.glow(canvas, x, y, r * 2.4 + Math.sin(time * 5 + f.id) * 1.5, color, 0.38);
  switch (f.kind) {
    case 'normal':
      if (q.gradients) g.sphere(canvas, x, y, r, color); else p.circle(canvas, x, y, r, color);
      p.circle(canvas, x - r * 0.34, y - r * 0.38, r * 0.26, '#FFFFFF', 0.8);
      p.line(canvas, x, y - r * 0.9, x + 1.6, y - r - 3.2, 1.6, '#5A3A1A');
      p.circle(canvas, x + 3.4, y - r - 1.6, 2.4, '#3DBE4E'); p.circle(canvas, x + 2.8, y - r - 1.9, 1, '#9DF0A6', 0.8);
      break;
    case 'golden':
      if (q.gradients) g.sphere(canvas, x, y, r, '#E0A800'); else p.circle(canvas, x, y, r, '#E0A800');
      p.circle(canvas, x, y, r * 0.78, color, 0.9);
      p.ring(canvas, x, y, r * 0.5, 1.2, '#FFF1A8', 0.9);
      p.circle(canvas, x - r * 0.32, y - r * 0.34, r * 0.22, '#FFFFFF', 0.9);
      for (let i = 0; i < 3; i++) { const a = time * 2 + i * 2.1; p.circle(canvas, x + Math.cos(a) * r * 1.4, y + Math.sin(a) * r * 1.4, 1.3, '#FFF7C2', 0.8); }
      break;
    case 'energy':
      if (q.gradients) g.sphere(canvas, x, y, r, '#0C7FA8'); else p.circle(canvas, x, y, r, '#0C7FA8');
      p.circle(canvas, x, y, r * 0.78, color, 0.85);
      p.line(canvas, x + 1.8, y - r * 0.62, x - 1.8, y, 2.2, '#FFFFFF');
      p.line(canvas, x - 1.8, y, x + 1.8, y, 2.2, '#FFFFFF');
      p.line(canvas, x + 1.8, y, x - 1.8, y + r * 0.62, 2.2, '#FFFFFF');
      break;
    case 'crystal': {
      const s = r * 1.2;
      p.line(canvas, x, y - s, x + s * 0.72, y, 4.4, darken(color, 0.25));
      p.line(canvas, x + s * 0.72, y, x, y + s, 4.4, darken(color, 0.4));
      p.line(canvas, x, y + s, x - s * 0.72, y, 4.4, color);
      p.line(canvas, x - s * 0.72, y, x, y - s, 4.4, lighten(color, 0.3));
      p.circle(canvas, x, y, s * 0.5, '#E9C8FF');
      p.circle(canvas, x - s * 0.22, y - s * 0.3, s * 0.16, '#FFFFFF', 0.95);
      break;
    }
  }
}

/** Power-ups are glowing gems with a drawn symbol (no text): chevrons, shield, magnet, "2x" bars and a snowflake. */
export function drawPower(canvas: SkCanvas, p: Painter, g: Gfx, it: PowerItem, time: number, q: QualityProfile): void {
  const col = POWER_COLOR[it.kind];
  const r = SNAKE.power.r;
  const pulse = 1 + Math.sin(time * 6 + it.id) * 0.08;
  const appear = Math.min(1, it.age * 4);
  const R = r * appear;
  if (q.shadows) g.shadow(canvas, it.x + 1.5, it.y + r * 0.9, R, R * 0.55, 2.5, 0.4);
  if (q.gradients) g.glow(canvas, it.x, it.y, (r + 9) * pulse * appear, col, 0.55);
  if (q.gradients) g.sphere(canvas, it.x, it.y, R, '#1A1840'); else p.circle(canvas, it.x, it.y, R, '#14122B');
  p.ring(canvas, it.x, it.y, R, 2.2, col);
  powerGlyph(canvas, p, it.kind, it.x, it.y, R * 0.55, col);
}

/** Symbol for a power-up, drawn from lines so it stays crisp at any size. Also used by the HUD chips. */
export function powerGlyph(canvas: SkCanvas, p: Painter, kind: PowerKind, x: number, y: number, k: number, col: string): void {
  switch (kind) {
    case 'speed':
      p.line(canvas, x - k, y - k * 0.8, x, y, k * 0.4, col); p.line(canvas, x - k, y + k * 0.8, x, y, k * 0.4, col);
      p.line(canvas, x, y - k * 0.8, x + k, y, k * 0.4, col); p.line(canvas, x, y + k * 0.8, x + k, y, k * 0.4, col);
      break;
    case 'shield':
      p.line(canvas, x - k * 0.8, y - k * 0.7, x, y - k, k * 0.35, col); p.line(canvas, x, y - k, x + k * 0.8, y - k * 0.7, k * 0.35, col);
      p.line(canvas, x - k * 0.8, y - k * 0.7, x - k * 0.7, y + k * 0.2, k * 0.35, col); p.line(canvas, x + k * 0.8, y - k * 0.7, x + k * 0.7, y + k * 0.2, k * 0.35, col);
      p.line(canvas, x - k * 0.7, y + k * 0.2, x, y + k, k * 0.35, col); p.line(canvas, x + k * 0.7, y + k * 0.2, x, y + k, k * 0.35, col);
      break;
    case 'magnet':
      p.ring(canvas, x, y - k * 0.1, k * 0.7, k * 0.42, col);
      p.line(canvas, x - k * 0.7, y + k * 0.2, x - k * 0.7, y + k * 0.9, k * 0.5, '#FFFFFF'); p.line(canvas, x + k * 0.7, y + k * 0.2, x + k * 0.7, y + k * 0.9, k * 0.5, '#FFFFFF');
      break;
    case 'double':
      p.line(canvas, x - k * 0.9, y - k * 0.6, x - k * 0.3, y - k * 0.6, k * 0.38, col); p.line(canvas, x - k * 0.3, y - k * 0.6, x - k * 0.9, y + k * 0.6, k * 0.38, col); p.line(canvas, x - k * 0.9, y + k * 0.6, x - k * 0.3, y + k * 0.6, k * 0.38, col);
      p.line(canvas, x + k * 0.2, y - k * 0.5, x + k, y + k * 0.5, k * 0.36, col); p.line(canvas, x + k, y - k * 0.5, x + k * 0.2, y + k * 0.5, k * 0.36, col);
      break;
    default:
      for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3; p.line(canvas, x - Math.cos(a) * k, y - Math.sin(a) * k, x + Math.cos(a) * k, y + Math.sin(a) * k, k * 0.32, col); }
  }
}

export function drawSlowField(canvas: SkCanvas, p: Painter, g: Gfx, f: SlowField, time: number): void {
  if (!f.active) return;
  const fade = Math.min(1, f.t / 0.6);
  g.glow(canvas, f.x, f.y, f.r, '#B28CFF', 0.35 * fade);
  p.ring(canvas, f.x, f.y, f.r, 2, '#B28CFF', 0.7 * fade);
  for (let i = 0; i < 6; i++) {
    const a = time * 0.8 + (i * Math.PI) / 3;
    p.circle(canvas, f.x + Math.cos(a) * f.r * 0.7, f.y + Math.sin(a) * f.r * 0.7, 2.2, '#E3D4FF', 0.7 * fade);
  }
}
