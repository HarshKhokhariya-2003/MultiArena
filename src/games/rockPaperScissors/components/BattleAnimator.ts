import type { Choice, Outcome } from '../RPSRules';
import type { Motion } from '../RPSSupport';
import { POSES, clamp01, lerp, lerpPose, type HandPose } from './HandArt';

export type AnimEvent = 'beat1' | 'beat2' | 'beat3' | 'shoot' | 'reveal' | 'impact' | 'outcome' | 'done';

/** Where one hand is. dx/dy are in hand units (dy positive moves toward the opponent); rot in degrees. */
export type HandFrame = { pose: HandPose; dx: number; dy: number; rot: number; scale: number; glow: number };
export type Frame = {
  p1: HandFrame; p2: HandFrame;
  /** Whole-scene shake in hand units. */
  shake: { x: number; y: number };
  flash: number;
  /** Seconds since the impact, with what kind of hit, or null. */
  impact: { t: number; kind: Choice | 'draw' } | null;
  /** Seconds since the victory started, or null. */
  confetti: number | null;
};

export type RevealInfo = { p1: Choice; p2: Choice; outcome: Outcome };

const TIMING = {
  full: { rise: 600, first: 700, beat: 450, shootAt: 2050, snap: 220, hold: 330, out: 760, tail: 280, pump: 24 },
  quick: { rise: 120, first: 170, beat: 0, shootAt: 330, snap: 90, hold: 90, out: 380, tail: 140, pump: 12 },
} as const;

