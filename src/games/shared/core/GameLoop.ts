import { FIXED_STEP } from '../physics/PhysicsConstants';
import { monotonicNow } from '../utils/timeUtils';

export type FrameInfo = {
  /** Wall-clock frame time in ms (after clamping). */
  frameMs: number;
  /** Fixed steps simulated this frame. */
  steps: number;
  /** True when the step cap was hit and leftover time was discarded. */
  dropped: boolean;
};

export type LoopScheduler = {
  request: (cb: (timeMs: number) => void) => number;
  cancel: (handle: number) => void;
};

export type FixedStepLoopOptions = {
  /** Advance the simulation by exactly `fixedStep` seconds. */
  step: (dt: number) => void;
  /** Draw. `alpha` is the fraction (0..1) between the previous and current simulation state. */
  render: (alpha: number, info: FrameInfo) => void;
  fixedStep?: number;
  /** Longest frame (seconds) we will simulate; longer gaps (backgrounding, breakpoints) are clamped. */
  maxFrameTime?: number;
  maxStepsPerFrame?: number;
  scheduler?: LoopScheduler;
  now?: () => number;
  /** Receives per-frame timing for the performance monitor. */
  onFrame?: (info: FrameInfo) => void;
};

const defaultScheduler: LoopScheduler = {
  request: cb => requestAnimationFrame(cb),
  cancel: h => cancelAnimationFrame(h),
};

/**
 * The single game loop. Simulation advances in fixed steps from an accumulator, so movement does not depend on the
 * display refresh rate; rendering happens once per display frame with an interpolation factor.
 */
export class FixedStepLoop {
  private readonly opts: Required<Omit<FixedStepLoopOptions, 'onFrame'>> & Pick<FixedStepLoopOptions, 'onFrame'>;
  private handle: number | null = null;
  private lastMs: number | null = null;
  private accumulator = 0;
  private running = false;
  private paused = false;
  private readonly info: FrameInfo = { frameMs: 0, steps: 0, dropped: false };
  /** Total fixed steps simulated since start. */
  totalSteps = 0;

  constructor(options: FixedStepLoopOptions) {
    // Explicit `??` rather than a spread: callers may pass `undefined` for an option and must still get the default.
    this.opts = {
      step: options.step,
      render: options.render,
      onFrame: options.onFrame,
      fixedStep: options.fixedStep ?? FIXED_STEP,
      maxFrameTime: options.maxFrameTime ?? 0.25,
      maxStepsPerFrame: options.maxStepsPerFrame ?? 5,
      scheduler: options.scheduler ?? defaultScheduler,
      now: options.now ?? monotonicNow,
    };
  }

  get isRunning(): boolean { return this.running; }
  get isPaused(): boolean { return this.paused; }
  get fixedStep(): number { return this.opts.fixedStep; }

  /** Start from a clean timing state. Calling start while running is a no-op (never two loops). */
  start(): void {
    if (this.running) return;
    this.running = true;
    this.paused = false;
    this.accumulator = 0;
    this.lastMs = null;
    this.schedule();
  }

  stop(): void {
    this.running = false;
    this.paused = false;
    this.cancel();
    this.accumulator = 0;
    this.lastMs = null;
  }

  pause(): void {
    if (!this.running || this.paused) return;
    this.paused = true;
    this.cancel();
  }

  /** Resume without simulating the time spent paused. */
  resume(): void {
    if (!this.running || !this.paused) return;
    this.paused = false;
    this.lastMs = null;
    this.accumulator = 0;
    this.schedule();
  }

  /** Reset timing and the accumulator but keep running state, e.g. after restarting a match. */
  resetTiming(): void {
    this.lastMs = null;
    this.accumulator = 0;
  }

  /** Process one frame at `timeMs`. Exposed so tests (and the scheduler callback) share one code path. */
  tick(timeMs: number): void {
    if (!this.running || this.paused) return;
    const o = this.opts;
    let delta = this.lastMs === null ? 0 : (timeMs - this.lastMs) / 1000;
    this.lastMs = timeMs;
    if (!(delta >= 0)) delta = 0;
    if (delta > o.maxFrameTime) delta = o.maxFrameTime;
    this.accumulator += delta;

    let steps = 0;
    while (this.accumulator >= o.fixedStep && steps < o.maxStepsPerFrame) {
      o.step(o.fixedStep);
      this.accumulator -= o.fixedStep;
      steps++;
      if (!this.running || this.paused) return; // a step may stop/pause the loop
    }
    const dropped = this.accumulator >= o.fixedStep;
    if (dropped) this.accumulator = 0; // never spiral: discard what we cannot catch up on
    this.totalSteps += steps;

    this.info.frameMs = delta * 1000;
    this.info.steps = steps;
    this.info.dropped = dropped;
    o.render(this.accumulator / o.fixedStep, this.info);
    o.onFrame?.(this.info);
    if (this.running && !this.paused) this.schedule();
  }

  private schedule(): void {
    this.cancel();
    this.handle = this.opts.scheduler.request(t => {
      this.handle = null;
      this.tick(t);
    });
  }

  private cancel(): void {
    if (this.handle !== null) {
      this.opts.scheduler.cancel(this.handle);
      this.handle = null;
    }
  }
}
