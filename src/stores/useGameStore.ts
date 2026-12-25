import { create } from 'zustand';
import type { Difficulty, GameId, GameMode, MatchOptions } from '../games/registry/gameTypes';
import type { PlayerConfig } from '../utils/playerConfig';

/** The match about to be played. Deliberately NOT persisted and never holds per-frame gameplay state. */
export type PendingMatch = {
  gameId: GameId;
  mode: GameMode;
  difficulty: Difficulty;
  options: MatchOptions;
  player1: PlayerConfig;
  player2: PlayerConfig;
};

type GameState = {
  pending: PendingMatch | null;
  setPending: (m: PendingMatch) => void;
  clearPending: () => void;
};

export const useGameStore = create<GameState>(set => ({
  pending: null,
  setPending: pending => set({ pending }),
  clearPending: () => set({ pending: null }),
}));
