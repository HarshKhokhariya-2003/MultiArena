import type { AbilityCooldown } from '../shared/combat/AbilityCooldown';
import type { Meter } from '../shared/combat/Meter';
import type { RoundClock } from '../shared/combat/RoundClock';
import type { PlayerId } from '../shared/core/GameTypes';
import type { ParticleSystem } from '../shared/rendering/ParticleSystem';
import type { AttackKind, FighterSpec, SwordSettings } from './SwordDuelConfig';
import type { SwordStatistics } from './SwordDuelStatistics';

export type CombatState = 'idle' | 'moving' | 'attackWindup' | 'attacking' | 'attackRecovery' | 'blocking' | 'dodging' | 'hitStun' | 'guardBreak' | 'defeated';

export type Fighter = {
  id: PlayerId;
  spec: FighterSpec;
  x: number; y: number; px: number; py: number; vx: number; vy: number;
  face: number;
  health: Meter;
  stamina: Meter;
  dodgeCd: AbilityCooldown;
  state: CombatState;
  stateT: number;
  inX: number; inY: number;
  attackHeld: boolean; attackHeldT: number;
  /** A tap (released before the heavy hold) waiting for the fighter to be free: seconds left in the input buffer. */
  lightBuf: number;
  /** The current hold has already started its heavy attack. */
  heavyDone: boolean;
  blockHeld: boolean; blockT: number;
  /** A dodge press waiting for the fighter to be free: seconds left in the input buffer. */
  dodgeBuf: number;
  dodgeHeld: boolean;
  attack: AttackKind;
  /** Monotonic id of the swing in progress, so one swing hits at most once. */
  swingId: number;
  swingHit: boolean;
  swingDodged: boolean;
  invulnerable: boolean;
  sinceSpend: number;
  dodgeDx: number; dodgeDy: number;
  /** Time into the current swing for drawing (0..1 of the active phase), and the last swing direction. */
  swingFlash: number;
  speedScale: number;
};

export type SwordResolution = { winner: PlayerId | null; reason: string; t: number };

export type SwordState = {
  settings: SwordSettings;
  fighters: Record<PlayerId, Fighter>;
  clock: RoundClock;
  stats: SwordStatistics;
  particles: ParticleSystem;
  suddenDeath: boolean;
  levelAtTime: boolean;
  resolution: SwordResolution | null;
  ended: boolean;
  time: number;
  swingCounter: number;
  winner: PlayerId | null;
  victoryT: number;
  effects: Array<{ kind: 'hit' | 'block' | 'perfect' | 'dodge' | 'clash' | 'guardBreak'; x: number; y: number; age: number; angle: number }>;
};
