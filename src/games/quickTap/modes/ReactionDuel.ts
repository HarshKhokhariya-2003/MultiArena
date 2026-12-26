import { SeededRandom } from '../../shared/ai/SeededRandom';
import { QuickTapAI } from '../QuickTapAI';
import { TIMING } from '../QuickTapConfig';
import { classifyTouch, isTie, randomDelay, type TouchClass } from '../ReactionTimer';
import type { FalseStartRule, LocalArea, ModeResult, OpponentKind, Owner, PlayMode, QtLevel } from '../QuickTapTypes';
import { ModeBase } from './ModeBase';

export type ReactionConfig = {
  rounds: number;
  opponent: OpponentKind;
  falseStart: FalseStartRule;
  level: QtLevel;
  seed: number;
  /** Ghost reaction in ms (solo challenge levels). */
  ghostMs?: number;
  tieMs?: number;
  /** A tie replays the round (default) or gives both players the point. */
  tie?: 'replay' | 'share';
  area: LocalArea;
};

export type RoundTap = { t: number; ms: number; adj: number };
export type PlannedAction = { at: number; x: number; y: number; done: boolean };
export type TapVerdict = 'correct' | 'wrong' | 'none';

/**
 * The reaction round machine shared by Reaction Duel and Color Reflex:
 *
 *   countdown -> wait (random 1.5-5 s) -> go -> between (result) -> wait ... -> over
 *
 * False starts follow `cfg.falseStart`: `lose` (round to the opponent), `penalty` (+400 ms on that player's time, the round
 * continues) or `redo` (replay with a fresh delay; three false starts in one round forfeits it, so stalling never pays).
 * Reactions are staged per round and committed to the stats only when the round actually completes, so a round that is
 * interrupted (pause, false start, timeout) never contributes a reaction time.
 */
export class ReactionDuel extends ModeBase {
  readonly kind: PlayMode = 'duel';
  protected readonly rng: SeededRandom;
  protected readonly aiRng: SeededRandom;
  protected readonly ai: QuickTapAI | null;
  delayDue = 0;
  signalAt = 0;
  taps: [RoundTap | null, RoundTap | null] = [null, null];
  penalty: [number, number] = [0, 0];
  lockUntil: [number, number] = [0, 0];
  fsCount: [number, number] = [0, 0];
  plan: PlannedAction[] = [];
  resolveAt: number | null = null;
  played = 0;
  /** Winner of the last finished round (null: replay) and how it ended, for the renderer. */
  lastWinner: Owner | null = null;
  lastReason: 'faster' | 'falseStart' | 'tie' | 'timeout' | null = null;
  lastFalseStarter: Owner | null = null;
  /** Late reaction of the loser, shown in the result display. */
  shown: [number | null, number | null] = [null, null];
  private voided = false;
  private lastCounted = false;

  constructor(protected readonly cfg: ReactionConfig) {
    super(cfg.opponent === 'ghost' ? 1 : 2, cfg.rounds);
    this.rng = new SeededRandom(cfg.seed);
    this.aiRng = new SeededRandom(cfg.seed ^ 0x9e3779b9);
    this.ai = cfg.opponent === 'ai' ? new QuickTapAI(cfg.level, this.aiRng) : null;
  }

  // ---- subclass hooks ----
  /** Called whenever a (re)started round is prepared; Colour Reflex builds its layout here. */
  protected onPrepare(): void {}
  protected onGoStart(): void {}
  protected judgeTap(_owner: Owner, _x: number, _y: number): TapVerdict { return 'correct'; }
  protected planOpponent(): PlannedAction[] {
    if (this.cfg.opponent === 'ai' && this.ai) return [{ at: this.ai.reactionDelay(), x: 0, y: 0, done: false }];
    if (this.cfg.opponent === 'ghost') return [{ at: QuickTapAI.ghostDelay(this.cfg.ghostMs ?? 500, this.aiRng), x: 0, y: 0, done: false }];
    return [];
  }

  protected begin(now: number): void {
    this.round = 1;
    this.prepare(now);
  }

  protected prepare(now: number): void {
    this.taps = [null, null];
    this.penalty = [0, 0];
    this.lockUntil = [0, 0];
    this.plan = [];
    this.resolveAt = null;
    this.shown = [null, null];
    this.voided = false;
    this.delayDue = now + randomDelay(this.rng);
    this.setPhase('wait', now);
    this.onPrepare();
    this.emit({ k: 'wait', round: this.round });
  }

  protected tickActive(now: number): void {
    if (this.phase === 'wait') {
      if (now >= this.delayDue) this.startGo(now);
    } else if (this.phase === 'go') {
      for (const a of this.plan) {
        if (!a.done && this.signalAt + a.at <= now) { a.done = true; this.goTap(1, a.x, a.y, this.signalAt + a.at, now); if (this.phase !== 'go') return; }
      }
      if (this.resolveAt !== null && now >= this.resolveAt) this.resolveRound(now);
      else if (this.resolveAt === null && now - this.signalAt >= TIMING.goTimeoutMs) { this.emit({ k: 'replay', reason: 'timeout' }); this.lastReason = 'timeout'; this.lastWinner = null; this.endRound(null, 'timeout', now, false); }
    } else if (this.phase === 'between') {
      if (now - this.phaseAt >= TIMING.betweenMs) this.afterBetween(now);
    }
  }

  protected startGo(now: number): void {
    this.signalAt = now;
    this.setPhase('go', now);
    this.plan = this.planOpponent();
    this.onGoStart();
    this.emit({ k: 'go', at: now });
  }

