export type GameStatus =
  | 'idle' | 'loading' | 'ready' | 'countdown' | 'playing' | 'paused'
  | 'roundOver' | 'finished' | 'error' | 'disposed';

const T: Record<GameStatus, readonly GameStatus[]> = {
  idle: ['loading', 'disposed'],
  loading: ['ready', 'error', 'disposed'],
  ready: ['countdown', 'disposed'],
  countdown: ['playing', 'paused', 'error', 'disposed'],
  playing: ['paused', 'roundOver', 'finished', 'countdown', 'error', 'disposed'],
  paused: ['playing', 'countdown', 'disposed'],
  roundOver: ['countdown', 'finished', 'disposed'],
  finished: ['countdown', 'disposed'],
  error: ['loading', 'disposed'],
  disposed: [],
};

export const canTransition = (from: GameStatus, to: GameStatus): boolean => T[from].includes(to);

export class InvalidTransitionError extends Error {
  constructor(readonly from: GameStatus, readonly to: GameStatus) {
    super(`Invalid game status transition: ${from} -> ${to}`);
    this.name = 'InvalidTransitionError';
  }
}

export function assertTransition(from: GameStatus, to: GameStatus): void {
  if (!canTransition(from, to)) throw new InvalidTransitionError(from, to);
}

/** Statuses in which the simulation is advancing and player input is accepted. */
export const isActive = (s: GameStatus): boolean => s === 'playing';
export const isTerminal = (s: GameStatus): boolean => s === 'finished' || s === 'disposed';