const easeOut = (t: number): number => 1 - Math.pow(1 - clamp01(t), 3);
const easeInOut = (t: number): number => { const k = clamp01(t); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
const bell = (t: number): number => Math.sin(Math.PI * clamp01(t));

const REST: HandPose = POSES.fist;
const rest = (): HandFrame => ({ pose: REST, dx: 0, dy: 0, rot: 0, scale: 1, glow: 0 });

/**
 * A time-line driven by explicit `step(dtMs)` calls: the view runs a single requestAnimationFrame loop while
 * animating, and nothing here touches React state. It has no knowledge of the engine: it is told what was revealed
 * only when `reveal()` is called, so a hand can never show a choice before the reveal.
 */
export class BattleAnimator {
  private mode: 'idle' | 'countdown' | 'shoot' | 'revealing' | 'resolved' | 'victory' = 'idle';
  private clock = 0;
  private t = 0;
  private revealT = 0;
  private info: RevealInfo | null = null;
  private sent = new Set<string>();
  private victoryT = 0;
  private victorySide: 0 | 1 | 2 = 0;
  private readonly tm;

  constructor(readonly motion: Motion) { this.tm = TIMING[motion]; }

  get state(): string { return this.mode; }
  get duration(): { reveal: number; outcome: number } { return { reveal: this.tm.snap + this.tm.hold, outcome: this.tm.out }; }

  startCountdown(): void { this.mode = 'countdown'; this.t = 0; this.info = null; this.sent.clear(); this.revealT = 0; }
  idle(): void { this.mode = 'idle'; this.info = null; this.sent.clear(); }

  /** Starts the reveal. Only valid once the shoot beat has been reached. */
  reveal(info: RevealInfo): boolean {
    if (this.mode !== 'shoot') return false;
    this.info = info; this.mode = 'revealing'; this.revealT = 0; return true;
  }
  /** Confetti and the champion pose. Side 0 is a draw (no confetti, hands relax). */
  victory(side: 0 | 1 | 2): void { this.mode = 'victory'; this.victoryT = 0; this.victorySide = side; }

  private emit(name: AnimEvent, out: AnimEvent[]): void { if (!this.sent.has(name)) { this.sent.add(name); out.push(name); } }

  step(dtMs: number): { frame: Frame; events: AnimEvent[] } {
    const dt = Math.min(64, Math.max(0, dtMs));
    this.clock += dt;
    const events: AnimEvent[] = [];
    const tm = this.tm;
    const f: Frame = { p1: rest(), p2: rest(), shake: { x: 0, y: 0 }, flash: 0, impact: null, confetti: null };

    // gentle breathing while nothing else is going on
    const breathe = Math.sin(this.clock / 640) * 2.2;

    if (this.mode === 'idle') { f.p1.dy = breathe; f.p2.dy = -breathe; return { frame: f, events }; }

    if (this.mode === 'countdown' || this.mode === 'shoot') {
      if (this.mode === 'countdown') this.t += dt;
      const t = this.mode === 'shoot' ? tm.shootAt : this.t;
      const rise = easeOut(t / tm.rise);
      let dy = -40 * (1 - rise);
      if (this.motion === 'full') {
        const u = Math.max(-0.5, (t - tm.first) / tm.beat);
        dy += tm.pump * (1 - Math.abs(Math.cos(Math.PI * Math.min(u, 3))));
        if (t >= tm.first) this.emit('beat1', events);
        if (t >= tm.first + tm.beat) this.emit('beat2', events);
        if (t >= tm.first + 2 * tm.beat) this.emit('beat3', events);
      } else {
        dy += tm.pump * (1 - Math.abs(Math.cos(Math.PI * clamp01((t - 100) / 230))));
        if (t >= tm.first) this.emit('beat1', events);
      }
      f.p1.dy = dy; f.p2.dy = dy;
      f.p1.scale = f.p2.scale = 0.9 + 0.1 * rise;
      if (this.mode === 'countdown' && t >= tm.shootAt) { this.mode = 'shoot'; this.emit('shoot', events); }
      return { frame: f, events };
    }

    if (this.mode === 'revealing' || this.mode === 'resolved') {
      const info = this.info!;
      this.revealT += dt;
      const rt = this.revealT;
      const snap = easeOut(rt / tm.snap);
      f.p1.pose = lerpPose(REST, POSES[info.p1], snap);
      f.p2.pose = lerpPose(REST, POSES[info.p2], snap);
      const sc = 1 + 0.12 * bell(rt / tm.snap);
      f.p1.scale = f.p2.scale = sc;
      f.flash = 0.35 * (1 - clamp01(rt / 160));
      this.emit('reveal', events);
      const outStart = tm.snap + tm.hold;
      if (rt >= outStart) {
        this.emit('outcome', events);
        const k = clamp01((rt - outStart) / tm.out);
        this.applyOutcome(f, info, k, rt - outStart, events);
        if (rt >= outStart + tm.out + tm.tail) { this.mode = 'resolved'; this.emit('done', events); }
      }
      return { frame: f, events };
    }

    if (this.mode === 'victory') {
      this.victoryT += dt;
      const side = this.victorySide;
      const w = side === 1 ? f.p1 : side === 2 ? f.p2 : null;
      if (w) { w.dy = 12 + 6 * Math.sin(this.victoryT / 180); w.scale = 1.12; w.glow = 1; w.pose = POSES.paper; w.rot = Math.sin(this.victoryT / 260) * 4; }
      const l = side === 1 ? f.p2 : side === 2 ? f.p1 : null;
      if (l) { l.dy = -26; l.scale = 0.9; l.rot = 0; }
      f.confetti = side === 0 ? null : this.victoryT / 1000;
      return { frame: f, events };
    }

    // resolved and held: show the final reveal frame
    return { frame: f, events };
  }

  private applyOutcome(f: Frame, info: RevealInfo, k: number, ms: number, events: AnimEvent[]): void {
    const { outcome } = info;
    const kind: Choice | 'draw' = outcome === 'draw' ? 'draw' : outcome === 'win' ? info.p1 : info.p2;
    const win = outcome === 'win' ? f.p1 : outcome === 'lose' ? f.p2 : null;
    const lose = outcome === 'win' ? f.p2 : outcome === 'lose' ? f.p1 : null;
    const sgn = outcome === 'win' ? 1 : -1;
    const hitAt = 0.42;
    const lunge = k < hitAt ? easeInOut(k / hitAt) : 1 - 0.35 * easeOut((k - hitAt) / (1 - hitAt));
    const since = Math.max(0, k - hitAt);
    const hit = k >= hitAt;
    if (hit) this.emit('impact', events);
    const impactSec = hit ? ((k - hitAt) * this.tm.out) / 1000 : 0;
    const shakeAmp = (kind === 'rock' ? 9 : kind === 'draw' ? 5 : kind === 'spock' ? 6 : 3.5) * Math.pow(1 - clamp01(since * 2.2), 2) * (this.motion === 'quick' ? 0.5 : 1);
    if (hit) { f.shake = { x: Math.sin(ms / 23) * shakeAmp, y: Math.cos(ms / 19) * shakeAmp }; f.impact = { t: impactSec, kind }; f.flash = Math.max(f.flash, 0.5 * (1 - clamp01(since * 4))); }

    if (!win || !lose) {
      // draw: both hands bump together then back off
      const bump = k < hitAt ? easeInOut(k / hitAt) : 1 - easeOut((k - hitAt) / (1 - hitAt));
      for (const h of [f.p1, f.p2]) { h.dy = 38 * bump; h.rot = (hit ? Math.sin(ms / 60) * 4 : 0) * (1 - k); h.glow = 0.6 * (hit ? 1 - since : 0); }
      return;
    }
    void sgn;
    switch (kind) {
      case 'paper':
        win.dy = 62 * lunge; win.dx = Math.sin(k * Math.PI * 1.5) * 26; win.rot = Math.sin(k * Math.PI * 2) * 5; win.scale *= 1 + 0.08 * bell(k);
        lose.dy = -14 * easeOut(since * 2.2) * (hit ? 1 : 0); lose.rot = hit ? Math.sin(ms / 70) * 2 : 0;
        break;
      case 'scissors': {
        win.dy = 56 * lunge;
        const snip = hit ? 0.5 + 0.5 * Math.sin(ms / 38) : 0;
        win.pose = { ...win.pose, ang: [lerp(-0.2, -0.02, snip), lerp(0.2, 0.03, snip), win.pose.ang[2], win.pose.ang[3]] };
        lose.dy = -18 * easeOut(since * 2.5) * (hit ? 1 : 0); lose.rot = hit ? Math.sin(ms / 45) * 3 : 0;
        break;
      }
      case 'lizard': {
        win.dy = 54 * lunge; win.rot = Math.sin(ms / 52) * 3;
        const chomp = hit ? 0.5 + 0.5 * Math.sin(ms / 44) : 0;
        const e = lerp(0.55, 0.12, chomp);
        win.pose = { ...win.pose, ext: [e, e, e, e] };
        lose.dy = -20 * easeOut(since * 2.4) * (hit ? 1 : 0);
        break;
      }
      case 'spock':
        win.dy = 60 * lunge; win.glow = hit ? 1 : 0.3; win.scale *= 1 + 0.1 * bell(k);
        lose.dy = -26 * easeOut(since * 2.2) * (hit ? 1 : 0); lose.rot = hit ? Math.sin(ms / 40) * 4 : 0;
        break;
      default: // rock
        win.dy = 74 * lunge; win.scale *= 1 + 0.12 * bell(k * 1.4); win.glow = hit ? 0.8 : 0;
        lose.dy = -30 * easeOut(since * 3) * (hit ? 1 : 0); lose.rot = hit ? Math.sin(ms / 38) * 5 * (1 - since) : 0;
    }
  }
}

export type ConfettiPiece = { x: number; y: number; r: number; w: number; h: number; color: number };

/** Deterministic confetti positions for time `t` seconds after the start. `count` is bounded by graphics quality. */
export function confettiAt(count: number, t: number, w: number, h: number): ConfettiPiece[] {
  const out: ConfettiPiece[] = [];
  for (let i = 0; i < count; i++) {
    const a = (Math.sin(i * 12.9898) * 43758.5453) % 1; const b = (Math.sin(i * 78.233 + 1) * 24634.6345) % 1; const c = (Math.sin(i * 39.346 + 2) * 12345.6789) % 1;
    const rx = Math.abs(a); const delay = Math.abs(b) * 0.9;
    const age = t - delay;
    if (age < 0) continue;
    const fall = age * (h * 0.38 + Math.abs(c) * h * 0.22);
    out.push({ x: rx * w + Math.sin(age * 3 + i) * 18, y: -20 + fall, r: age * (3 + Math.abs(c) * 6) + i, w: 5 + Math.abs(c) * 5, h: 8 + Math.abs(a) * 5, color: i % 5 });
  }
  return out.filter(p => p.y < h + 30);
}