  tap(owner: Owner, x: number, y: number, t: number, now: number): void {
    if (this.pausedAtNow !== null) return;
    if (owner === 1 && this.cfg.opponent !== 'human') return;
    if (this.phase === 'wait') this.falseStart(owner, now);
    else if (this.phase === 'go') this.goTap(owner, x, y, t, now);
    else if (this.phase === 'between') this.lateTap(owner, x, y, t);
  }

  protected goTap(owner: Owner, x: number, y: number, t: number, now: number): void {
    if (this.taps[owner]) return;
    if (t < this.lockUntil[owner]) return;
    const cls: TouchClass = classifyTouch(t, this.signalAt);
    if (cls !== 'valid') { this.falseStart(owner, now); return; }
    const verdict = this.judgeTap(owner, x, y);
    if (verdict === 'none') return;
    if (verdict === 'wrong') {
      this.lockUntil[owner] = t + TIMING.lockMs;
      this.stats[owner].wrong++;
      this.emit({ k: 'wrong', who: owner });
      return;
    }
    const ms = t - this.signalAt;
    const adj = ms + this.penalty[owner];
    this.taps[owner] = { t, ms, adj };
    this.emit({ k: 'reaction', who: owner, ms, adj, late: false });
    const best = Math.min(...this.taps.map(p => (p ? p.adj : Infinity)));
    this.resolveAt = this.signalAt + best + TIMING.settleMs;
  }

  protected lateTap(owner: Owner, x: number, y: number, t: number): void {
    if (!this.lastCounted || this.taps[owner] || this.shown[owner] !== null) return;
    if (classifyTouch(t, this.signalAt) !== 'valid' || t - this.signalAt > TIMING.goTimeoutMs) return;
    if (this.judgeTap(owner, x, y) !== 'correct') return;
    const ms = t - this.signalAt;
    this.shown[owner] = ms;
    this.stats[owner].reactions.push(ms);
    this.emit({ k: 'reaction', who: owner, ms, adj: ms + this.penalty[owner], late: true });
  }

  protected falseStart(owner: Owner, now: number): void {
    const rule = this.cfg.falseStart;
    this.stats[owner].falseStarts++;
    this.emit({ k: 'falseStart', who: owner, rule });
    if (rule === 'penalty') { this.penalty[owner] += TIMING.penaltyMs; return; }
    if (rule === 'redo' && ++this.fsCount[owner] < TIMING.maxRedo) {
      this.emit({ k: 'replay', reason: 'redo' });
      this.prepare(now);
      return;
    }
    this.lastFalseStarter = owner;
    this.endRound(this.cfg.opponent === 'ghost' && owner === 1 ? 0 : ((owner ^ 1) as Owner), 'falseStart', now, false);
  }

  protected resolveRound(now: number): void {
    const [a, b] = this.taps;
    let winner: Owner | null;
    let reason: 'faster' | 'tie' = 'faster';
    if (a && b) {
      if (isTie(a.adj, b.adj, this.cfg.tieMs ?? TIMING.tieMs)) { winner = null; reason = 'tie'; }
      else winner = a.adj < b.adj ? 0 : 1;
    } else winner = a ? 0 : 1;
    this.endRound(winner, reason, now, true);
  }

  /** `counted`: the round was decided by measured reactions, so they are committed to the stats. */
  protected endRound(winner: Owner | null, reason: 'faster' | 'falseStart' | 'tie' | 'timeout', now: number, counted: boolean): void {
    this.lastCounted = counted;
    this.lastWinner = winner;
    this.lastReason = reason;
    if (counted) {
      for (const o of [0, 1] as const) {
        const tp = this.taps[o];
        if (tp) { this.stats[o].reactions.push(tp.ms); this.shown[o] = tp.ms; }
      }
      if (this.cfg.opponent !== 'human' && !this.taps[1] && this.plan.length) this.shown[1] = this.plan[this.plan.length - 1].at;
      if (this.shown[1] !== null && !this.taps[1]) this.emit({ k: 'reaction', who: 1, ms: this.shown[1], adj: this.shown[1], late: true });
    }
    this.emit({ k: 'roundEnd', round: this.round, winner, reason });
    if (reason === 'tie') {
      if (this.cfg.tie === 'share') { this.roundsWon[0]++; this.roundsWon[1]++; this.played++; this.scores = [this.roundsWon[0], this.roundsWon[1]]; }
      else this.emit({ k: 'replay', reason: 'tie' });
    } else if (winner !== null) {
      this.roundsWon[winner]++;
      this.played++;
      this.scores = [this.roundsWon[0], this.roundsWon[1]];
    }
    this.setPhase('between', now);
  }

  protected decided(): boolean {
    if (this.cfg.opponent === 'ghost') return this.played >= this.totalRounds;
    const need = Math.ceil(this.totalRounds / 2);
    return this.roundsWon[0] >= need || this.roundsWon[1] >= need || this.played >= this.totalRounds;
  }

  protected afterBetween(now: number): void {
    if (this.decided()) { this.finish(now, 'rounds'); return; }
    const next = this.played + 1;
    if (next !== this.round) this.fsCount = [0, 0];
    this.round = next;
    this.prepare(now);
  }

  protected onPause(_now: number): void {
    if (this.phase === 'wait' || this.phase === 'go') { this.voided = true; this.emit({ k: 'void' }); }
  }
  protected onResume(now: number, _pausedMs: number): void {
    if (this.voided) { this.emit({ k: 'replay', reason: 'void' }); this.prepare(now); }
  }

  result(): ModeResult {
    const [a, b] = this.roundsWon;
    return { winner: ModeBase.decide(a, b), scores: [this.scores[0], this.scores[1]], roundsWon: [a, b], roundCount: this.played, reason: 'rounds' };
  }
}
