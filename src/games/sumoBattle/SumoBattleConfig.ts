import type { MatchOptions } from '../registry/gameTypes';
import type { GameConfiguration } from '../shared/core/GameTypes';
import type { CharacterStats } from '../shared/characters/Roster';
import { DEFAULT_SUMO, SUMO_CHARACTERS, SUMO_IDS } from './SumoBattleCharacters';
import { DEFAULT_SUMO_ARENA, SUMO_ARENAS, findSumoArena, type SumoArena } from './SumoBattleArenas';

/** Centralised balancing numbers. */
export const SUMO_BALANCE = {
  ringRadius: 140,
  suddenDeathMin: 70,
  suddenDeathShrink: 6,
  /** Seconds the winner is shown before the round is handed to the session. */
  resolveDelay: 0.9,
  chargeTime: 0.38,
  chargeCooldown: 1.3,
  chargeCost: 30,
  chargeRecovery: 0.4,
  recoverySpeed: 0.45,
  guardSpeed: 0.4,
  guardDrain: 16,
  windedTime: 0.8,
  regenDelay: 0.6,
  staggerTime: 0.35,
  staggerSpeed: 0.3,
  /** Closing speed below which contact is just leaning on each other. */
  minHitSpeed: 45,
  /** Guard counts as a successful defence only against hits at least this hard. */
  minGuardSpeed: 70,
  restitution: 0.15,
  chargeRestitution: 0.5,
  maxDelta: 260,
  maxChargeDelta: 430,
  guardResistBonus: 1.9,
  /** Stamina needed to raise a guard, so holding the button at zero cannot flicker it on and off. */
  minGuardStamina: 8,
  /** Hard ceiling for any wrestler's speed after contact. */
  maxKnockSpeed: 520,
  /** Two wrestlers locked together this long (seconds) are pushed apart. */
  clinchLimit: 2.5,
  clinchBreakSpeed: 160,
  /** Timed round: positions closer to the middle than this are level. */
  levelDistance: 5,
  stepDistance: 34,
} as const;

export type SumoSpec = {
  id: string;
  radius: number;
  mass: number;
  maxSpeed: number;
  accel: number;
  decel: number;
  pushPower: number;
  chargePower: number;
  resist: number;
  maxStamina: number;
  regen: number;
  chargeSpeed: number;
};

export function specFromStats(id: string, s: CharacterStats, grip = 1): SumoSpec {
  const maxSpeed = 70 + s.speed * 14;
  return {
    id,
    radius: 20 + (s.attack + s.defense) * 0.18,
    mass: 1 + s.defense * 0.12 + s.attack * 0.05,
    maxSpeed,
    accel: (700 + s.speed * 50) * grip,
    decel: 1100 * grip,
    pushPower: 0.8 + s.attack * 0.06,
    chargePower: 1.6 + s.attack * 0.12,
    resist: 0.85 + s.defense * 0.075,
    maxStamina: 70 + s.stamina * 5,
    regen: 12 + s.stamina * 2,
    chargeSpeed: maxSpeed * 2.4,
  };
}

export const specFor = (id: unknown, grip = 1): SumoSpec => {
  const c = SUMO_CHARACTERS.find(x => x.id === id) ?? SUMO_CHARACTERS.find(x => x.id === DEFAULT_SUMO)!;
  return specFromStats(c.id, c.stats, grip);
};

/** Round-win targets map to a best-of length: first to 3 is best of 5, first to 5 is best of 9. */
export const ROUND_LENGTHS = [5, 9] as const;
export const ROUND_SECONDS = [30, 45, 60] as const;
export const SENSITIVITY_IDS = ['low', 'normal', 'high'] as const;

export type SumoSettings = { p1: string; p2: string; arena: SumoArena; bestOf: number; seconds: number | null; suddenDeath: boolean };

const str = (o: MatchOptions, k: string): string | undefined => (typeof o[k] === 'string' ? (o[k] as string) : undefined);
const num = (o: MatchOptions, k: string): number | undefined => (typeof o[k] === 'number' && Number.isFinite(o[k]) ? (o[k] as number) : undefined);

export function validateSumoOptions(o: MatchOptions): string | null {
  for (const k of ['p1Character', 'p2Character'] as const) {
    const v = str(o, k);
    if (v !== undefined && !SUMO_IDS.includes(v)) return `Unknown wrestler: ${v}`;
  }
  const a = str(o, 'arena');
  if (a !== undefined && !SUMO_ARENAS.some(x => x.id === a)) return `Unknown arena: ${a}`;
  const b = num(o, 'bestOf');
  if (b !== undefined && !(ROUND_LENGTHS as readonly number[]).includes(b)) return `Unsupported match length: ${b}`;
  const t = num(o, 'timeLimit');
  if (t !== undefined && !(ROUND_SECONDS as readonly number[]).includes(t)) return `Unsupported round time: ${t}`;
  const sd = str(o, 'suddenDeath');
  if (sd !== undefined && sd !== 'on' && sd !== 'off') return `Unknown sudden-death setting: ${sd}`;
  const s = str(o, 'sensitivity');
  if (s !== undefined && !(SENSITIVITY_IDS as readonly string[]).includes(s)) return `Unknown sensitivity: ${s}`;
  return null;
}

export function resolveSumoSettings(config: Pick<GameConfiguration, 'options' | 'timeLimitSec'>): SumoSettings {
  const o = config.options;
  return {
    p1: str(o, 'p1Character') ?? DEFAULT_SUMO,
    p2: str(o, 'p2Character') ?? DEFAULT_SUMO,
    arena: findSumoArena(str(o, 'arena') ?? DEFAULT_SUMO_ARENA),
    bestOf: num(o, 'bestOf') ?? 5,
    seconds: config.timeLimitSec && config.timeLimitSec > 0 ? config.timeLimitSec : null,
    suddenDeath: (str(o, 'suddenDeath') ?? 'on') === 'on',
  };
}
