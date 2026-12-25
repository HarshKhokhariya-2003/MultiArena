/**
 * Per-turn limit measured against the session's simulation clock (which stands still while paused or in the
 * background), so there is no interval counter that can drift or keep running.
 */
export class TurnTimer {
  private startedAt = 0;
  /** Seconds already used when the timer was (re)started, so a saved game can come back mid-turn. */
  private carried = 0;
  constructor(public limit: number) {}

  get enabled(): boolean { return this.limit > 0; }
  start(now: number, used = 0): void { this.startedAt = now; this.carried = used; }
  elapsed(now: number): number { return Math.max(0, now - this.startedAt) + this.carried; }
  remaining(now: number): number { return this.enabled ? Math.max(0, this.limit - this.elapsed(now)) : Infinity; }
  expired(now: number): boolean { return this.enabled && this.elapsed(now) >= this.limit; }
  /** 0..1 of the turn still left (1 = full). */
  fraction(now: number): number { return this.enabled ? this.remaining(now) / this.limit : 1; }
  low(now: number): boolean { return this.enabled && this.remaining(now) <= Math.min(5, this.limit * 0.3); }
}
