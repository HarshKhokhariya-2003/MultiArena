import { Skia, type SkCanvas } from '@shopify/react-native-skia';
import type { Painter } from '../../shared/rendering/Painter';
import type { Gfx } from '../../shared/rendering/premium/Gfx';
import type { EnvId, HandSet } from '../RPSSupport';
import { confettiAt, type Frame } from './BattleAnimator';
import { drawEnvironment } from './EnvArt';
import { drawHand } from './HandArt';

export type BattleLayout = { s: number; cx: number; y1: number; y2: number; w: number; h: number };

/** Hand scale and anchor points for a canvas of the given size (player one at the bottom, player two at the top). */
export function battleLayout(w: number, h: number): BattleLayout {
  const s = Math.max(0.2, Math.min(w / 250, h * 0.0021));
  return { s, cx: w / 2, y1: h - 116 * s, y2: 116 * s, w, h };
}

const IMPACT_COLOR: Record<string, string> = { rock: '#FFD36A', paper: '#FFFFFF', scissors: '#8FEFFF', lizard: '#7CFF8A', spock: '#C59BFF', draw: '#FFFFFF' };
const CONFETTI = ['#FFC93C', '#3BA3FF', '#FF5A4D', '#4CD98B', '#C77DFF'];

export type BattleStyle = { env: EnvId; set: HandSet; low: boolean; particles: number };

/** One complete battle frame. Everything static comes from a cached picture, so the per-frame cost is the two hands plus effects. */
export function drawBattle(c: SkCanvas, p: Painter, g: Gfx, st: BattleStyle, lay: BattleLayout, f: Frame): void {
  const { w, h, s, cx } = lay;
  c.save();
  if (f.shake.x || f.shake.y) c.translate(f.shake.x * s, f.shake.y * s);
  drawEnvironment(c, p, g, st.env, w, h, st.low);
  const order: Array<0 | 1> = f.p1.dy >= f.p2.dy ? [1, 0] : [0, 1];
  for (const side of order) {
    const hf = side === 0 ? f.p1 : f.p2;
    const y = side === 0 ? lay.y1 - hf.dy * s : lay.y2 + hf.dy * s;
    const x = cx + (side === 0 ? hf.dx : -hf.dx) * s;
    drawHand(c, p, g, { pose: hf.pose, set: st.set, team: side, x, y, scale: s * hf.scale, rot: (side === 0 ? 0 : 180) + hf.rot, low: st.low, glow: hf.glow });
  }
  // impact burst at the centre
  if (f.impact) {
    const t = f.impact.t; const col = IMPACT_COLOR[f.impact.kind] ?? '#FFFFFF';
    const k = Math.min(1, t / 0.5); const alpha = 1 - k;
    if (alpha > 0.02) {
      const cy = h / 2;
      p.ring(c, cx, cy, 14 * s + k * 90 * s, Math.max(1, 6 * (1 - k)), col, alpha);
      if (!st.low) g.glow(c, cx, cy, 70 * s * (0.6 + k), col, 0.5 * alpha);
      const n = st.particles;
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.3; const r0 = (18 + k * 40) * s; const r1 = (30 + k * 92) * s; p.line(c, cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, Math.max(1, 3.5 * (1 - k)), col, alpha); }
    }
  }
  if (f.flash > 0.01) c.drawRect(Skia.XYWHRect(-4, -4, w + 8, h + 8), p.fillPaint('#FFFFFF', f.flash * 0.6));
  if (f.confetti !== null) for (const q of confettiAt(Math.round(st.particles * 3.2), f.confetti, w, h)) {
    c.save(); c.translate(q.x, q.y); c.rotate(q.r * 57, 0, 0);
    c.drawRect(Skia.XYWHRect(-q.w / 2, -q.h / 2, q.w, q.h), p.fillPaint(CONFETTI[q.color], 0.95));
    c.restore();
  }
  c.restore();
}
