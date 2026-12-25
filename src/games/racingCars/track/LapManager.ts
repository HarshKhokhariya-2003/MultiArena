import { CheckpointManager } from './CheckpointManager';
import type { TrackGeometry } from './TrackGeometry';

export type LapEvent = { kind: 'checkpoint'; index: number } | { kind: 'lap'; lap: number; lapTime: number } | { kind: 'finish'; totalTime: number } | { kind: 'wrongWay' };

/**
 * Lap validation for one car. A lap counts only when the car crosses the finish line in the forward direction having
 * passed every checkpoint in order since the last lap. Reversing over the line, or crossing it without the checkpoints,
 * does nothing and never counts twice.
 */
export class LapManager {
  readonly checkpoints: CheckpointManager;
  laps = 0;
  finished = false;
  finishTime = 0;
  bestLap = Infinity;
  lastLap = Infinity;
  lapStart = 0;
  /** Arc position last step; null until the first update. */
  s: number | null = null;
  wrongWay = false;
  /** Arc position unwrapped across laps, used for ordering; starts negative when the car is behind the line. */
  progress = 0;

  constructor(private readonly track: TrackGeometry, readonly totalLaps: number) {
    this.checkpoints = new CheckpointManager(track);
  }

  reset(startS: number): void {
    this.checkpoints.reset();
    this.laps = 0; this.finished = false; this.finishTime = 0; this.bestLap = Infinity; this.lastLap = Infinity; this.lapStart = 0;
    this.s = startS; this.wrongWay = false;
    this.progress = startS > this.track.length / 2 ? startS - this.track.length : startS;
  }

  /** Feed the car's arc position and the race clock (seconds, including penalties). Returns what happened this step. */
  update(sNow: number, clock: number, out: LapEvent[]): void {
    out.length = 0;
    if (this.finished) { this.s = sNow; return; }
    const L = this.track.length;
    const prev = this.s ?? sNow;
    let d = sNow - prev;
    if (d > L / 2) d -= L; else if (d < -L / 2) d += L;
    this.progress += d;
    this.wrongWay = d < -0.01 && this.wrongWay ? true : d < -0.4;
    const crossed = prev > L * 0.75 && sNow < L * 0.25 && d > 0; // forward across the line
    if (this.checkpoints.update(prev, sNow)) out.push({ kind: 'checkpoint', index: this.checkpoints.passed });
    if (crossed && this.checkpoints.readyForFinish) {
      this.laps++;
      const lapTime = clock - this.lapStart;
      this.lastLap = lapTime;
      this.bestLap = Math.min(this.bestLap, lapTime);
      this.lapStart = clock;
      this.checkpoints.reset();
      out.push({ kind: 'lap', lap: this.laps, lapTime });
      if (this.laps >= this.totalLaps) { this.finished = true; this.finishTime = clock; out.push({ kind: 'finish', totalTime: clock }); }
    } else if (d < -0.01 && prev < L * 0.25 && sNow > L * 0.75) {
      out.push({ kind: 'wrongWay' });
    }
    this.s = sNow;
  }

  /** Race order key: more laps, then more checkpoints, then further along the lap. Compare with `>`. */
  orderKey(): number {
    const inLap = this.progress - this.laps * this.track.length; // unwrapped, so crossing the line does not make a car look "behind"
    return this.laps * 1e7 + this.checkpoints.passed * 1e5 + Math.max(-1e4, Math.min(this.track.length, inLap));
  }
}
