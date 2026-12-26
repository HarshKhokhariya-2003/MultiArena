import { SeededRandom } from '../../shared/ai/SeededRandom';
import { QuickTapAI, type SeenTarget } from '../QuickTapAI';
import type { LocalArea, ModeResult, OpponentKind, Owner, PlayMode, QtLevel, Rect, TargetKind } from '../QuickTapTypes';
import { ModeBase } from './ModeBase';

export type TargetSpec = {
  id: number;
  /** Spawn time in ms since the round started. */
  at: number;
  life: number;
  kind: TargetKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
};

export type TargetParams = {
  gapStart: number;
  gapEnd: number;
  lifeStart: number;
  lifeEnd: number;
  movingRate: number;
  shrinkRate: number;
  bonusRate: number;
  distractorRate: number;
  maxConcurrent: number;
  /** Multiplies the speed of moving targets. */
  speed: number;
  /** Fraction of the round before moving targets can appear. */
  movingAfter: number;
};
export const DEFAULT_TARGET_PARAMS: TargetParams = {
  gapStart: 900, gapEnd: 420, lifeStart: 2300, lifeEnd: 1400, movingRate: 0.22, shrinkRate: 0.16, bonusRate: 0.08, distractorRate: 0.14, maxConcurrent: 3, speed: 1, movingAfter: 0.12,
};

export const POINTS: Record<TargetKind, number> = { static: 10, moving: 15, shrinking: 12, bonus: 30, distractor: -15 };
export const MISS_PENALTY = 3;
/** Hit radius is `radius * HIT_SCALE + HIT_PAD`: slightly generous, identical for every player and quality level. */
export const HIT_SCALE = 1.2;
export const HIT_PAD = 5;
/** Targets are kept in the live list this long past their life so a touch stamped just before expiry is still judged fairly. */
export const EXPIRE_GRACE_MS = 60;
const SHRINK_END = 0.45;

export const comboMultiplier = (combo: number): number => Math.min(4, 1 + Math.floor(combo / 5));
export const hitRadiusOf = (radius: number): number => radius * HIT_SCALE + HIT_PAD;

export const targetRadiusFor = (rect: Rect): number => Math.max(24, Math.min(42, Math.min(rect.w, rect.h) * 0.1));

/** Reflects a coordinate back into [lo, hi]. */
const reflect = (v: number, lo: number, hi: number): number => {
  const span = hi - lo;
  if (span <= 0) return lo;
  let d = (v - lo) % (2 * span);
  if (d < 0) d += 2 * span;
  return lo + (d <= span ? d : 2 * span - d);
};

/** Position of a target `sinceSpawnMs` after it appeared. Moving targets bounce off the play rectangle edges. */
export function targetPos(s: TargetSpec, sinceSpawnMs: number, rect: Rect): { x: number; y: number } {
  if (s.vx === 0 && s.vy === 0) return { x: s.x, y: s.y };
  const sec = Math.max(0, sinceSpawnMs) / 1000;
  const pad = s.radius;
  return { x: reflect(s.x + s.vx * sec, rect.x + pad, rect.x + rect.w - pad), y: reflect(s.y + s.vy * sec, rect.y + pad, rect.y + rect.h - pad) };
}

