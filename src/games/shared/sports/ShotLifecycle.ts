/**
 * Every shot goes through these phases in order. `advance` refuses to skip or repeat a phase, which is what stops a shot
 * from being resolved twice or a second ball from being launched while one is in the air.
 */
export type ShotPhase = 'prepare' | 'aim' | 'flight' | 'resolve' | 'between';

const NEXT: Record<ShotPhase, readonly ShotPhase[]> = {
  prepare: ['aim', 'flight'],
  aim: ['flight', 'prepare'],
  flight: ['resolve'],
  resolve: ['between'],
  between: ['prepare'],
};

export class ShotLifecycle {
  phase: ShotPhase = 'prepare';
  /** Seconds spent in the current phase. */
  elapsed = 0;
  /** Number of shots resolved so far; also used to build unique scoring event ids. */
  shotId = 0;

  tick(dt: number): void { this.elapsed += dt; }

  can(next: ShotPhase): boolean { return NEXT[this.phase].includes(next); }

  advance(next: ShotPhase): boolean {
    if (!this.can(next)) return false;
    this.phase = next;
    this.elapsed = 0;
    if (next === 'resolve') this.shotId++;
    return true;
  }

  reset(): void { this.phase = 'prepare'; this.elapsed = 0; this.shotId = 0; }
}
