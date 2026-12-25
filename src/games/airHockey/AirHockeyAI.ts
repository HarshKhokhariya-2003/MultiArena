import type { Difficulty } from '../registry/gameTypes';
import { RealtimeAIController } from '../shared/ai/AIController';
import { profileFor, type AIProfile } from '../shared/ai/AIDifficulty';
import { predictCrossing } from '../shared/ai/Prediction';
import type { SeededRandom } from '../shared/ai/SeededRandom';
import type { GameInput, PlayerId } from '../shared/core/GameTypes';
import { clamp } from '../shared/physics/Vector2';
import { ARENA, BOTTOM_Y, CENTER_X, MID_Y, TOP_Y } from './AirHockeyGeometry';
import { clampStriker } from './AirHockeyPhysics';
import { otherPlayer } from './AirHockeyRules';
import type { AirHockeyState } from './AirHockeyTypes';

export type AIMode = 'defend' | 'intercept' | 'attack' | 'recover';
type Cmd = { tx: number; ty: number };

export type AirHockeyAIStyle = {
  /** Highest puck speed at which the AI will go for an attack (units/s). */
  attackSpeedMax: number;
  /** Chance it commits to an attack when the puck is attackable. */
  attackChance: number;
  /** Sideways error on a shot aim (units). */
  aimNoise: number;
  /** Understands wall bounces when predicting the puck path. */
  usesBounces: boolean;
  /** 0..1 how far toward the predicted puck x it moves when defending. */
  cover: number;
  /** Follow-through distance past the puck when striking (more = harder shot). */
  strikeReach: number;
  /** Considers bank shots off the side walls. */
  bankShots: boolean;
  /** Seconds it waits after an attack before attacking again. */
  attackCooldown: number;
};

export const AIR_HOCKEY_AI_STYLE: Record<Difficulty, AirHockeyAIStyle> = {
  easy: { attackSpeedMax: 150, attackChance: 0.45, aimNoise: 70, usesBounces: false, cover: 0.45, strikeReach: 30, bankShots: false, attackCooldown: 1.6 },
  medium: { attackSpeedMax: 260, attackChance: 0.8, aimNoise: 32, usesBounces: true, cover: 0.75, strikeReach: 55, bankShots: false, attackCooldown: 0.9 },
  hard: { attackSpeedMax: 380, attackChance: 1, aimNoise: 12, usesBounces: true, cover: 1, strikeReach: 85, bankShots: true, attackCooldown: 0.35 },
};

/** Longest the AI may stay in one mode (seconds). Guarantees it can never be permanently stuck attacking or recovering. */
export const MODE_TIMEOUT: Record<AIMode, number> = { defend: Infinity, intercept: 1.6, attack: 2.2, recover: 1.1 };

/**
 * State-based striker AI. It reads only public state (puck and strikers), outputs a target point for its own striker,
 * and is moved by the engine under the same speed, acceleration and area limits as a human (scaled down on easier
 * levels). It never touches the puck, and misjudges: aim noise, limited prediction and cautious attacking.
 */
export class AirHockeyAI extends RealtimeAIController<AirHockeyState, Cmd> {
  private readonly style: AirHockeyAIStyle;
  mode: AIMode = 'defend';
  private modeSince = 0;
  private attackStage: 'approach' | 'strike' = 'approach';
  private shot = { x: CENTER_X, y: 0 };
  private lastAttackEnd = -Infinity;

  constructor(player: PlayerId, difficulty: Difficulty, rng: SeededRandom, profile: AIProfile = profileFor(difficulty)) {
    super(player, profile, rng);
    this.style = AIR_HOCKEY_AI_STYLE[difficulty];
  }

  private setMode(m: AIMode, now: number): void {
    if (this.mode === m) return;
    this.mode = m;
    this.modeSince = now;
  }

