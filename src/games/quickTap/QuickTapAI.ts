import { SeededRandom } from '../shared/ai/SeededRandom';
import { AI_PROFILES, type AiProfile } from './QuickTapConfig';
import type { QtLevel, Rect, TargetKind } from './QuickTapTypes';

/** The slice of a target the AI is allowed to look at: what is on screen the moment it spawns. */
export type SeenTarget = { at: number; life: number; kind: TargetKind; x: number; y: number; vx: number; vy: number; radius: number };
export type AiTargetAction = { delayMs: number; x: number; y: number; deliberate: boolean };

/** Sum of four uniforms: a cheap, bounded, deterministic bell curve with standard deviation about 0.577. */
const bell = (rng: SeededRandom): number => (rng.next() + rng.next() + rng.next() + rng.next() - 2) * 1.732;

/**
 * Simulated opponent. Every method plans from the moment a signal or target becomes ACTIVE and uses only the AI's own seeded
 * generator and the level profile. None of the methods accepts the human player's timing, taps or score, and nothing is
 * revised after the human acts, so the computer cannot see or react to what the human does.
 */
export class QuickTapAI {
  readonly profile: AiProfile;
  private lastTargetAt = -Infinity;
  constructor(readonly level: QtLevel, private readonly rng: SeededRandom) { this.profile = AI_PROFILES[level]; }

  /** Delay from GO to the AI's tap, ms. */
  reactionDelay(): number { return this.rng.range(this.profile.react[0], this.profile.react[1]); }

  /** Colour Reflex: extra search time grows with the number of items on screen. */
  colorPlan(itemCount: number): { delayMs: number; wrongFirst: boolean; recoverMs: number; wrongPick: number } {
    const delayMs = this.reactionDelay() + this.rng.range(60, 160) + itemCount * 14;
    return { delayMs, wrongFirst: this.rng.chance(this.profile.wrongColorRate), recoverMs: this.rng.range(260, 480), wrongPick: this.rng.next() };
  }

  /** Speed Tap: a steady rate with some variance, and a slow first tap. */
  speedRate(): number { return this.rng.range(this.profile.tps[0], this.profile.tps[1]); }
  speedStartDelay(): number { return this.rng.range(120, 320); }
  speedInterval(rate: number): number { return (1000 / rate) * (1 + this.rng.noise(0.28)); }

  /** Target Rush: what to do about one newly spawned target (or nothing). */
  targetPlan(t: SeenTarget, rect: Rect): AiTargetAction | null {
    const p = this.profile;
    const distractor = t.kind === 'distractor';
    if (distractor) {
      if (!this.rng.chance(p.distractorRate * 0.5)) return null;
    } else if (this.rng.chance(p.missRate)) return null;
    let delayMs = this.rng.range(p.react[0], p.react[1]) * 0.55 + this.rng.range(p.aimMs[0], p.aimMs[1]);
    delayMs = Math.max(delayMs, this.lastTargetAt + p.tapGapMs - t.at);
    if (delayMs >= t.life * 0.92) return null;
    this.lastTargetAt = t.at + delayMs;
    const s = delayMs / 1000;
    const lead = 1 + this.rng.noise(p.leadError);
    let x = t.x + t.vx * s * lead;
    let y = t.y + t.vy * s * lead;
    // The AI does not model wall bounces: it just stays on the board.
    x = Math.min(rect.x + rect.w, Math.max(rect.x, x));
    y = Math.min(rect.y + rect.h, Math.max(rect.y, y));
    x += bell(this.rng) * p.jitterPx;
    y += bell(this.rng) * p.jitterPx;
    return { delayMs, x, y, deliberate: !distractor };
  }

  /** Precision Tap: signed timing error (ms) added to the moment the marker crosses the zone centre. */
  precisionError(): number { return bell(this.rng) * this.profile.precisionErrMs; }

  /** Ghost opponents (solo challenges): a fixed time with a small jitter. Not a level of the AI. */
  static ghostDelay(base: number, rng: SeededRandom): number { return Math.max(100, base + rng.noise(12)); }
}
