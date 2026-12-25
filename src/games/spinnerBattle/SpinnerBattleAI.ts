import type { Difficulty } from '../registry/gameTypes';
import { RealtimeAIController } from '../shared/ai/AIController';
import { profileFor, type AIProfile } from '../shared/ai/AIDifficulty';
import type { SeededRandom } from '../shared/ai/SeededRandom';
import type { GameInput, PlayerId } from '../shared/core/GameTypes';
import { clamp } from '../shared/physics/Vector2';
import { CENTRE } from './SpinnerBattleGeometry';
import { otherPlayer } from './SpinnerBattleRules';
import type { SpinnerState } from './SpinnerBattleTypes';

type Cmd = { x: number; y: number; boost: boolean };

export type SpinnerAIStyle = {
  /** Fraction of the platform radius at which the AI starts steering back toward the middle. */
  edgeCaution: number;
  /** How far ahead (seconds) it aims when chasing. */
  lead: number;
  /** Chance it boosts when a hit is lined up. */
  boostChance: number;
  /** Sideways wobble in the target (units): easy misjudges its aim. */
  aimNoise: number;
  /** Approaches from the middle side to push the opponent outward. */
  pushOutward: boolean;
  /** Keeps away when it is low on energy and behind. */
  conservesEnergy: boolean;
  /** Sidesteps a boost it can see coming. */
  dodgesBoost: boolean;
};

export const SPINNER_AI_STYLE: Record<Difficulty, SpinnerAIStyle> = {
  easy: { edgeCaution: 0.88, lead: 0, boostChance: 0.12, aimNoise: 40, pushOutward: false, conservesEnergy: false, dodgesBoost: false },
  medium: { edgeCaution: 0.74, lead: 0.25, boostChance: 0.5, aimNoise: 16, pushOutward: false, conservesEnergy: true, dodgesBoost: false },
  hard: { edgeCaution: 0.66, lead: 0.5, boostChance: 0.9, aimNoise: 4, pushOutward: true, conservesEnergy: true, dodgesBoost: true },
};

const norm = (x: number, y: number): { x: number; y: number } => { const m = Math.hypot(x, y); return m < 1e-9 ? { x: 0, y: 0 } : { x: x / m, y: y / m }; };

/**
 * Plays through the same stick and boost button as a person: it only outputs a stick direction and a boost press, and
 * the engine applies exactly the same speed, energy and cooldown limits. It reads only public state, after a reaction delay.
 */
export class SpinnerBattleAI extends RealtimeAIController<SpinnerState, Cmd> {
  private readonly style: SpinnerAIStyle;

  constructor(player: PlayerId, difficulty: Difficulty, rng: SeededRandom, profile: AIProfile = profileFor(difficulty)) {
    super(player, profile, rng);
    this.style = SPINNER_AI_STYLE[difficulty];
  }

  protected decide(s: Readonly<SpinnerState>): Cmd {
    const me = s.units[this.player];
    const foe = s.units[otherPlayer(this.player)];
    if (s.resolution || me.falling || me.stopped) return { x: 0, y: 0, boost: false };
    const mp = me.body.position;
    const fp = foe.body.position;
    const fv = foe.body.velocity;
    const R = s.radius;
    const cx = CENTRE.x;
    const cy = CENTRE.y;
    const toCentre = norm(cx - mp.x, cy - mp.y);
    const myDist = Math.hypot(mp.x - cx, mp.y - cy);
    const foeDist = Math.hypot(fp.x - cx, fp.y - cy);
    const gap = Math.hypot(fp.x - mp.x, fp.y - mp.y);
    const speed = Math.max(60, me.spec.maxSpeed * 0.6);
    const lead = this.style.lead * this.profile.prediction;
    const t = Math.min(0.8, (gap / speed) * lead * 2);

    // Edge safety first: past the caution radius, or sliding outward quickly, steer back in.
    const outward = (me.body.velocity.x * -toCentre.x + me.body.velocity.y * -toCentre.y);
    if (myDist > R * this.style.edgeCaution || (myDist > R * 0.5 && outward > me.spec.maxSpeed * 0.6)) {
      return { x: toCentre.x, y: toCentre.y, boost: false };
    }

    // Low on spin and behind: avoid contact (every hit costs energy), hold the middle.
    if (this.style.conservesEnergy && me.energy.value < 28 && me.energy.value < foe.energy.value) {
      const away = norm(mp.x - fp.x, mp.y - fp.y);
      const hold = myDist > R * 0.35 ? toCentre : { x: 0, y: 0 };
      return { x: clamp(away.x * 0.6 + hold.x, -1, 1), y: clamp(away.y * 0.6 + hold.y, -1, 1), boost: false };
    }

    // Counter: sidestep a visible boost aimed at us.
    if (this.style.dodgesBoost && foe.boostActive > 0 && gap < 150) {
      const side = norm(-(fp.y - mp.y), fp.x - mp.x);
      return { x: side.x, y: side.y, boost: false };
    }

    let tx = fp.x + fv.x * t + this.rng.noise(1) * this.style.aimNoise * (1 - this.profile.accuracy + 0.3);
    let ty = fp.y + fv.y * t + this.rng.noise(1) * this.style.aimNoise * (1 - this.profile.accuracy + 0.3);
    if (this.style.pushOutward && foeDist > R * 0.4) {
      // Get on the middle side of the opponent so the hit drives them toward the edge.
      const out = norm(fp.x - cx, fp.y - cy);
      const standoff = me.spec.radius + foe.spec.radius + 8;
      tx = fp.x - out.x * standoff;
      ty = fp.y - out.y * standoff;
    }
    const dir = norm(tx - mp.x, ty - mp.y);
    // Aligned and close: boost into the hit.
    const heading = norm(fp.x - mp.x, fp.y - mp.y);
    const aligned = dir.x * heading.x + dir.y * heading.y > 0.85;
    const boost = aligned && gap < 130 && gap > 36 && me.boostCd.ready && me.energy.value > 30 && this.rng.next() < this.style.boostChance;
    return { x: dir.x, y: dir.y, boost };
  }

  protected toInputs(cmd: Cmd, out: GameInput[]): void {
    out.push({ type: 'axis', player: this.player, x: cmd.x, y: cmd.y });
    out.push({ type: 'button', player: this.player, id: 'boost', pressed: cmd.boost });
  }
}
