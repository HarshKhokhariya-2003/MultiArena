import { SeededRandom } from '../../shared/ai/SeededRandom';
import { QuickTapAI } from '../QuickTapAI';
import { peakRate } from '../ReactionTimer';
import type { ModeResult, OpponentKind, Owner, PlayMode, QtLevel } from '../QuickTapTypes';
import { ModeBase } from './ModeBase';

export type SpeedConfig = { durationSec: number; opponent: OpponentKind; level: QtLevel; seed: number; /** Solo ghost rate in taps/s. */ ghostRate?: number };

/**
 * Speed Tap: count valid taps in a fixed window. One valid tap per touch-down: a held finger counts once, and with several
 * fingers every distinct touch that goes down inside the player's zone counts once. Touches that arrive before the start
 * or after the end (by touch time) are invalid and only counted as such.
 */
export class SpeedTap extends ModeBase {
  readonly kind: PlayMode = 'speed';
  startAt = 0;
  endAt = 0;
  readonly counts: [number, number] = [0, 0];
  readonly times: [number[], number[]] = [[], []];
  private left: [number, number] = [0, 0];
  private ai: QuickTapAI | null;
  private rate = 0;
  private nextAi = Infinity;
  private rng: SeededRandom;

  constructor(private readonly cfg: SpeedConfig) {
    super(cfg.opponent === 'ghost' ? 1 : 2, 1);
    this.rng = new SeededRandom(cfg.seed);
    this.ai = cfg.opponent === 'ai' ? new QuickTapAI(cfg.level, this.rng) : null;
  }
  get durationMs(): number { return this.cfg.durationSec * 1000; }
  /** Milliseconds left in the playing window. */
  remainingMs(now: number): number { return this.phase === 'playing' ? Math.max(0, this.endAt - now) : this.phase === 'over' ? 0 : this.durationMs; }

  protected begin(now: number): void {
    this.startAt = now;
    this.endAt = now + this.durationMs;
    this.setPhase('playing', now);
    this.round = 1;
    if (this.ai) { this.rate = this.ai.speedRate(); this.nextAi = now + this.ai.speedStartDelay(); }
    else if (this.cfg.opponent === 'ghost') { this.rate = this.cfg.ghostRate ?? 5; this.nextAi = now + 250; }
  }

  private addTap(owner: Owner, t: number): void {
    this.counts[owner]++;
    const ts = this.times[owner];
    ts.push(t);
    while (t - ts[this.left[owner]] >= 1000) this.left[owner]++;
    const inWindow = ts.length - this.left[owner];
    if (inWindow > this.stats[owner].peakRate) this.stats[owner].peakRate = inWindow;
    this.stats[owner].taps = this.counts[owner];
    this.scores[owner] = this.counts[owner];
    this.emit({ k: 'tap', who: owner, valid: true, count: this.counts[owner] });
  }

  tap(owner: Owner, _x: number, _y: number, t: number, _now: number): void {
    if (this.pausedAtNow !== null || this.phase === 'over' || this.phase === 'idle') return;
    if (owner === 1 && this.cfg.opponent !== 'human') return;
    if (this.phase === 'playing' && t >= this.startAt && t < this.endAt) { this.addTap(owner, t); return; }
    this.stats[owner].invalidTaps++;
    this.emit({ k: 'tap', who: owner, valid: false, count: this.counts[owner] });
  }

  protected tickActive(now: number): void {
    if (this.phase !== 'playing') return;
    const upTo = Math.min(now, this.endAt - 1e-6);
    if (this.cfg.opponent !== 'human') {
      while (this.nextAi <= upTo) {
        this.addTap(1, this.nextAi);
        const gap = this.ai ? this.ai.speedInterval(this.rate) : (1000 / this.rate) * (1 + this.rng.noise(0.1));
        this.nextAi += Math.max(40, gap);
      }
    }
    if (now >= this.endAt) this.finish(now, 'time');
  }

  protected onPause(): void {}
  protected onResume(_now: number, pausedMs: number): void {
    if (this.phase === 'playing') {
      this.startAt += pausedMs;
      this.endAt += pausedMs;
      for (const ts of this.times) for (let i = 0; i < ts.length; i++) ts[i] += pausedMs;
      if (Number.isFinite(this.nextAi)) this.nextAi += pausedMs;
    }
  }

  /** Peak taps inside any 1 s sliding window, recomputed from the raw taps. */
  peak(owner: Owner): number { return peakRate(this.times[owner]); }
  tapsPerSecond(owner: Owner): number { return this.counts[owner] / this.cfg.durationSec; }

  result(): ModeResult {
    const w = ModeBase.decide(this.counts[0], this.counts[1]);
    return { winner: w, scores: [this.counts[0], this.counts[1]], roundsWon: [w === 'p1' ? 1 : 0, w === 'p2' ? 1 : 0], roundCount: 1, reason: 'time' };
  }
}
