import type { GameInput, PlayerId } from '../core/GameTypes';
import { analyzeSwipe, newSwipeResult, SwipeRecorder, type SwipeResult } from './SwipeAnalyzer';
import { validateSwipe, type SwipeLimits, type SwipeVerdict } from './GestureValidator';

export type FinishedSwipe = { result: SwipeResult; verdict: SwipeVerdict };

/**
 * Turns drag events (already in logical game coordinates) into finished swipes for ONE player. A gesture only counts when it
 * starts inside the allowed start region; a second `start` while one is active replaces it (the first was interrupted);
 * `cancel()` (pause, restart, role change) discards the gesture without producing a shot.
 */
export class ShotGesture {
  readonly recorder = new SwipeRecorder();
  private readonly scratch = newSwipeResult();
  private owned = false;
  /** Bumped every time the in-progress swipe changes, so previews can recompute only when needed. */
  version = 0;

  constructor(readonly player: PlayerId, private readonly limits: SwipeLimits) {}

  get active(): boolean { return this.owned && this.recorder.active; }

  cancel(): void { this.recorder.clear(); this.owned = false; this.version++; }

  /** Returns the finished swipe on 'end', otherwise null. `inStart` decides whether the touch began on the ball. */
  handle(input: Extract<GameInput, { type: 'drag' }>, t: number, inStart: (x: number, y: number) => boolean): FinishedSwipe | null {
    if (input.player !== this.player) return null;
    if (input.phase === 'start') {
      this.recorder.clear();
      this.owned = inStart(input.x, input.y);
      if (this.owned) this.recorder.begin(input.x, input.y, t);
      this.version++;
      return null;
    }
    if (!this.owned) return null;
    if (input.phase === 'move') { this.recorder.add(input.x, input.y, t); this.version++; return null; }
    // end
    this.recorder.add(input.x, input.y, t);
    const result = analyzeSwipe(this.recorder, newSwipeResult());
    const verdict = validateSwipe(result, this.limits);
    this.recorder.clear(); this.owned = false; this.version++;
    return { result, verdict };
  }

  /** Measure the swipe so far (for previews and the power meter). Reuses one object. */
  peek(): SwipeResult { return analyzeSwipe(this.recorder, this.scratch); }
}
