import { SeededRandom } from '../../shared/ai/SeededRandom';
import { QuickTapAI } from '../QuickTapAI';
import type { Judgement, ModeResult, OpponentKind, Owner, PlayMode, PrecisionPattern, QtLevel } from '../QuickTapTypes';
import { ModeBase } from './ModeBase';

export type PrecisionRound = {
  pattern: PrecisionPattern;
  /** Sweeps per second at the start (a sweep is one trip across the bar). */
  speed: number;
  accel: number;
  zoneCenter: number;
  /** Half width of the zone in bar units (the bar is 0..1). */
  zoneHalf: number;
};

/** Judgement thresholds are ratios of |marker - zone centre| to the zone half width. Boundaries are inclusive. */
export const JUDGE_LIMITS = { perfect: 0.2, great: 0.55, good: 1 } as const;
export const JUDGE_POINTS: Record<Judgement, number> = { perfect: 100, great: 70, good: 40, miss: 0 };
export const STREAK_BONUS = 10;
export const STREAK_CAP = 5;
export const READY_MS = 800;
/** A round with a missing tap ends after this long. */
export const ROUND_MAX_MS = 4200;
export const TAP_GRACE_MS = 120;

export const judge = (marker: number, center: number, half: number): Judgement => {
  const ratio = Math.abs(marker - center) / half - 1e-9; // tolerance for floating point at the exact boundaries
  return ratio <= JUDGE_LIMITS.perfect ? 'perfect' : ratio <= JUDGE_LIMITS.great ? 'great' : ratio <= JUDGE_LIMITS.good ? 'good' : 'miss';
};

/** Marker position 0..1 at `ms` after the sweep started. Deterministic: the display and the judgement use this same function. */
export function markerAt(r: PrecisionRound, ms: number): number {
  const s = Math.max(0, ms) / 1000;
  const phase = r.speed * s + 0.5 * r.accel * s * s;
  if (r.pattern === 'linear') return phase - Math.floor(phase);
  const m = phase % 2;
  return m < 1 ? m : 2 - m;
}

/** Difficulty rises with the round index: faster marker, narrower zone, new patterns. `boost` makes challenge levels harder. */
export function precisionRound(index: number, rng: SeededRandom, boost = 0): PrecisionRound {
  const i = Math.max(0, index) + boost;
  const pattern: PrecisionPattern = (['linear', 'pingpong', 'accelerating'] as const)[Math.max(0, index) % 3];
  return {
    pattern,
    speed: Math.min(1.7, 0.55 + 0.09 * i),
    accel: pattern === 'accelerating' ? 0.14 + 0.025 * i : 0,
    zoneCenter: rng.range(0.22, 0.78),
    zoneHalf: Math.max(0.04, 0.14 - 0.012 * i),
  };
}

/** Earliest time (ms) at or after `fromMs` at which the marker passes the zone centre, scanning the real marker function. */
export function nextCrossing(r: PrecisionRound, fromMs: number, stepMs = 4, maxMs = 8000): number {
  let prev = markerAt(r, fromMs) - r.zoneCenter;
  for (let t = fromMs + stepMs; t <= fromMs + maxMs; t += stepMs) {
    const cur = markerAt(r, t) - r.zoneCenter;
    if (prev === 0 || (prev < 0) !== (cur < 0)) {
      // Linear wrap-around jumps from 1 to 0, which is not a crossing; reject big discontinuities.
      if (Math.abs(cur - prev) < 0.5) return t - stepMs * (Math.abs(cur) / (Math.abs(cur) + Math.abs(prev) || 1));
    }
    prev = cur;
  }
  return fromMs + maxMs * 0.5;
}

export type PrecisionConfig = { rounds: number; opponent: OpponentKind; level: QtLevel; seed: number; boost?: number };

export class PrecisionTap extends ModeBase {
  readonly kind: PlayMode = 'precision';
  config: PrecisionRound | null = null;
  /** Time the current sweep started. */
  sweepAt = 0;
  readonly tapped: [{ t: number; j: Judgement; points: number; marker: number } | null, { t: number; j: Judgement; points: number; marker: number } | null] = [null, null];
  readonly streak: [number, number] = [0, 0];
  roundPoints: [number, number] = [0, 0];
  private rng: SeededRandom;
  private ai: QuickTapAI | null;
  private aiAt: number | null = null;
  private voided = false;
  private lastRoundIndex = 0;

  constructor(private readonly cfg: PrecisionConfig) {
    super(cfg.opponent === 'ghost' ? 1 : 2, cfg.rounds);
    this.rng = new SeededRandom(cfg.seed);
    this.ai = cfg.opponent === 'ai' ? new QuickTapAI(cfg.level, new SeededRandom(cfg.seed ^ 0x27d4eb2f)) : null;
  }

  protected begin(now: number): void { this.round = 1; this.prepare(now); }

