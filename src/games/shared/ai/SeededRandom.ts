/** Deterministic PRNG (mulberry32) so AI behaviour and tests are reproducible. */
export class SeededRandom {
  private s: number;
  constructor(seed: number) { this.s = seed >>> 0; }
  /** Float in [0, 1). */
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(min: number, max: number): number { return min + (max - min) * this.next(); }
  int(minInclusive: number, maxExclusive: number): number { return Math.floor(this.range(minInclusive, maxExclusive)); }
  chance(p: number): boolean { return this.next() < p; }
  pick<T>(items: readonly T[]): T { return items[this.int(0, items.length)]; }
  /** Symmetric noise in [-amount, amount]. */
  noise(amount: number): number { return (this.next() * 2 - 1) * amount; }
}
