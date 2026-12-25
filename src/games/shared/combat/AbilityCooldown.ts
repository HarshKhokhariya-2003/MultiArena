/** A timer for an ability that can be used again once `duration` seconds have passed. */
export class AbilityCooldown {
  remaining = 0;
  constructor(public duration: number) {}

  get ready(): boolean { return this.remaining <= 0; }
  /** 0 when just used, 1 when ready again. */
  get progress(): number { return this.duration <= 0 ? 1 : 1 - Math.min(1, this.remaining / this.duration); }

  /** Begin the cooldown. Returns false (and changes nothing) if it was not ready. */
  trigger(): boolean {
    if (!this.ready) return false;
    this.remaining = this.duration;
    return true;
  }

  update(dt: number): void { if (this.remaining > 0) this.remaining = Math.max(0, this.remaining - dt); }
  reset(): void { this.remaining = 0; }
}
