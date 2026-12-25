import { PHYS, PoolSim } from './PoolPhysics';
import type { Aid, BallBody, ShotInput } from './PoolTypes';

export interface Pt { x: number; y: number }
export interface Prediction {
  /** Cue ball centre path up to first contact (or the first cushion). */
  cuePath: Pt[];
  /** Cue ball centre where it touches the first ball (the ghost ball). */
  contact: Pt | null;
  hitBall: number | null;
  /** Object ball path just after contact. */
  objectPath: Pt[];
  /** Cue ball path just after contact. */
  cueAfter: Pt[];
  /** Where the cue ball first meets a cushion when it hits no ball. */
  cushion: Pt | null;
}

/**
 * The aim guide comes from the real physics: the same simulator, same spin and same cloth, run only until a short time
 * after first contact. It is never a pure-geometry approximation, so cut-induced throw, spin and draw are included.
 */
export function predictShot(balls: readonly BallBody[], shot: ShotInput, aid: Aid): Prediction {
  const out: Prediction = { cuePath: [], contact: null, hitBall: null, objectPath: [], cueAfter: [], cushion: null };
  if (aid === 'off') return out;
  const sim = new PoolSim(balls);
  sim.emit = true;
  sim.strike(shot);
  sim.clearEvents();
  const cue = sim.cue;
  out.cuePath.push({ x: cue.x, y: cue.y });
  let hit = -1;
  let contactTime = 0;
  const maxSteps = 240 * 3;
  for (let i = 0; i < maxSteps && sim.isMoving(); i++) {
    sim.advance(PHYS.dt);
    if (i % 2 === 0) out.cuePath.push({ x: cue.x, y: cue.y });
    if (sim.record.firstContact !== null) { hit = sim.record.firstContact; contactTime = i; break; }
    const cush = sim.events.find(e => e.type === 'cushion' && e.id === 0);
    if (cush) { out.cushion = { x: cue.x, y: cue.y }; break; }
    if (sim.cue.status !== 'live') break;
  }
  if (hit < 0) return out;
  out.contact = { x: cue.x, y: cue.y }; out.hitBall = hit;
  out.cuePath.push(out.contact);
  if (aid === 'short') return out;
  const obj = sim.balls[hit];
  out.objectPath.push({ x: obj.x, y: obj.y });
  out.cueAfter.push({ x: cue.x, y: cue.y });
  const horizon = aid === 'full' ? 0.9 : 0.35;
  const steps = Math.floor(horizon * 240);
  let objStopped = false;
  for (let i = 0; i < steps; i++) {
    sim.advance(PHYS.dt);
    if (i % 3 === 0) {
      if (obj.status === 'live' && !objStopped) out.objectPath.push({ x: obj.x, y: obj.y });
      if (aid === 'full' || i < steps / 2) if (cue.status === 'live') out.cueAfter.push({ x: cue.x, y: cue.y });
    }
    if (Math.hypot(obj.vx, obj.vy) < 20) objStopped = true;
    if (aid === 'standard' && Math.hypot(cue.vx, cue.vy) < 20 && objStopped) break;
  }
  void contactTime;
  return out;
}
