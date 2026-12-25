export type PerformanceSnapshot = {
  fps: number;
  frameMs: number;
  worstFrameMs: number;
  slowFrames: number;
  steps: number;
  bodies: number;
  collisionChecks: number;
  particles: number;
  pointers: number;
  frames: number;
};

/** Rolling-window frame statistics backed by a fixed ring buffer, so recording a frame never allocates. */
export class PerformanceMonitor {
  private readonly ring: Float32Array;
  private head = 0;
  private count = 0;
  private slow = 0;
  private lastSteps = 0;
  total = 0;
  bodies = 0;
  collisionChecks = 0;
  particles = 0;
  pointers = 0;

  constructor(private readonly windowSize = 120, private readonly slowThresholdMs = 25) {
    this.ring = new Float32Array(windowSize);
  }

  recordFrame(frameMs: number, steps = 0): void {
    if (!Number.isFinite(frameMs) || frameMs <= 0) return;
    if (this.count === this.windowSize && this.ring[this.head] > this.slowThresholdMs) this.slow--;
    this.ring[this.head] = frameMs;
    if (frameMs > this.slowThresholdMs) this.slow++;
    this.head = (this.head + 1) % this.windowSize;
    if (this.count < this.windowSize) this.count++;
    this.lastSteps = steps;
    this.total++;
  }

  reset(): void {
    this.head = 0; this.count = 0; this.slow = 0; this.total = 0; this.lastSteps = 0;
  }

  snapshot(): PerformanceSnapshot {
    let sum = 0;
    let worst = 0;
    for (let i = 0; i < this.count; i++) { sum += this.ring[i]; if (this.ring[i] > worst) worst = this.ring[i]; }
    const avg = this.count ? sum / this.count : 0;
    return {
      fps: avg > 0 ? 1000 / avg : 0,
      frameMs: avg,
      worstFrameMs: worst,
      slowFrames: this.slow,
      steps: this.lastSteps,
      bodies: this.bodies,
      collisionChecks: this.collisionChecks,
      particles: this.particles,
      pointers: this.pointers,
      frames: this.total,
    };
  }
}
