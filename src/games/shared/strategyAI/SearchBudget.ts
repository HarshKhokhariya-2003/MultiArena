import { monotonicNow } from '../utils/timeUtils';

/** Limits for one search. `maxMs` is *compute* time (time actually spent searching), not wall-clock time between frames. */
export type SearchBudgetConfig = { maxMs: number; maxNodes: number; maxDepth: number; /** Nodes between hand-backs to the caller (power of two). Heavier games use a smaller number. */ yieldEvery?: number };

const defaultNow = monotonicNow;

export class SearchBudget {
  nodes = 0;
  spentMs = 0;
  cancelled = false;
  private sliceStart = 0;
  private inSlice = false;

  readonly yieldMask: number;
  constructor(readonly cfg: SearchBudgetConfig, readonly now: () => number = defaultNow) {
    this.yieldMask = (cfg.yieldEvery ?? 512) - 1;
  }

  beginSlice(): void { this.sliceStart = this.now(); this.inSlice = true; }
  endSlice(): void {
    if (!this.inSlice) return;
    this.spentMs += this.now() - this.sliceStart;
    this.inSlice = false;
  }
  get elapsedMs(): number { return this.spentMs + (this.inSlice ? this.now() - this.sliceStart : 0); }
  cancel(): void { this.cancelled = true; }
  /** True when the search must stop: cancelled, out of nodes or out of compute time. */
  exceeded(): boolean { return this.cancelled || this.nodes >= this.cfg.maxNodes || this.elapsedMs >= this.cfg.maxMs; }
}
