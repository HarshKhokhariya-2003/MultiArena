import type { AIController } from '../../shared/ai/AIController';
import type { SeededRandom } from '../../shared/ai/SeededRandom';
import type { GameConfiguration, GameInput } from '../../shared/core/GameTypes';
import { shotPower } from '../../shared/gestures/ShotPowerCalculator';
import { InputScript } from '../../shared/sports/ScriptedInput';
import { measureSwipe } from '../../shared/sports/SwipeSynthesis';
import { AI_AIM_SHIFT, BASKETBALL_AI, COURT, POWER_CURVE, SHOT, type AIProfile } from '../BasketballConfig';
import { flightTime, hoopOffset, solveSpeed } from '../BasketballPhysics';
import { ballScreen, pitchFromDuration } from '../BasketballInput';
import type { BasketballState, Lane } from '../BasketballTypes';

const NONE: readonly GameInput[] = [];
const b = { x: 0, y: 0 };
const gauss = (rng: SeededRandom, sd: number): number => (rng.next() + rng.next() + rng.next() - 1.5) * 2 * sd;
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/**
 * The computer shooter. It decides a launch speed, release angle and direction from the hoop's position (anticipating a moving hoop
 * only as far as its skill allows), adds the human-sized errors of its level, and then performs a real swipe whose measured length,
 * speed, angle and duration produce that shot through the same analyser, power curve and physics as a person's finger.
 */
export class BasketballAI implements AIController<BasketballState> {
  private readonly script = new InputScript();
  private suspended = false;
  private readonly planned = new Map<number, string>();
  private readonly profile: AIProfile;
  constructor(private readonly player: 'p1' | 'p2', difficulty: GameConfiguration['difficulty'], private readonly rng: SeededRandom) { this.profile = BASKETBALL_AI[difficulty]; }

  update(s: Readonly<BasketballState>, dt: number): readonly GameInput[] {
    if (this.suspended || s.finished) return NONE;
    for (const lane of s.lanes) {
      const mine = s.settings.lanes === 2 ? lane.owner === this.player : s.shooter === this.player;
      if (!mine || lane.life.phase !== 'prepare') continue;
      if (s.settings.lanes === 2 && s.clock <= 0 && !s.sudden) continue;
      const key = `${lane.shotsTaken}:${s.kick}`;
      if (this.planned.get(lane.index) === key) continue;
      this.planned.set(lane.index, key);
      this.plan(s as BasketballState, lane);
    }
    return this.script.update(dt);
  }

  private plan(s: BasketballState, lane: Lane): void {
    const p = this.profile; const rng = this.rng;
    const n = lane.moveN;
    const delay = p.prepare + rng.next() * 0.4;
    // Pick the swipe duration for a release angle, then use the angle the analyser will really measure for that duration.
    const want = p.pitchMin + rng.next() * (p.pitchMax - p.pitchMin);
    const dur = SHOT.durFlat + clamp((want - SHOT.pitchFlat) / (SHOT.pitchHigh - SHOT.pitchFlat), 0, 1) * (SHOT.durHigh - SHOT.durFlat);
    ballScreen(lane, b);
    const sx = b.x; const sy = b.y;
    const pitch = pitchFromDuration(measureSwipe(sx, sy, sx, sy - 200, dur).duration);
    // Where will the hoop be when the ball arrives? Iterate: launch time = now + delay, arrival = launch + flight time.
    const hoopAt = (t: number): number => (s.settings.mode === 'moving' ? lane.hoopX + (hoopOffset(n, t) - hoopOffset(n, s.time)) * p.lead : lane.hoopX);
    let lead = hoopAt(s.time + delay + 1);
    let speed = NaN;
    for (let it = 0; it < 3; it++) {
      speed = solveSpeed(lane.pos, lead, pitch, AI_AIM_SHIFT);
      if (!Number.isFinite(speed)) return;
      lead = hoopAt(s.time + delay + flightTime(lane.pos, lead, pitch, speed));
    }
    speed = solveSpeed(lane.pos, lead, pitch, AI_AIM_SHIFT);
    if (!Number.isFinite(speed)) return;
    speed *= 1 + gauss(rng, p.speedError) + (rng.chance(p.slipChance) ? (rng.chance(0.5) ? 0.1 : -0.1) : 0);
    const yawWorld = Math.atan2(lead - lane.pos.x, COURT.hoopZ - lane.pos.z) + gauss(rng, p.yawError);
    const viewYaw = clamp(yawWorld - lane.view.phi, -SHOT.maxYaw, SHOT.maxYaw);
    const angle = viewYaw / SHOT.yawGain;
    const power = clamp((speed - SHOT.vMin) / (SHOT.vMax - SHOT.vMin), 0, 1);
    let bestL = 200; let err = Infinity;
    for (let L = 60; L <= 480; L += 1) {
      const ex = sx + Math.sin(angle) * L; const ey = sy - Math.cos(angle) * L;
      const r = measureSwipe(sx, sy, ex, ey, dur);
      const pw = shotPower(r.length, r.releaseSpeed, POWER_CURVE, s.settings.sensitivity);
      if (Math.abs(pw - power) < err) { err = Math.abs(pw - power); bestL = L; }
    }
    const gx = lane.x0;
    this.script.swipe(this.player, delay, sx + gx, sy, sx + gx + Math.sin(angle) * bestL, sy - Math.cos(angle) * bestL, dur);
  }

  suspend(): void { this.suspended = true; this.script.clear(); this.planned.clear(); }
  resume(): void { this.suspended = false; }
  dispose(): void { this.suspended = true; this.script.clear(); }
}

export function createBasketballAI(config: GameConfiguration, rng: SeededRandom): BasketballAI {
  return new BasketballAI('p2', config.difficulty, rng);
}
