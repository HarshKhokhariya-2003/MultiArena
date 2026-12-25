/**
 * Counts a round's own simulation time so a game can decide a timed round (by energy, position or health) in the same
 * step the session's timer reaches zero, before the session would otherwise treat the round as level.
 */
export class RoundClock {
  elapsed = 0;
  constructor(public limit: number | null) {}

  tick(dt: number): void { this.elapsed += dt; }
  reset(): void { this.elapsed = 0; }
  /** True once the configured limit has been reached (tolerant of float rounding). Never true when untimed. */
  get expired(): boolean { return this.limit !== null && this.limit > 0 && this.elapsed >= this.limit - 1e-6; }
}
