import { Skia, type SkCanvas } from '@shopify/react-native-skia';
import { SeededRandom } from '../../shared/ai/SeededRandom';
import type { Painter } from '../../shared/rendering/Painter';
import type { Owner } from '../QuickTapTypes';
import { label } from './QuickTapArt';

type Popup = { owner: Owner; x: number; y: number; text: string; color: string; born: number; size: number };
type Ripple = { owner: Owner; x: number; y: number; color: string; born: number; max: number; ms: number };
type Bit = { owner: Owner; x: number; y: number; vx: number; vy: number; rot: number; spin: number; color: string; born: number; ms: number; w: number };

const POPUP_MS = 900;
const MAX_POPUPS = 14;
const MAX_RIPPLES = 18;
const MAX_BITS = 90;

/** Floating score text, success/fail ripples and a bounded confetti burst, all in each player's local coordinates. */
export class QuickTapFx {
  private popups: Popup[] = [];
  private ripples: Ripple[] = [];
  private bits: Bit[] = [];
  private rng = new SeededRandom(99);
  /** 0..1: scales confetti count with the graphics quality; 0 draws none. */
  particleScale = 1;
  calm = false;

  clear(): void { this.popups = []; this.ripples = []; this.bits = []; }
  get counts(): { popups: number; ripples: number; bits: number } { return { popups: this.popups.length, ripples: this.ripples.length, bits: this.bits.length }; }

  popup(owner: Owner, x: number, y: number, text: string, color: string, now: number, size = 24): void {
    if (this.popups.length >= MAX_POPUPS) this.popups.shift();
    this.popups.push({ owner, x, y, text, color, born: now, size });
  }
  ripple(owner: Owner, x: number, y: number, color: string, now: number, max = 60, ms = 480): void {
    if (this.ripples.length >= MAX_RIPPLES) this.ripples.shift();
    this.ripples.push({ owner, x, y, color, born: now, max, ms: this.calm ? ms * 0.6 : ms });
  }
  confetti(owner: Owner, x: number, y: number, now: number, count: number, palette: readonly string[]): void {
    if (this.calm) count = Math.ceil(count * 0.4);
    const n = Math.min(Math.round(count * this.particleScale), MAX_BITS - this.bits.length);
    for (let i = 0; i < n; i++) {
      const a = this.rng.range(-Math.PI, 0);
      const sp = this.rng.range(120, 380);
      this.bits.push({ owner, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, rot: this.rng.range(0, 6.28), spin: this.rng.range(-8, 8), color: palette[i % palette.length], born: now, ms: this.rng.range(900, 1500), w: this.rng.range(4, 8) });
    }
  }

  prune(now: number): void {
    this.popups = this.popups.filter(p => now - p.born < POPUP_MS);
    this.ripples = this.ripples.filter(r => now - r.born < r.ms);
    this.bits = this.bits.filter(b => now - b.born < b.ms);
  }
  get active(): boolean { return this.popups.length + this.ripples.length + this.bits.length > 0; }

  draw(c: SkCanvas, p: Painter, owner: Owner, now: number): void {
    for (const r of this.ripples) {
      if (r.owner !== owner) continue;
      const t = (now - r.born) / r.ms;
      p.ring(c, r.x, r.y, 8 + r.max * t, Math.round((3.5 * (1 - t) + 0.8) * 2) / 2, r.color, 1 - t);
    }
    for (const b of this.bits) {
      if (b.owner !== owner) continue;
      const t = (now - b.born) / 1000;
      const x = b.x + b.vx * t;
      const y = b.y + b.vy * t + 420 * t * t;
      const fade = 1 - (now - b.born) / b.ms;
      c.save();
      c.translate(x, y);
      c.rotate(((b.rot + b.spin * t) * 180) / Math.PI, 0, 0);
      c.drawRect(Skia.XYWHRect(-b.w / 2, -b.w / 4, b.w, b.w / 2), p.fillPaint(b.color, fade));
      c.restore();
    }
    for (const q of this.popups) {
      if (q.owner !== owner) continue;
      const t = (now - q.born) / POPUP_MS;
      const rise = (this.calm ? 14 : 34) * (1 - (1 - t) * (1 - t));
      const pop = this.calm ? 1 : t < 0.12 ? 0.6 + (t / 0.12) * 0.55 : 1.15 - Math.min(0.15, (t - 0.12) * 0.3);
      label(c, p, q.text, q.x, q.y - rise, q.size * pop, q.color, Math.min(1, (1 - t) * 2.2));
    }
  }
}