  protected decide(state: Readonly<AirHockeyState>): Cmd {
    const me = this.player;
    const phys = state.settings.physics;
    const now = state.clock;
    const myGoalY = me === 'p2' ? TOP_Y : BOTTOM_Y;
    const oppGoalY = me === 'p2' ? BOTTOM_Y : TOP_Y;
    const dir = me === 'p2' ? 1 : -1; // screen direction toward the opponent's goal
    const defendY = myGoalY + dir * 78;
    const home = { tx: CENTER_X, ty: myGoalY + dir * 92 };
    const mine = state.strikers[me].body.position;
    const puck = state.puck;
    const pos = puck.position;
    const vel = puck.velocity;
    const speed = Math.hypot(vel.x, vel.y);

    if (state.phase !== 'live') { this.mode = 'defend'; this.modeSince = now; return home; }
    const inMyHalf = me === 'p2' ? pos.y < MID_Y : pos.y > MID_Y;
    const towardMyGoal = vel.y * dir < 0;
    const minX = ARENA.x + phys.puckRadius;
    const maxX = ARENA.x + ARENA.width - phys.puckRadius;
    const elapsed = now - this.modeSince;
    if (elapsed > MODE_TIMEOUT[this.mode]) {
      if (this.mode === 'attack') this.lastAttackEnd = now;
      this.setMode(this.mode === 'recover' ? 'defend' : 'recover', now);
    }

    // Leave attack once the puck is struck away or goes behind the striker's reach.
    if (this.mode === 'attack') {
      const struck = this.attackStage === 'strike' && (speed > 330 && !towardMyGoal);
      if (struck || !inMyHalf) { this.lastAttackEnd = now; this.setMode('recover', now); }
    }
    if (this.mode === 'recover' && Math.hypot(mine.x - home.tx, mine.y - home.ty) < 26) this.setMode('defend', now);

    // Incoming shot: block it, whatever else we were doing.
    if (this.mode !== 'attack' && towardMyGoal && speed > 140) {
      this.setMode('intercept', now);
    } else if (this.mode === 'intercept' && !(towardMyGoal && speed > 140)) {
      this.setMode(inMyHalf ? 'defend' : 'recover', now);
    }

    if (this.mode === 'defend' && inMyHalf && speed < this.style.attackSpeedMax && now - this.lastAttackEnd > this.style.attackCooldown
      && this.rng.next() < this.style.attackChance) {
      this.setMode('attack', now);
      this.attackStage = 'approach';
      this.shot = this.chooseShot(state, oppGoalY, minX, maxX);
    }

    switch (this.mode) {
      case 'attack': return this.attack(state, phys.strikerRadius + phys.puckRadius);
      case 'intercept': {
        const c = predictCrossing(pos.x, pos.y, vel.x, vel.y, defendY, minX, maxX, this.style.usesBounces ? phys.puckDamping : 0);
        const px = c ? (this.style.usesBounces ? c.x : clamp(pos.x + vel.x * c.t, minX, maxX)) : pos.x;
        const t = clampStriker(phys, me, CENTER_X + (px - CENTER_X) * this.style.cover + this.rng.noise(1) * this.style.aimNoise * 0.25, defendY);
        return { tx: t.x, ty: t.y };
      }
      case 'recover': return home;
      default: {
        // Defend: shade between the puck and the goal. Move up a little when the puck is far from our goal.
        const px = pos.x + vel.x * 0.12 * (this.style.usesBounces ? 1 : 0);
        const tx = CENTER_X + (clamp(px, minX, maxX) - CENTER_X) * this.style.cover * 0.8;
        const depth = clamp(Math.abs(pos.y - myGoalY) / ARENA.height, 0, 1);
        const ty = defendY + dir * depth * 26;
        const t = clampStriker(phys, me, tx, ty);
        return { tx: t.x, ty: t.y };
      }
    }
  }

  /** Pick where to aim: straight at the goal, or (hard) off a side wall when that leaves the opponent out of position. */
  private chooseShot(state: Readonly<AirHockeyState>, oppGoalY: number, minX: number, maxX: number): { x: number; y: number } {
    const noise = this.rng.noise(1) * this.style.aimNoise;
    const opp = state.strikers[otherPlayer(this.player)].body.position;
    const straight = { x: CENTER_X + noise, y: oppGoalY };
    if (!this.style.bankShots) return straight;
    // A bank shot aims at the mirror image of the goal across a side wall.
    const mirrorLeft = { x: 2 * minX - CENTER_X, y: oppGoalY };
    const mirrorRight = { x: 2 * maxX - CENTER_X, y: oppGoalY };
    const pos = state.puck.position;
    const lineX = (t: { x: number }) => pos.x + (t.x - pos.x) * ((opp.y - pos.y) / (oppGoalY - pos.y || 1));
    const best = [straight, mirrorLeft, mirrorRight].reduce((a, b) => (Math.abs(lineX(b) - opp.x) > Math.abs(lineX(a) - opp.x) + 25 ? b : a));
    return { x: best.x + noise * 0.5, y: best.y };
  }

  private attack(state: Readonly<AirHockeyState>, contact: number): Cmd {
    const me = this.player;
    const phys = state.settings.physics;
    const pos = state.puck.position;
    const mine = state.strikers[me].body.position;
    let sx = this.shot.x - pos.x;
    let sy = this.shot.y - pos.y;
    const m = Math.hypot(sx, sy) || 1;
    sx /= m; sy /= m;
    if (this.attackStage === 'approach') {
      // Get behind the puck, on the far side from the target.
      const bx = pos.x - sx * (contact + 14);
      const by = pos.y - sy * (contact + 14);
      const t = clampStriker(phys, me, bx, by);
      if (Math.hypot(mine.x - t.x, mine.y - t.y) < 20) this.attackStage = 'strike';
      return { tx: t.x, ty: t.y };
    }
    const t = clampStriker(phys, me, pos.x + sx * (contact + this.style.strikeReach), pos.y + sy * (contact + this.style.strikeReach));
    return { tx: t.x, ty: t.y };
  }

  protected toInputs(cmd: Cmd, out: GameInput[]): void {
    out.push({ type: 'axis', player: this.player, x: cmd.tx, y: cmd.ty });
  }
}
