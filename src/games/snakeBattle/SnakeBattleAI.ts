import type { Difficulty } from '../registry/gameTypes';
import { RealtimeAIController } from '../shared/ai/AIController';
import { profileFor, type AIProfile } from '../shared/ai/AIDifficulty';
import type { SeededRandom } from '../shared/ai/SeededRandom';
import type { GameInput, PlayerId } from '../shared/core/GameTypes';
import { probeHit, segmentBlocked } from './SnakeBattleCollision';
import { FOOD_TABLE, SNAKE, SNAKE_AI_STYLE, type SnakeAIStyle } from './SnakeBattleConfig';
import { segmentsOf, wrapAngle } from './SnakeBattleMovement';
import { opponentOf } from './SnakeBattlePowerUps';
import type { SnakeState, SnakeUnit } from './SnakeBattleTypes';

export type SnakeAIState = 'SeekingFood' | 'AvoidingObstacle' | 'AvoidingOpponent' | 'EscapingDanger' | 'CollectingPowerUp' | 'PursuingOpponent' | 'Recovering';
type Cmd = { x: number; y: number; boost: boolean; state: SnakeAIState };

const OFFSETS = [-90, -60, -35, -15, 0, 15, 35, 60, 90].map(d => (d * Math.PI) / 180);
const STEP = 8;

/**
 * State-based steering. Every decision it looks along a fan of candidate headings, scores each by how dangerous the
 * ground ahead is (walls, obstacles, bodies, the predicted opponent head) and how well it points at the chosen target
 * (food, a power-up, or the opponent's path), and outputs a joystick direction and the boost button. It plays through
 * the same stick and button as a person, is limited by the same turn rate and boost energy, and only looks at what is
 * visible on the arena within its vision radius. No full-arena path search is ever run.
 */
export class SnakeBattleAI extends RealtimeAIController<SnakeState, Cmd> {
  private readonly style: SnakeAIStyle;
  lastState: SnakeAIState = 'SeekingFood';
  private recover = 0;

  constructor(player: PlayerId, difficulty: Difficulty, rng: SeededRandom, profile: AIProfile = profileFor(difficulty)) {
    super(player, profile, rng);
    this.style = SNAKE_AI_STYLE[difficulty];
  }

  /** Danger along a straight ray from the head. 0 means clear for the whole probe range. */
  private ray(s: Readonly<SnakeState>, me: SnakeUnit, heading: number, foe: SnakeUnit): number {
    const far = this.style.probes[this.style.probes.length - 1];
    const cx = Math.cos(heading);
    const cy = Math.sin(heading);
    const fx = foe.x + Math.cos(foe.dir) * foe.speed * this.style.predict;
    const fy = foe.y + Math.sin(foe.dir) * foe.speed * this.style.predict;
    const foeShorter = segmentsOf(me.length) - segmentsOf(foe.length) >= SNAKE.headOnMargin;
    let risk = 0;
    for (let d = STEP; d <= far; d += STEP) {
      const x = me.x + cx * d;
      const y = me.y + cy * d;
      const w = 1 + (far - d) / far;
      const hit = probeHit(s as SnakeState, me.id, x, y, false);
      if (hit) { risk += (hit === 'wall' || hit === 'obstacle' ? 3 : 4) * w; this.hitKind = hit; break; }
      if (foe.alive && !foeShorter && Math.hypot(x - fx, y - fy) < 16) { risk += 2 * w; this.hitKind = 'head'; break; }
    }
    return risk;
  }
  private hitKind: string = '';

