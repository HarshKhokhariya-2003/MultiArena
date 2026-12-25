import type { SearchBudget } from './SearchBudget';

/**
 * Runs a search generator a little at a time. `step(sliceMs)` does up to `sliceMs` of work and returns whether the
 * search has finished, so the game loop (or a test) decides how much of each frame the AI may use. `cancel()` makes the
 * generator stop at its next check, and the finished task never produces a result for a stale position.
 */
export class SearchTask<R> {
  result: R | null = null;
  done = false;
  cancelled = false;
  constructor(private readonly gen: Generator<void, R>, readonly budget: SearchBudget) {}

  step(sliceMs: number): boolean {
    if (this.done) return true;
    const now = this.budget.now;
    const end = now() + sliceMs;
    this.budget.beginSlice();
    try {
      do {
        const r = this.gen.next();
        if (r.done) { this.result = r.value; this.done = true; break; }
      } while (now() < end);
    } finally { this.budget.endSlice(); }
    return this.done;
  }

  cancel(): void {
    if (this.done) return;
    this.cancelled = true;
    this.budget.cancel();
    this.done = true;
    this.result = null;
  }
}

/** Run a search to completion in one go (tests, and tiny searches). */
export function runToCompletion<R>(gen: Generator<void, R>, budget: SearchBudget): R {
  budget.beginSlice();
  try {
    for (;;) {
      const r = gen.next();
      if (r.done) return r.value;
    }
  } finally { budget.endSlice(); }
}
