/**
 * A tiny pause-aware timer queue. Tasks only count down while `advance` is called with a positive dt, so pausing the
 * screen (simply not advancing) freezes every pending AI move, flip-back and result reveal together. Each task belongs to
 * a session; bumping the session (restart, new game, unmount) makes all older tasks harmless.
 */
export class MemoryScheduler {
  private tasks: Array<{ left: number; fn: () => void; session: number; id: number }> = [];
  private nextId = 1;
  session = 0;

  /** Starts a new session and drops everything pending. */
  reset(): number { this.session++; this.tasks = []; return this.session; }
  after(ms: number, fn: () => void): number {
    const id = this.nextId++;
    this.tasks.push({ left: Math.max(0, ms), fn, session: this.session, id });
    return id;
  }
  cancel(id: number): void { this.tasks = this.tasks.filter(t => t.id !== id); }
  get pending(): number { return this.tasks.length; }

  advance(dtMs: number): void {
    if (!(dtMs > 0)) return;
    for (const t of this.tasks) t.left -= dtMs;
    // Tasks may schedule more tasks; run due ones in order of due time, once each.
    for (let guard = 0; guard < 64; guard++) {
      let idx = -1;
      for (let i = 0; i < this.tasks.length; i++) if (this.tasks[i].left <= 0 && (idx < 0 || this.tasks[i].left < this.tasks[idx].left)) idx = i;
      if (idx < 0) return;
      const [t] = this.tasks.splice(idx, 1);
      if (t.session === this.session) t.fn();
    }
  }
}
