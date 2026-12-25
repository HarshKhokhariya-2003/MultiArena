import type { Difficulty } from '../registry/gameTypes';
import { RealtimeAIController } from '../shared/ai/AIController';
import type { AIProfile } from '../shared/ai/AIDifficulty';
import type { SeededRandom } from '../shared/ai/SeededRandom';
import type { GameInput, PlayerId } from '../shared/core/GameTypes';
import { PHYS, RACING_AI_STYLE, type RacingAIStyle } from './RacingCarsConfig';
import { steerLimit } from './RacingCarsPhysics';
import type { RacingState } from './RacingCarsTypes';
import { SURFACE_ORDER, SURFACES } from './track/TrackDefinition';
import { planSpeeds } from './track/RacingLine';

export type RacingAIState = 'Racing' | 'Cornering' | 'Overtaking' | 'Avoiding' | 'OffRoad' | 'Recovering';
type Cmd = { steer: number; throttle: number; brake: boolean; nitro: boolean };

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/**
 * Follows the racing line with pure pursuit and a speed plan made from curvature (corner speed from the car's own grip,
 * then a backward pass for braking distance). It outputs the same steering, throttle, brake and nitro inputs a person has, and
 * the car obeys the same physics, steering limits, walls and nitro supply. There is no rubber-banding: difficulty changes only
 * the pace it is willing to carry, how early it brakes, its steering reaction time and its use of nitro and overtaking.
 */
export class RacingCarsAI extends RealtimeAIController<RacingState, Cmd> {
  private readonly style: RacingAIStyle;
  private plan: Float32Array | null = null;
  private nitroOn = false;
  private stuckT = 0;
  private reverseT = 0;
  lastState: RacingAIState = 'Racing';

  constructor(player: PlayerId, difficulty: Difficulty, rng: SeededRandom) {
    const style = RACING_AI_STYLE[difficulty];
    const profile: AIProfile = { reactionDelay: style.reaction, decisionInterval: style.interval, accuracy: 1, prediction: 0.5, speed: style.pace, thinkTimeMs: 0 };
    super(player, profile, rng);
    this.style = style;
  }

  private ensurePlan(s: Readonly<RacingState>): Float32Array {
    if (this.plan) return this.plan;
    const me = s.cars[this.player];
    const tr = s.track;
    const pace = this.style.pace;
    const limit = me.spec.grip * PHYS.g * 0.8 * pace * pace;
    const brake = (me.spec.brake * 0.72) / this.style.brakeMargin;
    this.plan = planSpeeds(tr, limit, brake, me.spec.vmax * pace, i => SURFACES[SURFACE_ORDER[tr.surf[i]]].grip);
    return this.plan;
  }

