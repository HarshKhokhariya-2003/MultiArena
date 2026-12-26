import { COUNTDOWN_MS, TIMING } from '../QuickTapConfig';
import { newPlayerStats, type ModeCore, type ModePhase, type ModeResult, type Owner, type PlayMode, type PlayerStats, type QtEvent } from '../QuickTapTypes';

/** Common bookkeeping: countdown, phases, scores, events. Subclasses implement the round logic. */
export abstract class ModeBase implements ModeCore {
  abstract readonly kind: PlayMode;
  phase: ModePhase = 'idle';
  phaseAt = 0;
  round = 0;
  scores: [number, number] = [0, 0];
  roundsWon: [number, number] = [0, 0];
  readonly stats: [PlayerStats, PlayerStats] = [newPlayerStats(), newPlayerStats()];
  events: QtEvent[] = [];
  protected pausedAtNow: number | null = null;
  protected lastTick = 0;
  protected finishedReason: ModeResult['reason'] = 'rounds';

  constructor(readonly players: 1 | 2, readonly totalRounds: number) {}

  protected emit(e: QtEvent): void { this.events.push(e); }
  drain(): QtEvent[] { const e = this.events; this.events = []; return e; }
  isOver(): boolean { return this.phase === 'over'; }

  protected setPhase(p: ModePhase, now: number): void { this.phase = p; this.phaseAt = now; }

  start(now: number): void {
    this.setPhase('countdown', now);
    this.lastTick = -1;
    this.emit({ k: 'tick', n: TIMING.countdownSteps });
    this.lastTick = 0;
  }

  /** Subclass hook: the countdown has finished. */
  protected abstract begin(now: number): void;
  protected abstract tickActive(now: number): void;
  abstract tap(owner: Owner, x: number, y: number, t: number, now: number): void;
  protected abstract onPause(now: number): void;
  protected abstract onResume(now: number, pausedMs: number): void;
  abstract result(): ModeResult;

  tick(now: number): void {
    if (this.pausedAtNow !== null) return;
    if (this.phase === 'countdown') {
      const el = now - this.phaseAt;
      const step = Math.min(TIMING.countdownSteps - 1, Math.floor(el / TIMING.countdownStepMs));
      if (step > this.lastTick && el < COUNTDOWN_MS) { this.lastTick = step; this.emit({ k: 'tick', n: TIMING.countdownSteps - step }); }
      if (el >= COUNTDOWN_MS) this.begin(now);
      return;
    }
    if (this.phase === 'idle' || this.phase === 'over') return;
    this.tickActive(now);
  }

  pause(now: number): void {
    if (this.pausedAtNow !== null || this.phase === 'over' || this.phase === 'idle') return;
    this.pausedAtNow = now;
    this.onPause(now);
  }
  resume(now: number, pausedMs: number): void {
    if (this.pausedAtNow === null) return;
    this.pausedAtNow = null;
    if (this.phase === 'countdown' || this.phase === 'between') this.phaseAt += pausedMs;
    this.onResume(now, pausedMs);
  }

  protected finish(now: number, reason: ModeResult['reason']): void {
    this.finishedReason = reason;
    this.setPhase('over', now);
    this.emit({ k: 'matchEnd' });
  }

  /** Winner from two totals. */
  protected static decide(a: number, b: number): 'p1' | 'p2' | 'draw' { return a > b ? 'p1' : b > a ? 'p2' : 'draw'; }
}