export function radiusAt(s: TargetSpec, sinceSpawnMs: number): number {
  if (s.kind !== 'shrinking') return s.radius;
  const p = Math.min(1, Math.max(0, sinceSpawnMs / s.life));
  return s.radius * (1 - (1 - SHRINK_END) * p);
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/**
 * Deterministic target sequence for one round. Every target (including the whole path of a moving one) lies inside `rect`,
 * which the caller derives from the play area minus the HUD, pad and screen margins, so targets never land under the HUD.
 */
export function generateSchedule(seed: number, rect: Rect, durationMs: number, params: TargetParams = DEFAULT_TARGET_PARAMS): TargetSpec[] {
  const rng = new SeededRandom(seed * 2654435761 + 12345);
  const r0 = targetRadiusFor(rect);
  const out: TargetSpec[] = [];
  let at = 500;
  let id = 1;
  const lastSpawn = durationMs - 700;
  while (at < lastSpawn) {
    const p = at / durationMs;
    const life = lerp(params.lifeStart, params.lifeEnd, p) * rng.range(0.9, 1.1);
    const live = out.filter(o => o.at + o.life > at);
    if (live.length >= params.maxConcurrent) {
      at = Math.min(...live.map(o => o.at + o.life)) + 20;
      continue;
    }
    let kind: TargetKind = 'static';
    const roll = rng.next();
    const dRate = params.distractorRate;
    if (roll < dRate && out.length > 2) kind = 'distractor';
    else if (roll < dRate + params.bonusRate && out.length > 3) kind = 'bonus';
    else if (roll < dRate + params.bonusRate + params.movingRate && p >= params.movingAfter) kind = 'moving';
    else if (roll < dRate + params.bonusRate + params.movingRate + params.shrinkRate) kind = 'shrinking';
    const radius = kind === 'bonus' ? r0 * 0.82 : r0;
    const lifeMs = kind === 'bonus' ? Math.min(life, 1200) : kind === 'distractor' ? Math.min(life, 1500) : life;
    const minX = rect.x + radius + 2;
    const maxX = rect.x + rect.w - radius - 2;
    const minY = rect.y + radius + 2;
    const maxY = rect.y + rect.h - radius - 2;
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 8; tries++) {
      x = rng.range(minX, Math.max(minX, maxX));
      y = rng.range(minY, Math.max(minY, maxY));
      if (live.every(o => Math.hypot(o.x - x, o.y - y) > (o.radius + radius) * 1.7)) break;
    }
    let vx = 0;
    let vy = 0;
    if (kind === 'moving') {
      const sp = rect.w * rng.range(0.18, 0.32) * params.speed;
      const a = rng.range(0, Math.PI * 2);
      vx = Math.cos(a) * sp;
      vy = Math.sin(a) * sp;
    }
    out.push({ id: id++, at: Math.round(at), life: Math.round(lifeMs), kind, x, y, vx, vy, radius });
    at += lerp(params.gapStart, params.gapEnd, p) * rng.range(0.8, 1.2);
  }
  return out;
}

/** Sum of every positive target at its base value (no combo): the ceiling a perfect player could approach. */
export const scheduleBaseScore = (s: readonly TargetSpec[]): number => s.reduce((a, t) => a + (t.kind === 'distractor' ? 0 : POINTS[t.kind]), 0);

export type TargetConfig = {
  durationSec: number;
  opponent: OpponentKind;
  level: QtLevel;
  seed: number;
  area: LocalArea;
  params?: TargetParams;
  /** Solo ghost score (challenge levels). Reported as the opponent score at the end, no field is simulated. */
  ghostScore?: number;
};

/** One player's private field. Both fields hold the same schedule objects but independent hit state. */
export class TargetField {
  score = 0;
  combo = 0;
  best = 0;
  nextIdx = 0;
  /** Targets that have spawned and not yet been removed. */
  live: TargetSpec[] = [];
  consumed = new Set<number>();
  constructor(readonly owner: Owner, readonly schedule: readonly TargetSpec[]) {}
}

export class TargetRush extends ModeBase {
  readonly kind: PlayMode = 'target';
  startAt = 0;
  endAt = 0;
  readonly schedule: TargetSpec[];
  readonly fields: [TargetField, TargetField];
  private ai: QuickTapAI | null;
  private pending: Array<{ at: number; x: number; y: number; targetId: number }> = [];
  private readonly rect: Rect;

  constructor(private readonly cfg: TargetConfig) {
    super(cfg.opponent === 'ghost' ? 1 : 2, 1);
    this.rect = cfg.area.play;
    this.schedule = generateSchedule(cfg.seed, this.rect, cfg.durationSec * 1000, cfg.params);
    this.fields = [new TargetField(0, this.schedule), new TargetField(1, this.schedule)];
    this.ai = cfg.opponent === 'ai' ? new QuickTapAI(cfg.level, new SeededRandom(cfg.seed ^ 0x5bd1e995)) : null;
  }
  get durationMs(): number { return this.cfg.durationSec * 1000; }
  get playRect(): Rect { return this.rect; }
  elapsed(now: number): number { return Math.max(0, now - this.startAt); }
  remainingMs(now: number): number { return this.phase === 'playing' ? Math.max(0, this.endAt - now) : this.phase === 'over' ? 0 : this.durationMs; }
  /** Accuracy = hits / (hits + misses + distractor taps) for one player. */
  accuracy(owner: Owner): number {
    const s = this.stats[owner];
    const d = s.hits + s.misses + s.distractorTaps;
    return d === 0 ? 0 : s.hits / d;
  }

  protected begin(now: number): void {
    this.startAt = now;
    this.endAt = now + this.durationMs;
    this.round = 1;
    this.setPhase('playing', now);
  }

