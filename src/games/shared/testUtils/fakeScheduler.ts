import type { LoopScheduler } from '../core/GameLoop';

/** Manual frame scheduler: tests decide exactly when each display frame happens. */
export function fakeScheduler() {
  let cb: ((t: number) => void) | null = null;
  let handle = 0;
  let requests = 0;
  const scheduler: LoopScheduler = {
    request: c => { cb = c; requests++; return ++handle; },
    cancel: id => { if (id === handle) cb = null; },
  };
  return {
    scheduler,
    get pending() { return cb !== null; },
    get requests() { return requests; },
    fire(t: number) { const c = cb; cb = null; c?.(t); },
  };
}

/** Advance `seconds` of wall-clock time at `hz` display frames per second. Returns the final timestamp. */
export function runFrames(fake: ReturnType<typeof fakeScheduler>, start: number, seconds: number, hz = 60): number {
  const dt = 1000 / hz;
  let t = start;
  const end = start + seconds * 1000;
  while (t < end - 1e-6) { t += dt; fake.fire(t); }
  return t;
}