  protected decide(s: Readonly<RacingState>): Cmd {
    const me = s.cars[this.player];
    const foe = s.cars[this.player === 'p1' ? 'p2' : 'p1'];
    const tr = s.track;
    const plan = this.ensurePlan(s);
    const v = Math.max(0, me.forward);
    const st = this.style;
    if (me.laps.finished || s.resolution) return { steer: 0, throttle: 0, brake: false, nitro: false };
    const dt = this.profile.decisionInterval;

    // Stuck: back up and turn, before the engine's own recovery kicks in.
    if (me.speed < 6 && me.wantsMove) this.stuckT += dt; else this.stuckT = Math.max(0, this.stuckT - dt * 2);
    if (this.reverseT > 0) {
      this.reverseT -= dt;
      this.lastState = 'Recovering';
      const toward = wrap(tr.headingAt(me.near.index) - me.heading);
      return { steer: -Math.sign(toward || 1), throttle: 0, brake: true, nitro: false };
    }
    if (this.stuckT > st.recoverAfter) { this.stuckT = 0; this.reverseT = 1.1; }

    const idx = me.near.index;
    const ld = clamp((26 + v * 0.3) * st.lookahead, 30, 130);
    const k = Math.max(3, Math.round(ld / tr.ds));
    let extra = 0;
    let state: RacingAIState = 'Racing';

    // Overtake or avoid the other car (it is visible to a human too).
    if (foe.active && st.overtakes) {
      const ahead = (((foe.near.s - me.near.s) % tr.length) + tr.length) % tr.length;
      if (ahead < 120 && ahead > 5 && me.speed > foe.speed * 0.92) {
        const side = Math.sign(me.near.lateral - foe.near.lateral) || 1;
        extra = clamp(foe.near.lateral + side * (me.spec.width + 16) - tr.lineOff[idx], -tr.hw[idx] * 0.7, tr.hw[idx] * 0.7);
        state = 'Overtaking';
      }
    }
    if (foe.active) {
      const dx = foe.x - me.x; const dy = foe.y - me.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 46) {
        const side = Math.sign(me.near.lateral - foe.near.lateral) || 1;
        extra += side * 14;
        state = 'Avoiding';
      }
    }
    const lim = tr.hw[idx] * 0.72;
    const lat = clamp(tr.lineOff[(idx + k) % tr.n] + extra, -lim, lim);
    let tx = 0; let ty = 0;
    const j = (idx + k) % tr.n;
    tx = tr.xs[j] - tr.ty[j] * lat;
    ty = tr.ys[j] + tr.tx[j] * lat;
    const off = Math.abs(me.near.lateral) > tr.hw[idx];
    if (off) {
      // Back toward the middle of the road, and ease off the throttle.
      tx = tr.xs[j]; ty = tr.ys[j];
      state = 'OffRoad';
    }
    const alpha = wrap(Math.atan2(ty - me.y, tx - me.x) - me.heading);
    const dist = Math.max(10, Math.hypot(tx - me.x, ty - me.y));
    const L = me.spec.a + me.spec.b;
    const delta = Math.atan2(2 * L * Math.sin(alpha), dist);
    let steer = clamp(delta / Math.max(0.04, steerLimit(me.spec, v)), -1, 1);
    steer = clamp(steer + this.rng.noise(st.wobble), -1, 1);

    // Speed: the lowest planned speed in the next stretch of road.
    const m = Math.max(2, Math.ceil((v * 0.3) / tr.ds));
    let target = plan[idx];
    for (let q = 1; q <= m; q++) target = Math.min(target, plan[(idx + q) % tr.n]);
    if (off) target = Math.min(target, 95);
    const over = v - target;
    let throttle = clamp((target - v) / 16 + 0.3, 0.25, 1);
    let brake = false;
    if (over > 3) throttle = 0;
    if (over > 9 && (Math.abs(steer) < 0.22 || over > 28)) brake = true;
    if (over > 3 && state === 'Racing') state = 'Cornering';
    if (v < 24) throttle = Math.max(throttle, 0.8);

    // Nitro on long straights only.
    let straight = true;
    const look = Math.round(240 / tr.ds);
    for (let q = 0; q < look; q += 3) if (Math.abs(tr.curv[(idx + q) % tr.n]) > 1 / 650) { straight = false; break; }
    if (this.nitroOn) this.nitroOn = straight && me.nitro.value > 5 && !brake;
    else this.nitroOn = straight && me.nitro.value > 45 && !brake && v > 60 && this.rng.chance(st.nitroSkill * 0.3);

    this.lastState = state;
    return { steer, throttle, brake, nitro: this.nitroOn };
  }

  protected toInputs(cmd: Cmd, out: GameInput[]): void {
    out.push({ type: 'axis', player: this.player, x: cmd.steer, y: cmd.throttle });
    out.push({ type: 'button', player: this.player, id: 'brake', pressed: cmd.brake });
    out.push({ type: 'button', player: this.player, id: 'nitro', pressed: cmd.nitro });
  }

  override suspend(): void { super.suspend(); this.stuckT = 0; this.reverseT = 0; }
}
