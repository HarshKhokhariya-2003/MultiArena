import type { MatchOptions } from '../registry/gameTypes';
import type { GameConfiguration } from '../shared/core/GameTypes';
import { speedScaleFromStat } from '../shared/combat/CharacterMovement';
import type { CharacterStats } from '../shared/characters/Roster';
import { DEFAULT_SPINNER, SPINNER_CHARACTERS, SPINNER_IDS } from './SpinnerBattleCharacters';
import { DEFAULT_SPINNER_ARENA, SPINNER_ARENAS, findSpinnerArena, type SpinnerArena } from './SpinnerBattleArenas';

/** Centralised balancing numbers. Everything a spinner does comes from here, so tuning never means hunting through code. */
export const SPINNER_BALANCE = {
  arenaRadius: 148,
  /** Sudden death: the platform shrinks to this fraction of its size at this rate (units/s). */
  suddenDeathMinRadius: 70,
  suddenDeathShrink: 6,
  suddenDeathDrain: 2.5,
  restitution: 0.72,
  maxContactDelta: 520,
  /** Spinners that hit again within this many seconds count as the same collision. */
  hitCooldown: 0.2,
  /** Contacts slower than this are plain pushing: they move the spinners but are not counted, heard or charged for. */
  minHitSpeed: 45,
  boostWindow: 0.35,
  boostAttackBonus: 1.35,
  boostMaxSpeedFactor: 1.9,
  lowEnergy: 22,
  /** Round resolution delay so the ring-out animation can play before the result is shown. */
  resolveDelay: 0.9,
  /** Two spinners whose spin energy differs by less than this at time-up are level. */
  levelEnergy: 1,
  /** Energy below which movement is reduced. */
  sluggishEnergy: 35,
} as const;

export type SpinnerSpec = {
  id: string;
  radius: number;
  mass: number;
  maxSpeed: number;
  accel: number;
  attackPower: number;
  resist: number;
  maxEnergy: number;
  baseDrain: number;
  hitDrain: number;
  boostSpeed: number;
  boostCooldown: number;
  boostCost: number;
};

export function specFromStats(id: string, s: CharacterStats): SpinnerSpec {
  return {
    id,
    radius: 15 + s.defense * 0.45,
    mass: 0.8 + s.defense * 0.14 + s.attack * 0.04,
    maxSpeed: 150 + s.speed * 22,
    accel: 520 + s.speed * 55,
    attackPower: 0.75 + s.attack * 0.065,
    resist: 0.85 + s.defense * 0.07,
    maxEnergy: 100,
    baseDrain: 3.4 - s.stamina * 0.2,
    hitDrain: 0.02 - s.stamina * 0.001,
    boostSpeed: 230 + s.speed * 14,
    boostCooldown: speedScaleFromStat(s.speed, 3.0, 2.2),
    boostCost: 9,
  };
}

export const specFor = (id: unknown): SpinnerSpec => {
  const c = SPINNER_CHARACTERS.find(x => x.id === id) ?? SPINNER_CHARACTERS.find(x => x.id === DEFAULT_SPINNER)!;
  return specFromStats(c.id, c.stats);
};

export const ROUND_COUNTS = [1, 3, 5, 7] as const;
export const ROUND_SECONDS = [30, 60, 90] as const;
export const SENSITIVITY_IDS = ['low', 'normal', 'high'] as const;

export type SpinnerSettings = {
  p1: string;
  p2: string;
  arena: SpinnerArena;
  rounds: number;
  seconds: number | null;
};

const str = (o: MatchOptions, k: string): string | undefined => (typeof o[k] === 'string' ? (o[k] as string) : undefined);
const num = (o: MatchOptions, k: string): number | undefined => (typeof o[k] === 'number' && Number.isFinite(o[k]) ? (o[k] as number) : undefined);

export function validateSpinnerOptions(o: MatchOptions): string | null {
  for (const k of ['p1Character', 'p2Character'] as const) {
    const v = str(o, k);
    if (v !== undefined && !SPINNER_IDS.includes(v)) return `Unknown spinner: ${v}`;
  }
  const a = str(o, 'arena');
  if (a !== undefined && !SPINNER_ARENAS.some(x => x.id === a)) return `Unknown arena: ${a}`;
  const b = num(o, 'bestOf');
  if (b !== undefined && !(ROUND_COUNTS as readonly number[]).includes(b)) return `Unsupported round count: ${b}`;
  const t = num(o, 'timeLimit');
  if (t !== undefined && !(ROUND_SECONDS as readonly number[]).includes(t)) return `Unsupported round time: ${t}`;
  const s = str(o, 'sensitivity');
  if (s !== undefined && !(SENSITIVITY_IDS as readonly string[]).includes(s)) return `Unknown sensitivity: ${s}`;
  return null;
}

export function resolveSpinnerSettings(config: Pick<GameConfiguration, 'options' | 'timeLimitSec'>): SpinnerSettings {
  const o = config.options;
  return {
    p1: str(o, 'p1Character') ?? DEFAULT_SPINNER,
    p2: str(o, 'p2Character') ?? DEFAULT_SPINNER,
    arena: findSpinnerArena(str(o, 'arena') ?? DEFAULT_SPINNER_ARENA),
    rounds: num(o, 'bestOf') ?? 3,
    seconds: config.timeLimitSec && config.timeLimitSec > 0 ? config.timeLimitSec : null,
  };
}
