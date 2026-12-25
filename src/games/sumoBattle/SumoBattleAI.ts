import type { Difficulty } from '../registry/gameTypes';
import { RealtimeAIController } from '../shared/ai/AIController';
import { profileFor, type AIProfile } from '../shared/ai/AIDifficulty';
import type { SeededRandom } from '../shared/ai/SeededRandom';
import type { GameInput, PlayerId } from '../shared/core/GameTypes';
import { SUMO_BALANCE as B } from './SumoBattleConfig';
import { CENTRE } from './SumoBattleGeometry';
import { otherPlayer } from './SumoBattleRules';
import type { SumoState } from './SumoBattleTypes';

type Cmd = { x: number; y: number; charge: boolean; guard: boolean };

export type SumoAIStyle = {
  edgeCaution: number;
  /** Chance (per decision) to charge when lined up. */
  chargeChance: number;
  /** Chance to raise guard when the opponent winds up a charge. */
  guardChance: number;
  /** Keeps its stamina above this before spending any. */
  staminaReserve: number;
  aimNoise: number;
  /** Tries to stay between the opponent and the middle. */
  holdCentre: boolean;
};

export const SUMO_AI_STYLE: Record<Difficulty, SumoAIStyle> = {
  easy: { edgeCaution: 0.9, chargeChance: 0.25, guardChance: 0.1, staminaReserve: 0, aimNoise: 0.5, holdCentre: false },
  medium: { edgeCaution: 0.78, chargeChance: 0.55, guardChance: 0.5, staminaReserve: 20, aimNoise: 0.2, holdCentre: false },
  hard: { edgeCaution: 0.7, chargeChance: 0.85, guardChance: 0.85, staminaReserve: 30, aimNoise: 0.06, holdCentre: true },
};

const norm = (x: number, y: number): { x: number; y: number } => { const m = Math.hypot(x, y); return m < 1e-9 ? { x: 0, y: 0 } : { x: x / m, y: y / m }; };

/** Plays with the same stick, Charge and Guard buttons as a person, on public state only, after a reaction delay. */
export class SumoBattleAI extends RealtimeAIController<SumoState, Cmd> {
  private readonly style: SumoAIStyle;

  constructor(player: PlayerId, difficulty: Difficulty, rng: SeededRandom, profile: AIProfile = profileFor(difficulty)) {
    super(player, profile, rng);
    this.style = SUMO_AI_STYLE[difficulty];
  }

  protected decide(s: Readonly<SumoState>): Cmd {
    const me = s.units[this.player];
    const foe = s.units[otherPlayer(this.player)];
    const none = { x: 0, y: 0, charge: false, guard: false };
    if (s.resolution || me.falling) return none;
    const mp = me.body.position; const fp = foe.body.position;
    const R = s.radius;
    const toCentre = norm(CENTRE.x - mp.x, CENTRE.y - mp.y);
    const myDist = Math.hypot(mp.x - CENTRE.x, mp.y - CENTRE.y);
    const gap = Math.hypot(fp.x - mp.x, fp.y - mp.y);
    const edge = gap - me.spec.radius - foe.spec.radius;
    const toFoe = norm(fp.x - mp.x, fp.y - mp.y);

    // A charge is coming at us: brace.
    if (foe.action === 'charge' && edge < 120 && this.rng.next() < this.style.guardChance) return { x: -toFoe.x * 0.2, y: -toFoe.y * 0.2, charge: false, guard: me.stamina.value > 8 };
    // Near the edge: get back in, unless a guard would hold.
    if (myDist > R * this.style.edgeCaution) return { x: toCentre.x, y: toCentre.y, charge: false, guard: false };

    const jitter = (this.rng.next() - 0.5) * 2 * this.style.aimNoise;
    let dir = norm(toFoe.x - toFoe.y * jitter, toFoe.y + toFoe.x * jitter);
    if (this.style.holdCentre && myDist > R * 0.3) {
      // Aim for the point on the opponent's centre side so a push drives them outward.
      const out = norm(fp.x - CENTRE.x, fp.y - CENTRE.y);
      const tx = fp.x - out.x * (me.spec.radius + foe.spec.radius + 6);
      const ty = fp.y - out.y * (me.spec.radius + foe.spec.radius + 6);
      if (Math.hypot(tx - mp.x, ty - mp.y) > 26) dir = norm(tx - mp.x, ty - mp.y);
    }
    // Low on stamina: back off and recover rather than fight on.
    if (me.stamina.value < this.style.staminaReserve && edge < 60 && foe.action !== 'recover' && foe.action !== 'winded') {
      return { x: -toFoe.x * 0.7 + toCentre.x * 0.3, y: -toFoe.y * 0.7 + toCentre.y * 0.3, charge: false, guard: false };
    }
    const aligned = Math.cos(me.face - Math.atan2(toFoe.y, toFoe.x)) > 0.9;
    const vulnerable = foe.action === 'recover' || foe.action === 'winded' || foe.action === 'stagger';
    const canCharge = me.chargeCd.ready && me.stamina.value >= B.chargeCost + this.style.staminaReserve * 0.4;
    const charge = canCharge && aligned && edge > 14 && edge < 110 && (vulnerable || this.rng.next() < this.style.chargeChance * 0.5);
    return { x: dir.x, y: dir.y, charge, guard: false };
  }

  protected toInputs(cmd: Cmd, out: GameInput[]): void {
    out.push({ type: 'axis', player: this.player, x: cmd.x, y: cmd.y });
    out.push({ type: 'button', player: this.player, id: 'charge', pressed: cmd.charge });
    out.push({ type: 'button', player: this.player, id: 'guard', pressed: cmd.guard });
  }
}