  private advance(f: TargetField, elapsed: number): void {
    while (f.nextIdx < this.schedule.length && this.schedule[f.nextIdx].at <= elapsed) {
      const sp = this.schedule[f.nextIdx++];
      f.live.push(sp);
      this.emit({ k: 'spawn', who: f.owner, id: sp.id, kind: sp.kind });
      if (f.owner === 1 && this.ai) {
        const seen: SeenTarget = { at: sp.at, life: sp.life, kind: sp.kind, x: sp.x, y: sp.y, vx: sp.vx, vy: sp.vy, radius: sp.radius };
        const act = this.ai.targetPlan(seen, this.rect);
        if (act) this.pending.push({ at: sp.at + act.delayMs, x: act.x, y: act.y, targetId: sp.id });
      }
    }
    if (f.live.length) {
      const keep: TargetSpec[] = [];
      for (const sp of f.live) {
        if (elapsed > sp.at + sp.life + EXPIRE_GRACE_MS) {
          if (!f.consumed.has(sp.id)) {
            this.emit({ k: 'expire', who: f.owner, id: sp.id });
            // A real target that slips away ends the streak; letting a decoy expire is the right move.
            if (sp.kind !== 'distractor') f.combo = 0;
          }
        }
        else keep.push(sp);
      }
      f.live = keep;
    }
  }

  /** Candidate under the point at `elapsed` ms, nearest first. */
  private pick(f: TargetField, x: number, y: number, elapsed: number): TargetSpec | null {
    let best: TargetSpec | null = null;
    let bestScore = Infinity;
    for (const sp of f.live) {
      if (f.consumed.has(sp.id)) continue;
      const since = elapsed - sp.at;
      if (since < 0 || since > sp.life) continue;
      const p = targetPos(sp, since, this.rect);
      const d = Math.hypot(x - p.x, y - p.y);
      const reach = hitRadiusOf(radiusAt(sp, since));
      if (d <= reach && d - reach < bestScore) { best = sp; bestScore = d - reach; }
    }
    return best;
  }

  private onTap(owner: Owner, x: number, y: number, tElapsed: number): void {
    const f = this.fields[owner];
    const st = this.stats[owner];
    this.advance(f, tElapsed);
    const sp = this.pick(f, x, y, tElapsed);
    if (!sp) {
      st.misses++;
      f.combo = 0;
      const before = f.score;
      f.score = Math.max(0, f.score - MISS_PENALTY);
      this.scores[owner] = f.score;
      this.emit({ k: 'miss', who: owner, x, y, points: f.score - before });
      return;
    }
    f.consumed.add(sp.id);
    const pos = targetPos(sp, tElapsed - sp.at, this.rect);
    if (sp.kind === 'distractor') {
      st.distractorTaps++;
      f.combo = 0;
      const before = f.score;
      f.score = Math.max(0, f.score + POINTS.distractor);
      this.scores[owner] = f.score;
      this.emit({ k: 'distractor', who: owner, id: sp.id, points: f.score - before, x: pos.x, y: pos.y });
      return;
    }
    const mult = comboMultiplier(f.combo);
    const pts = POINTS[sp.kind] * mult;
    f.combo++;
    f.best = Math.max(f.best, f.combo);
    st.hits++;
    st.highestCombo = f.best;
    f.score += pts;
    this.scores[owner] = f.score;
    this.emit({ k: 'hit', who: owner, id: sp.id, kind: sp.kind, points: pts, combo: f.combo, mult, x: pos.x, y: pos.y });
  }

  tap(owner: Owner, x: number, y: number, t: number, _now: number): void {
    if (this.pausedAtNow !== null || this.phase !== 'playing') return;
    if (owner === 1 && this.cfg.opponent !== 'human') return;
    if (t < this.startAt || t >= this.endAt) return;
    this.onTap(owner, x, y, t - this.startAt);
  }

  protected tickActive(now: number): void {
    if (this.phase !== 'playing') return;
    const el = Math.min(now, this.endAt) - this.startAt;
    this.advance(this.fields[0], el);
    if (this.cfg.opponent !== 'ghost') this.advance(this.fields[1], el);
    if (this.pending.length) {
      this.pending.sort((a, b) => a.at - b.at);
      while (this.pending.length && this.pending[0].at <= el) {
        const a = this.pending.shift()!;
        this.onTap(1, a.x, a.y, a.at);
      }
    }
    if (now >= this.endAt) {
      if (this.cfg.opponent === 'ghost') { this.fields[1].score = this.cfg.ghostScore ?? 0; this.scores[1] = this.fields[1].score; }
      this.finish(now, 'time');
    }
  }

  protected onPause(): void {}
  protected onResume(_now: number, pausedMs: number): void {
    if (this.phase === 'playing') { this.startAt += pausedMs; this.endAt += pausedMs; }
  }

  result(): ModeResult {
    const w = ModeBase.decide(this.scores[0], this.scores[1]);
    return { winner: w, scores: [this.scores[0], this.scores[1]], roundsWon: [w === 'p1' ? 1 : 0, w === 'p2' ? 1 : 0], roundCount: 1, reason: 'time' };
  }
}
