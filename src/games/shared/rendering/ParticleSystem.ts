/** Fixed-capacity particle pool in typed arrays. Spawning and updating never allocate. */
export class ParticleSystem {
  readonly capacity: number;
  /** Per-particle: x, y, vx, vy, life, maxLife, size, color index. */
  private readonly d: Float32Array;
  private count = 0;
  private limit: number;
  readonly palette: string[] = [];
  private static readonly STRIDE = 8;

  constructor(capacity = 256, private readonly gravity = 0) {
    this.capacity = capacity;
    this.limit = capacity;
    this.d = new Float32Array(capacity * ParticleSystem.STRIDE);
  }

  get active(): number { return this.count; }

  /** Quality caps the live count; excess particles are dropped immediately, never reallocated. */
  setLimit(n: number): void {
    this.limit = Math.max(0, Math.min(this.capacity, n));
    if (this.count > this.limit) this.count = this.limit;
  }

  colorIndex(color: string): number {
    let i = this.palette.indexOf(color);
    if (i < 0) { i = this.palette.length; this.palette.push(color); }
    return i;
  }

  emit(x: number, y: number, vx: number, vy: number, life: number, size: number, colorIndex: number): boolean {
    if (this.count >= this.limit) return false;
    const o = this.count * ParticleSystem.STRIDE;
    const d = this.d;
    d[o] = x; d[o + 1] = y; d[o + 2] = vx; d[o + 3] = vy; d[o + 4] = life; d[o + 5] = life; d[o + 6] = size; d[o + 7] = colorIndex;
    this.count++;
    return true;
  }

  /** Radial burst. `amount` is scaled by the caller's quality factor. */
  burst(x: number, y: number, amount: number, speed: number, life: number, size: number, colorIndex: number, random: () => number = Math.random): void {
    for (let i = 0; i < amount; i++) {
      const a = random() * Math.PI * 2;
      const s = speed * (0.4 + random() * 0.6);
      if (!this.emit(x, y, Math.cos(a) * s, Math.sin(a) * s, life * (0.6 + random() * 0.4), size, colorIndex)) return;
    }
  }

  update(dt: number): void {
    const d = this.d;
    let i = 0;
    while (i < this.count) {
      const o = i * ParticleSystem.STRIDE;
      d[o + 4] -= dt;
      if (d[o + 4] <= 0) {
        // Swap-remove: copy the last live particle into this slot.
        const last = (this.count - 1) * ParticleSystem.STRIDE;
        for (let k = 0; k < ParticleSystem.STRIDE; k++) d[o + k] = d[last + k];
        this.count--;
        continue;
      }
      d[o + 3] += this.gravity * dt;
      d[o] += d[o + 2] * dt;
      d[o + 1] += d[o + 3] * dt;
      i++;
    }
  }

  /** Visit live particles: x, y, size (shrinks with age), alpha, colour index. */
  forEach(fn: (x: number, y: number, size: number, alpha: number, colorIndex: number, vx: number, vy: number) => void): void {
    const d = this.d;
    for (let i = 0; i < this.count; i++) {
      const o = i * ParticleSystem.STRIDE;
      const t = d[o + 4] / d[o + 5];
      fn(d[o], d[o + 1], d[o + 6] * (0.4 + 0.6 * t), t, d[o + 7], d[o + 2], d[o + 3]);
    }
  }

  clear(): void { this.count = 0; }
}
