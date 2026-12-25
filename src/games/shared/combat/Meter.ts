/**
 * A bounded resource (health, stamina, spin energy). Every mutation is clamped to 0..max and invalid numbers are
 * ignored, so a bad input can never push a meter outside its range.
 */
export class Meter {
  max: number;
  value: number;
  /** Total amount ever removed (never refilled), for statistics such as "stamina consumed". */
  spent = 0;

  constructor(max: number, value: number = max) {
    this.max = Number.isFinite(max) && max > 0 ? max : 1;
    this.value = Math.min(this.max, Math.max(0, Number.isFinite(value) ? value : this.max));
  }

  get fraction(): number { return this.value / this.max; }
  get empty(): boolean { return this.value <= 0; }
  get full(): boolean { return this.value >= this.max; }
  can(cost: number): boolean { return cost >= 0 && this.value >= cost; }

  /** Remove up to `amount`. Returns what was actually removed. */
  drain(amount: number): number {
    if (!(amount > 0) || !Number.isFinite(amount)) return 0;
    const taken = Math.min(this.value, amount);
    this.value -= taken;
    this.spent += taken;
    return taken;
  }

  /** Remove exactly `cost` or nothing. Returns whether it was paid. */
  pay(cost: number): boolean {
    if (!this.can(cost)) return false;
    this.drain(cost);
    return true;
  }

  restore(amount: number): void {
    if (!(amount > 0) || !Number.isFinite(amount)) return;
    this.value = Math.min(this.max, this.value + amount);
  }

  fill(): void { this.value = this.max; }
  reset(max: number = this.max): void { this.max = max; this.value = max; }
}
