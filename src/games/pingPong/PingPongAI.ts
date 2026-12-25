import type { Difficulty } from '../registry/gameTypes';
import { RealtimeAIController } from '../shared/ai/AIController';
import { profileFor, type AIProfile } from '../shared/ai/AIDifficulty';
import { predictCrossing } from '../shared/ai/Prediction';
import type { SeededRandom } from '../shared/ai/SeededRandom';
import type { GameInput, PlayerId } from '../shared/core/GameTypes';
import { clamp } from '../shared/physics/Vector2';
import { otherPlayer } from './PingPongRules';
import type { PingPongState } from './PingPongTypes';

type Cmd = { tx: number };

/** Per-difficulty Ping Pong behaviour layered on the shared AI profile (reaction, accuracy, prediction, speed). */
export type PingPongAIStyle = {
  /** Chance that the AI misjudges a given incoming ball at the start of a rally. */
  mistakeBase: number;
  /** Extra misjudge chance per paddle hit already made in the rally (faster balls are harder to read). */
  mistakePerHit: number;
  /** 0..1 how much the AI tries to angle its return away from the opponent. */
  aim: number;
  /** Whether it understands wall bounces when predicting. */
  usesBounces: boolean;
  /** How far toward the ball it shades while the ball is going away (0 = stays home). */
  recovery: number;
};

export const PING_PONG_AI_STYLE: Record<Difficulty, PingPongAIStyle> = {
  easy: { mistakeBase: 0.3, mistakePerHit: 0.035, aim: 0, usesBounces: false, recovery: 0 },
  medium: { mistakeBase: 0.14, mistakePerHit: 0.022, aim: 0.45, usesBounces: true, recovery: 0.2 },
  hard: { mistakeBase: 0.06, mistakePerHit: 0.012, aim: 1, usesBounces: true, recovery: 0.4 },
};

/**
 * Plays through the same channel as a human: it only reads the public state and outputs a target x for its paddle.
 * The paddle itself is moved by the engine under the same speed and acceleration limits (scaled down on easier
 * levels). It never touches the ball and it can be wrong: noise, deliberate mistakes and limited prediction.
 */
export class PingPongAI extends RealtimeAIController<PingPongState, Cmd> {
  private readonly style: PingPongAIStyle;
  /** Identifies the current incoming ball, so a misjudgement is decided once per approach, not every decision. */
  private approachKey = -1;
  private badRead = 0;

  constructor(player: PlayerId, difficulty: Difficulty, rng: SeededRandom, profile: AIProfile = profileFor(difficulty)) {
    super(player, profile, rng);
    this.style = PING_PONG_AI_STYLE[difficulty];
  }

  protected decide(state: Readonly<PingPongState>): Cmd {
    const b = state.world.bounds;
    const phys = state.settings.physics;
    const pad = state.paddles[this.player];
    const half = phys.paddleWidth / 2;
    const left = (b?.x ?? 0) + half;
    const right = (b ? b.x + b.width : 360) - half;
    const home = (left + right) / 2;
    const ball = state.ball;
    if (state.phase !== 'live') return { tx: home };

    const towardMe = this.player === 'p2' ? ball.velocity.y < 0 : ball.velocity.y > 0;
    if (!towardMe) {
      // Recover: drift back toward the middle, shaded toward the ball according to skill.
      return { tx: clamp(home + (ball.position.x - home) * this.style.recovery, left, right) };
    }

    const r = phys.ballRadius;
    const minX = (b?.x ?? 0) + r;
    const maxX = (b ? b.x + b.width : 360) - r;
    const crossing = predictCrossing(ball.position.x, ball.position.y, ball.velocity.x, ball.velocity.y, pad.body.position.y, minX, maxX);
    let predicted = ball.position.x;
    if (crossing) {
      // Without bounce knowledge the AI extrapolates a straight line and clamps it to the walls.
      const straight = clamp(ball.position.x + ball.velocity.x * (crossing.t), minX, maxX);
      const informed = this.style.usesBounces ? crossing.x : straight;
      predicted = ball.position.x + (informed - ball.position.x) * this.profile.prediction;
    }

    // Aim: hit the ball off-centre so it leaves toward the side the opponent is not covering.
    const opponentX = state.paddles[otherPlayer(this.player)].body.position.x;
    const aimSign = opponentX < home ? 1 : -1;
    let tx = predicted - aimSign * half * 0.55 * this.style.aim;

    const key = state.pointIndex * 1000 + state.rallyHits;
    if (key !== this.approachKey) {
      this.approachKey = key;
      const chance = Math.min(0.9, this.style.mistakeBase + this.style.mistakePerHit * state.rallyHits) * (1.15 - this.profile.accuracy * 0.5);
      this.badRead = this.rng.next() < chance ? (this.rng.next() < 0.5 ? -1 : 1) * half * (1.25 + this.rng.next() * 0.9) : 0;
    }
    tx += this.badRead + this.rng.noise(1) * (1 - this.profile.accuracy) * half * 1.4;
    return { tx: clamp(tx, left, right) };
  }

  protected toInputs(cmd: Cmd, out: GameInput[]): void {
    out.push({ type: 'axis', player: this.player, x: cmd.tx, y: 0 });
  }
}