  private prepare(now: number): void {
    this.config = precisionRound(this.round - 1, this.rng, this.cfg.boost ?? 0);
    this.tapped[0] = null; this.tapped[1] = null;
    this.roundPoints = [0, 0];
    this.aiAt = null;
    this.voided = false;
    this.setPhase('wait', now);
    this.emit({ k: 'wait', round: this.round });
  }

  private startSweep(now: number): void {
    this.sweepAt = now;
    this.setPhase('playing', now);
    this.emit({ k: 'go', at: now });
    if (this.ai && this.config) {
      const cross = nextCrossing(this.config, 300);
      this.aiAt = now + Math.max(250, cross + this.ai.precisionError());
    }
  }

  markerNow(now: number): number { return this.config ? markerAt(this.config, now - this.sweepAt) : 0; }

  tap(owner: Owner, _x: number, _y: number, t: number, _now: number): void {
    if (this.pausedAtNow !== null || this.phase !== 'playing' || !this.config) return;
    if (owner === 1 && this.cfg.opponent !== 'human') return;
    if (this.tapped[owner]) return;
    if (t < this.sweepAt) { this.stats[owner].invalidTaps++; return; }
    this.register(owner, t);
  }

  /** Judges the tap against the real marker position at the real tap time. */
  private register(owner: Owner, t: number): void {
    const c = this.config!;
    const marker = markerAt(c, t - this.sweepAt);
    const j = judge(marker, c.zoneCenter, c.zoneHalf);
    const st = this.stats[owner];
    st.judgements[j]++;
    let points = JUDGE_POINTS[j];
    if (j === 'miss') this.streak[owner] = 0;
    else { this.streak[owner]++; points += STREAK_BONUS * Math.min(STREAK_CAP, this.streak[owner] - 1); st.highestCombo = Math.max(st.highestCombo, this.streak[owner]); }
    this.tapped[owner] = { t, j, points, marker };
    this.roundPoints[owner] += points;
    this.scores[owner] += points;
    this.emit({ k: 'judge', who: owner, j, points, error: Math.abs(marker - c.zoneCenter) / c.zoneHalf });
  }

  protected tickActive(now: number): void {
    if (this.phase === 'wait') { if (now - this.phaseAt >= READY_MS) this.startSweep(now); return; }
    if (this.phase === 'playing') {
      if (this.aiAt !== null && now >= this.aiAt && !this.tapped[1]) this.register(1, this.aiAt);
      const humans: Owner[] = this.cfg.opponent === 'human' ? [0, 1] : [0];
      const allIn = humans.every(o => this.tapped[o]) && (this.cfg.opponent === 'human' || this.cfg.opponent === 'ghost' || this.tapped[1]);
      if (allIn || now - this.sweepAt >= ROUND_MAX_MS) this.endRound(now);
      return;
    }
    if (this.phase === 'between' && now - this.phaseAt >= 1300) {
      if (this.round >= this.totalRounds) this.finish(now, 'rounds');
      else { this.round++; this.prepare(now); }
    }
  }

  private endRound(now: number): void {
    for (const o of [0, 1] as const) {
      if (o === 1 && this.cfg.opponent === 'ghost') continue;
      if (!this.tapped[o]) { this.stats[o].judgements.miss++; this.streak[o] = 0; this.emit({ k: 'judge', who: o, j: 'miss', points: 0, error: 9 }); }
    }
    const [a, b] = this.roundPoints;
    const winner: Owner | null = a === b ? null : a > b ? 0 : 1;
    if (winner !== null) this.roundsWon[winner]++;
    this.lastRoundIndex = this.round;
    this.emit({ k: 'roundEnd', round: this.round, winner, reason: 'score' });
    this.setPhase('between', now);
  }

  protected onPause(): void { if (this.phase === 'wait' || this.phase === 'playing') { this.voided = true; this.emit({ k: 'void' }); } }
  protected onResume(now: number): void {
    if (!this.voided) return;
    // A sweep that was interrupted is void: undo any points taken in it and start the round again.
    for (const o of [0, 1] as const) {
      const tp = this.tapped[o];
      if (tp) { this.scores[o] -= this.roundPoints[o]; this.stats[o].judgements[tp.j]--; }
    }
    this.emit({ k: 'replay', reason: 'void' });
    this.prepare(now);
  }

  /** Fraction of taps that were not a miss, for one player. */
  accuracy(owner: Owner): number {
    const j = this.stats[owner].judgements;
    const n = j.perfect + j.great + j.good + j.miss;
    return n === 0 ? 0 : (j.perfect + j.great + j.good) / n;
  }
  get completedRounds(): number { return this.lastRoundIndex; }

  result(): ModeResult {
    const w = ModeBase.decide(this.scores[0], this.scores[1]);
    return { winner: w, scores: [this.scores[0], this.scores[1]], roundsWon: [this.roundsWon[0], this.roundsWon[1]], roundCount: this.lastRoundIndex, reason: 'rounds' };
  }
}
