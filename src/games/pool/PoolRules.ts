import { eightInitial, resolveEight } from './rules/EightBallRules';
import { nineInitial, resolveNine, choosePushOutNine } from './rules/NineBallRules';
import type { BallBody, PoolRuleset, ShotRecord } from './PoolTypes';

export type Group = 'solids' | 'stripes';

/** The complete, serialisable state of the rules. Rules never look at rendering or animation. */
export interface PoolState {
  ruleset: PoolRuleset;
  /** Index of the player at the table (0 or 1). */
  current: 0 | 1;
  /** Ball status per id. 'live' means on the table. */
  onTable: boolean[];
  /** 8-ball: assigned groups. */
  groups: [Group | null, Group | null];
  open: boolean;
  /** The next shot is the opening break. */
  breakPending: boolean;
  ballInHand: boolean;
  /** Where the cue ball may be placed. */
  handZone: 'any' | 'head';
  winner: 0 | 1 | null;
  reason: string;
  /** 9-ball: consecutive fouls per player. */
  fouls: [number, number];
  /** 9-ball push-out. */
  pushOutAvailable: boolean;
  pushOutChoicePending: boolean;
  shots: number;
}

/** What happened as the result of one shot, for the UI (messages, animations) and the statistics. */
export interface Resolution {
  state: PoolState;
  foul: string | null;
  /** The same player shoots again. */
  continues: boolean;
  /** Object balls (ids) the shooter legally pocketed. */
  scored: number[];
  /** Balls returned to the table (9-ball foul, 8 on the break). */
  respotted: number[];
  assigned: Group | null;
  messages: string[];
  warning: string | null;
  breakLegal: boolean | null;
}

export interface ShotMeta { called: number | null; pushOut: boolean }

export const opponent = (p: 0 | 1): 0 | 1 => (p === 0 ? 1 : 0);

export function initialState(ruleset: PoolRuleset, starter: 0 | 1 = 0): PoolState {
  return ruleset === 'eight' ? eightInitial(starter) : nineInitial(starter);
}

export function resolveShot(state: PoolState, record: ShotRecord, meta: ShotMeta): Resolution {
  return state.ruleset === 'eight' ? resolveEight(state, record, meta) : resolveNine(state, record, meta);
}

export const choosePushOut = choosePushOutNine;

/** Ids the current player is allowed to hit first. */
export function legalTargets(state: PoolState): number[] {
  const live = (id: number) => state.onTable[id];
  if (state.ruleset === 'nine') {
    for (let i = 1; i <= 9; i++) if (live(i)) return [i];
    return [];
  }
  const g = state.groups[state.current];
  const ids = (from: number, to: number) => { const r: number[] = []; for (let i = from; i <= to; i++) if (live(i)) r.push(i); return r; };
  if (state.open || g === null) return [...ids(1, 7), ...ids(9, 15)];
  const own = g === 'solids' ? ids(1, 7) : ids(9, 15);
  return own.length ? own : live(8) ? [8] : [];
}

/** Which ids are the shooter's group (8-ball) or still on the table (9-ball), for the HUD. */
export function remainingFor(state: PoolState, player: 0 | 1): number[] {
  if (state.ruleset === 'nine') { const r: number[] = []; for (let i = 1; i <= 9; i++) if (state.onTable[i]) r.push(i); return r; }
  const g = state.groups[player];
  if (g === null) return [];
  const r: number[] = [];
  const from = g === 'solids' ? 1 : 9;
  for (let i = from; i < from + 7; i++) if (state.onTable[i]) r.push(i);
  return r;
}

/** Called pocket needed: only for the 8-ball once the shooter's group is cleared. */
export function needsCall(state: PoolState): boolean {
  if (state.ruleset !== 'eight' || state.open) return false;
  const g = state.groups[state.current];
  if (g === null) return false;
  const from = g === 'solids' ? 1 : 9;
  for (let i = from; i < from + 7; i++) if (state.onTable[i]) return false;
  return state.onTable[8];
}

/** Apply the physical outcome (which balls are down) to the rules' view of the table. */
export function syncTable(state: PoolState, balls: readonly BallBody[]): void {
  for (const b of balls) state.onTable[b.id] = b.status === 'live';
}

export const cloneState = (s: PoolState): PoolState => ({ ...s, onTable: s.onTable.slice(), groups: [s.groups[0], s.groups[1]], fouls: [s.fouls[0], s.fouls[1]] });
