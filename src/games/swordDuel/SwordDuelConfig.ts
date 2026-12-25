import type { MatchOptions } from '../registry/gameTypes';
import type { CharacterStats } from '../shared/characters/Roster';
import type { GameConfiguration } from '../shared/core/GameTypes';
import { DEFAULT_FIGHTER, SWORD_CHARACTERS, SWORD_IDS } from './SwordDuelCharacters';
import { DEFAULT_SWORD_ARENA, SWORD_ARENAS, findSwordArena, type SwordArena } from './SwordDuelArenas';

export type AttackKind = 'light' | 'heavy';
export type AttackSpec = { windup: number; active: number; recovery: number; damage: number; stamina: number; knockback: number; range: number; halfAngle: number; lunge: number };

/** Centralised balancing numbers (seconds, units, degrees→radians). */
export const SWORD_BALANCE = {
  maxHealth: 100,
  maxStamina: 100,
  fighterRadius: 16,
  light: { windup: 0.1, active: 0.08, recovery: 0.22, damage: 8, stamina: 8, knockback: 90, range: 46, halfAngle: (55 * Math.PI) / 180, lunge: 40 } as AttackSpec,
  heavy: { windup: 0.4, active: 0.1, recovery: 0.45, damage: 22, stamina: 24, knockback: 240, range: 58, halfAngle: (70 * Math.PI) / 180, lunge: 70 } as AttackSpec,
  /** Attack button held this long starts a heavy attack. */
  heavyHold: 0.22,
  hitStun: 0.3,
  heavyHitStun: 0.45,
  guardBreakTime: 0.9,
  /** First moments of a block that block everything for free and stagger the attacker. */
  perfectBlockWindow: 0.16,
  perfectBlockStun: 0.45,
  blockArc: (85 * Math.PI) / 180,
  blockCostFactor: 0.8,
  blockKnockbackFactor: 0.35,
  guardBreakChipFactor: 0.5,
  dodgeDash: 0.18,
  dodgeRecover: 0.1,
  dodgeSpeed: 380,
  dodgeCost: 22,
  dodgeCooldown: 1.0,
  regenDelay: 0.55,
  blockSpeed: 0.45,
  windupSpeed: 0.3,
  recoverySpeed: 0.35,
  clashKnockback: 150,
  clashStun: 0.4,
  /** Sudden-death overtime: the first fighter to take any damage loses. */
  resolveDelay: 1.0,
  levelHealth: 1,
  knockbackDecay: 9,
} as const;

export type FighterSpec = {
  id: string;
  maxSpeed: number;
  accel: number;
  turnRate: number;
  /** Multiplier on damage dealt. */
  attackMul: number;
  /** Multiplier on damage taken. */
  takenMul: number;
  regen: number;
  /** Multiplier on attack timing: >1 is slower. */
  timeScale: number;
};

export function specFromStats(id: string, s: CharacterStats): FighterSpec {
  return {
    id,
    maxSpeed: 70 + s.speed * 10,
    accel: 900,
    turnRate: 5 + s.speed * 0.6,
    attackMul: 0.75 + s.attack * 0.055,
    takenMul: 1.45 - s.defense * 0.07,
    regen: 12 + s.stamina * 2.2,
    timeScale: 1.2 - s.speed * 0.04,
  };
}
export const specFor = (id: unknown): FighterSpec => {
  const c = SWORD_CHARACTERS.find(x => x.id === id) ?? SWORD_CHARACTERS.find(x => x.id === DEFAULT_FIGHTER)!;
  return specFromStats(c.id, c.stats);
};

export const ROUND_COUNTS = [1, 3, 5] as const;
export const ROUND_SECONDS = [60, 90, 120] as const;
export const SENSITIVITY_IDS = ['low', 'normal', 'high'] as const;

export type SwordSettings = { p1: string; p2: string; arena: SwordArena; rounds: number; seconds: number | null };
const str = (o: MatchOptions, k: string): string | undefined => (typeof o[k] === 'string' ? (o[k] as string) : undefined);
const num = (o: MatchOptions, k: string): number | undefined => (typeof o[k] === 'number' && Number.isFinite(o[k]) ? (o[k] as number) : undefined);

export function validateSwordOptions(o: MatchOptions): string | null {
  for (const k of ['p1Character', 'p2Character'] as const) { const v = str(o, k); if (v !== undefined && !SWORD_IDS.includes(v)) return `Unknown fighter: ${v}`; }
  const a = str(o, 'arena');
  if (a !== undefined && !SWORD_ARENAS.some(x => x.id === a)) return `Unknown arena: ${a}`;
  const b = num(o, 'bestOf');
  if (b !== undefined && !(ROUND_COUNTS as readonly number[]).includes(b)) return `Unsupported round count: ${b}`;
  const t = num(o, 'timeLimit');
  if (t !== undefined && !(ROUND_SECONDS as readonly number[]).includes(t)) return `Unsupported round time: ${t}`;
  const s = str(o, 'sensitivity');
  if (s !== undefined && !(SENSITIVITY_IDS as readonly string[]).includes(s)) return `Unknown sensitivity: ${s}`;
  return null;
}

export function resolveSwordSettings(config: Pick<GameConfiguration, 'options' | 'timeLimitSec'>): SwordSettings {
  const o = config.options;
  return {
    p1: str(o, 'p1Character') ?? DEFAULT_FIGHTER, p2: str(o, 'p2Character') ?? DEFAULT_FIGHTER,
    arena: findSwordArena(str(o, 'arena') ?? DEFAULT_SWORD_ARENA), rounds: num(o, 'bestOf') ?? 3,
    seconds: config.timeLimitSec && config.timeLimitSec > 0 ? config.timeLimitSec : null,
  };
}