  protected decide(s: Readonly<SnakeState>): Cmd {
    const me = s.units[this.player];
    const foe = s.units[opponentOf(this.player)];
    if (!me.alive || s.resolution) return { x: Math.cos(me.dir), y: Math.sin(me.dir), boost: false, state: this.lastState };
    const st = this.style;

    // Choose what to go for. Only things within the vision radius are known to the AI.
    let tx = me.x + Math.cos(me.dir) * 60;
    let ty = me.y + Math.sin(me.dir) * 60;
    let state: SnakeAIState = 'SeekingFood';
    let best = -Infinity;
    let targetDist = 999;
    for (const f of s.food) {
      if (!f.active) continue;
      const d = Math.hypot(f.x - me.x, f.y - me.y);
      if (d > st.vision || segmentBlocked(s as SnakeState, me.x, me.y, f.x, f.y)) continue;
      const foeD = foe.alive ? Math.hypot(f.x - foe.x, f.y - foe.y) : 999;
      let v = FOOD_TABLE[f.kind].score / (d + 25);
      if (st.hunts && foeD < d - 30) v *= 0.4; // the opponent will get there first
      if (v > best) { best = v; tx = f.x; ty = f.y; targetDist = d; }
    }
    if (st.powerUpInterest > 0) {
      for (const p of s.powers) {
        if (!p.active) continue;
        const d = Math.hypot(p.x - me.x, p.y - me.y);
        if (d > st.vision || segmentBlocked(s as SnakeState, me.x, me.y, p.x, p.y)) continue;
        const v = (60 * st.powerUpInterest) / (d + 25);
        if (v > best) { best = v; tx = p.x; ty = p.y; targetDist = d; state = 'CollectingPowerUp'; }
      }
    }
    if (st.hunts && foe.alive) {
      const longer = segmentsOf(me.length) - segmentsOf(foe.length) >= 2;
      const d = Math.hypot(foe.x - me.x, foe.y - me.y);
      if (longer && d < 130) {
        // Cut across in front of the opponent's head.
        tx = foe.x + Math.cos(foe.dir) * foe.speed * (st.predict + 0.4);
        ty = foe.y + Math.sin(foe.dir) * foe.speed * (st.predict + 0.4);
        state = 'PursuingOpponent';
        targetDist = d;
      }
    }

    // Score the fan of headings.
    const aim = Math.atan2(ty - me.y, tx - me.x);
    let bestScore = -Infinity;
    let bestHeading = me.dir;
    let bestRisk = 0;
    let straightRisk = 0;
    let worst = '';
    this.hitKind = '';
    const safe: number[] = [];
    for (const off of OFFSETS) {
      const h = wrapAngle(me.dir + off);
      this.hitKind = '';
      const risk = this.ray(s, me, h, foe);
      if (off === 0) { straightRisk = risk; worst = this.hitKind; }
      if (risk === 0) safe.push(h);
      const align = Math.cos(wrapAngle(aim - h));
      const score = align * 2 - risk * 2.2 - Math.abs(off) * (risk > 0 ? 0.35 : 0.1);
      if (score > bestScore) { bestScore = score; bestHeading = h; bestRisk = risk; }
    }
    if (st.mistake > 0 && safe.length > 1 && this.rng.chance(st.mistake)) bestHeading = safe[this.rng.int(0, safe.length)];
    if (bestRisk > 0) state = 'EscapingDanger';
    else if (straightRisk > 0) state = worst === 'obstacle' || worst === 'wall' ? 'AvoidingObstacle' : 'AvoidingOpponent';
    if (this.lastState === 'EscapingDanger' && state === 'SeekingFood') this.recover = 0.4;
    if (this.recover > 0) { this.recover -= this.profile.decisionInterval; if (state === 'SeekingFood') state = 'Recovering'; }
    this.lastState = state;

    // Boost only when the road ahead is clear and there is something worth rushing for.
    const energyOK = me.energy.value > 55;
    const rush = (state === 'SeekingFood' || state === 'CollectingPowerUp' || state === 'PursuingOpponent') && targetDist > 50 && targetDist < 140 && straightRisk === 0 && bestRisk === 0;
    const boost = energyOK && rush && this.rng.chance(st.boostSkill * 0.6);
    return { x: Math.cos(bestHeading), y: Math.sin(bestHeading), boost, state };
  }

  protected toInputs(cmd: Cmd, out: GameInput[]): void {
    out.push({ type: 'axis', player: this.player, x: cmd.x, y: cmd.y });
    out.push({ type: 'button', player: this.player, id: 'boost', pressed: cmd.boost });
  }
}
