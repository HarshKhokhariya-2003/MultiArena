/** Stats on the 1..10 scale used by every roster. They are converted into real gameplay numbers by each game. */
export type CharacterStats = { speed: number; attack: number; defense: number; stamina: number };

export type RosterCharacter = {
  id: string;
  name: string;
  description: string;
  stats: CharacterStats;
  /** Main and accent colours, used for the thumbnail and the character itself. */
  primary: string;
  secondary: string;
};

export type RosterArena = {
  id: string;
  name: string;
  description: string;
  /** One plain sentence about how this arena changes the physics, shown before the match. */
  physics: string;
};

export type GameRoster = {
  kind: 'spinner' | 'sumo' | 'sword' | 'snake' | 'car' | 'football' | 'basketball' | 'tictactoe' | 'connect4' | 'gomoku';
  characters: readonly RosterCharacter[];
  arenas: readonly RosterArena[];
  /** Singular label for the thing being picked ("Spinner", "Wrestler", "Fighter"). */
  noun: string;
  /** One choice for both players (board games: piece style), so only a single picker is shown. */
  shared?: boolean;
  /** Hide the four stat bars (cosmetic-only rosters such as snake skins). Default: shown. */
  showStats?: boolean;
  /** Per-stat label overrides, for rosters whose four numbers are not attack/defense/stamina (cars: acceleration, handling, braking). */
  statLabels?: Partial<Record<keyof CharacterStats, string>>;
};

export const ROSTER_KEYS = { p1: 'p1Character', p2: 'p2Character', arena: 'arena' } as const;

export const isRosterId = (list: readonly { id: string }[], id: unknown): id is string => typeof id === 'string' && list.some(x => x.id === id);

export function findCharacter<T extends { id: string }>(list: readonly T[], id: unknown, fallback: T): T {
  return list.find(c => c.id === id) ?? fallback;
}

/** A roster is balanced enough to ship only if no character is best (or worst) in every stat and none dominates another. */
export function dominates(a: CharacterStats, b: CharacterStats): boolean {
  const keys: (keyof CharacterStats)[] = ['speed', 'attack', 'defense', 'stamina'];
  return keys.every(k => a[k] >= b[k]) && keys.some(k => a[k] > b[k]);
}

export const statTotal = (s: CharacterStats): number => s.speed + s.attack + s.defense + s.stamina;

/** What the arena picker calls its subject for each roster kind. */
export const arenaNoun = (kind: GameRoster['kind']): string => (kind === 'car' ? 'track' : kind === 'football' ? 'stadium' : kind === 'basketball' ? 'court' : kind === 'tictactoe' || kind === 'connect4' || kind === 'gomoku' ? 'theme' : 'arena');
export const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
