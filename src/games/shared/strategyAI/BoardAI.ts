import type { AIController } from '../ai/AIController';
import type { GameInput, GameConfiguration } from '../core/GameTypes';
import type { SeededRandom } from '../ai/SeededRandom';
import type { BoardGameDef, BoardGameState } from '../turnBased/BoardGameTypes';
import type { AIMove } from './AIPlan';
import { SearchTask } from './SearchTask';

/** Milliseconds of search per simulation step. Small enough that a 60 fps frame still has time to draw. */
export const AI_SLICE_MS = 5;

/** Id of the button input the AI sends: `ai:<revision>:<move>`. The engine rejects it if the position moved on. */
export const aiInputId = (revision: number, move: number): string => `ai:${revision}:${move}`;

/**
 * Plays for p2 through the normal input channel. The search runs a few milliseconds per step so the screen never
 * freezes, and its result is thrown away if the position changed (undo, restart, timeout) while it was thinking.
 */
export class BoardAI implements AIController<BoardGameState> {
  private task: SearchTask<AIMove> | null = null;
  private taskRevision = -1;
  private delivered = -1;
  private waited = 0;
  private suspended = false;
  private disposed = false;
  lastSearch: AIMove | null = null;
  /** For tests and diagnostics: how many searches were cancelled before they finished. */
  cancelledSearches = 0;

  constructor(private readonly def: BoardGameDef, private readonly config: GameConfiguration, private readonly rng: SeededRandom) {}

  get thinking(): boolean { return this.task !== null; }

  update(state: Readonly<BoardGameState>, dt: number): readonly GameInput[] {
    if (this.suspended || this.disposed) return [];
    const mine = state.settings.mode === 'ai' && state.turn === 2 && state.result === null && state.restorePrompt === null && !state.matchOver;
    if (!mine) { this.drop(); return []; }
    if (this.task && this.taskRevision !== state.revision) this.drop();
    if (this.delivered === state.revision) return [];
    if (!this.task) {
      const profile = this.def.profile(state.settings, state.settings.difficulty);
      const plan = this.def.plan({ rules: state.rules, board: new Int8Array(state.board), toMove: 2, profile, rng: this.rng, tt: state.tt, settings: state.settings });
      this.task = new SearchTask(plan.gen, plan.budget);
      this.taskRevision = state.revision;
      this.waited = 0;
      this.minThink = profile.minThinkSec;
    }
    this.waited += dt;
    const task = this.task;
    if (!task.done) task.step(AI_SLICE_MS);
    if (task.done && task.result && this.waited >= this.minThink) {
      const r = task.result;
      this.task = null;
      this.lastSearch = r;
      if (this.taskRevision !== state.revision || r.move < 0) return [];
      this.delivered = state.revision;
      return [{ type: 'button', player: 'p2', id: aiInputId(this.taskRevision, r.move), pressed: true }];
    }
    return [];
  }

  private minThink = 0;

  private drop(): void {
    if (this.task) { this.task.cancel(); this.cancelledSearches++; }
    this.task = null;
  }

  suspend(): void { this.suspended = true; this.drop(); this.delivered = -1; }
  resume(): void { if (!this.disposed) { this.suspended = false; this.delivered = -1; } }
  dispose(): void { this.disposed = true; this.drop(); }
}
