import type { Difficulty } from '../registry/gameTypes';
import { RealtimeAIController } from '../shared/ai/AIController';
import { profileFor, type AIProfile } from '../shared/ai/AIDifficulty';
import type { SeededRandom } from '../shared/ai/SeededRandom';
import type { GameInput, PlayerId } from '../shared/core/GameTypes';
import { SWORD_BALANCE as B } from './SwordDuelConfig';
import { FLOOR } from './SwordDuelGeometry';
import { otherPlayer } from './SwordDuelRules';
import type { SwordState } from './SwordDuelTypes';

type Cmd = { x: number; y: number; attack: boolean; block: boolean; dodge: boolean };

export type SwordAIStyle = {
  /** Chance per decision to start an attack when in range. */
  aggression: number;
  /** Chance to raise a block when it sees an attack coming. */
  blockChance: number;
  /** Chance to dodge a visible heavy attack. */
  dodgeChance: number;
  /** Chance to choose a heavy attack over a light one. */
  heavyChance: number;
  /** Keeps stamina above this before attacking. */
  reserve: number;
  /** Punishes a fighter in recovery/stun. */
  punishes: boolean;
};

export const SWORD_AI_STYLE: Record<Difficulty, SwordAIStyle> = {
  easy: { aggression: 0.25, blockChance: 0.25, dodgeChance: 0.05, heavyChance: 0.1, reserve: 0, punishes: false },
  medium: { aggression: 0.45, blockChance: 0.55, dodgeChance: 0.25, heavyChance: 0.25, reserve: 14, punishes: true },
  hard: { aggression: 0.7, blockChance: 0.8, dodgeChance: 0.5, heavyChance: 0.35, reserve: 22, punishes: true },
};

const norm = (x: number, y: number): { x: number; y: number } => { const m = Math.hypot(x, y); return m < 1e-9 ? { x: 0, y: 0 } : { x: x / m, y: y / m }; };

/**
 * Presses the same buttons as a person. It reads only what a spectator could see (positions, visible states), after
 * the profile's reaction delay, so it cannot block or dodge instantly, and it pays the same stamina costs.
 */
export class SwordDuelAI extends RealtimeAIController<SwordState, Cmd> {
  private readonly style: SwordAIStyle;
  private plan: 'none' | 'light' | 'heavy' = 'none';

  constructor(player: PlayerId, difficulty: Difficulty, rng: SeededRandom, profile: AIProfile = profileFor(difficulty)) {
    super(player, profile, rng);
    this.style = SWORD_AI_STYLE[difficulty];
  }

  protected decide(s: Readonly<SwordState>): Cmd {
    const me = s.fighters[this.player];
    const foe = s.fighters[otherPlayer(this.player)];
    const idle = { x: 0, y: 0, attack: false, block: false, dodge: false };
    if (s.resolution || me.state === 'defeated') { this.plan = 'none'; return idle; }
    const dx = foe.x - me.x; const dy = foe.y - me.y;
    const dist = Math.hypot(dx, dy);
    const toFoe = norm(dx, dy);
    const strafe = { x: -toFoe.y, y: toFoe.x };
    const foeSwinging = foe.state === 'attackWindup' || foe.state === 'attacking';
    const threatened = foeSwinging && dist < (foe.attack === 'heavy' ? B.heavy.range : B.light.range) + B.fighterRadius * 2 + 22;
    const busy = me.state === 'attackWindup' || me.state === 'attacking' || me.state === 'attackRecovery' || me.state === 'hitStun' || me.state === 'guardBreak' || me.state === 'dodging';

    // Finish what was started: a heavy needs the button held until the windup shows.
    if (this.plan === 'heavy') {
      if (me.state === 'attackWindup' || busy) this.plan = 'none';
      else return { ...idle, attack: true };
    }
    if (this.plan === 'light') { this.plan = 'none'; }

    if (threatened && !busy) {
      if (foe.attack === 'heavy' && this.rng.next() < this.style.dodgeChance && me.stamina.value >= B.dodgeCost && me.dodgeCd.ready) {
        return { x: -toFoe.x + strafe.x * 0.6, y: -toFoe.y + strafe.y * 0.6, attack: false, block: false, dodge: true };
      }
      if (this.rng.next() < this.style.blockChance) return { x: 0, y: 0, attack: false, block: true, dodge: false };
    }
    // Keep blocking while the threat lasts.
    if (me.state === 'blocking' && foeSwinging) return { ...idle, block: true };

    // Spacing: approach to striking range, circle a little, never stand against a wall.
    const range = B.light.range + B.fighterRadius * 2 - 6;
    let mx = 0; let my = 0;
    if (dist > range) { mx = toFoe.x; my = toFoe.y; }
    else if (dist < range - 16) { mx = -toFoe.x * 0.6; my = -toFoe.y * 0.6; }
    mx += strafe.x * 0.25 * Math.sin(s.time * 1.3 + (this.player === 'p1' ? 0 : 2));
    my += strafe.y * 0.25 * Math.sin(s.time * 1.3 + (this.player === 'p1' ? 0 : 2));
    const m = 26;
    if (me.x < FLOOR.left + m) mx += 0.8; if (me.x > FLOOR.right - m) mx -= 0.8;
    if (me.y < FLOOR.top + m) my += 0.8; if (me.y > FLOOR.bottom - m) my -= 0.8;
    const dir = norm(mx, my);
    const mag = Math.min(1, Math.hypot(mx, my));

    const vulnerable = foe.state === 'attackRecovery' || foe.state === 'hitStun' || foe.state === 'guardBreak';
    const inRange = dist < B.light.range + B.fighterRadius - 2;
    const wantsAttack = !busy && inRange && me.stamina.value >= B.light.stamina + this.style.reserve * 0.5
      && ((this.style.punishes && vulnerable) || this.rng.next() < this.style.aggression * 0.35);
    if (wantsAttack) {
      const heavy = (vulnerable || foe.state === 'blocking') && me.stamina.value >= B.heavy.stamina + this.style.reserve && this.rng.next() < this.style.heavyChance + (vulnerable ? 0.3 : 0);
      if (heavy) { this.plan = 'heavy'; return { x: dir.x * mag * 0.3, y: dir.y * mag * 0.3, attack: true, block: false, dodge: false }; }
      this.plan = 'light';
      return { x: 0, y: 0, attack: true, block: false, dodge: false };
    }
    return { x: dir.x * mag, y: dir.y * mag, attack: false, block: false, dodge: false };
  }

  protected toInputs(cmd: Cmd, out: GameInput[]): void {
    out.push({ type: 'axis', player: this.player, x: cmd.x, y: cmd.y });
    out.push({ type: 'button', player: this.player, id: 'attack', pressed: cmd.attack });
    out.push({ type: 'button', player: this.player, id: 'block', pressed: cmd.block });
    out.push({ type: 'button', player: this.player, id: 'dodge', pressed: cmd.dodge });
  }
}
