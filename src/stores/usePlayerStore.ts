import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { isDifficulty } from '../games/registry/gameSelectors';
import type { Difficulty } from '../games/registry/gameTypes';
import { isRecord, safeStorage } from '../services/persistence/storage';
import { parsePlayerConfig, type PlayerConfig } from '../utils/playerConfig';

export const PLAYER_STORAGE_KEY = 'multiarena.players';

export const DEFAULT_P1: PlayerConfig = { name: 'Player 1', avatar: 'fox', color: 'coral' };
export const DEFAULT_P2: PlayerConfig = { name: 'Player 2', avatar: 'owl', color: 'blue' };

type PlayerData = { player1: PlayerConfig; player2: PlayerConfig; coins: number; difficulty: Difficulty };
type PlayerState = PlayerData & {
  savePlayers: (p1: PlayerConfig, p2: PlayerConfig) => void;
  updateProfile: (p: PlayerConfig) => void;
  setDifficulty: (d: Difficulty) => void;
  addCoins: (n: number) => void;
};

export const usePlayerStore = create<PlayerState>()(
  persist(
    set => ({
      player1: DEFAULT_P1,
      player2: DEFAULT_P2,
      coins: 100,
      difficulty: 'medium',
      savePlayers: (player1, player2) => set({ player1, player2 }),
      updateProfile: player1 => set({ player1 }),
      setDifficulty: difficulty => set({ difficulty }),
      addCoins: n => set(s => ({ coins: Math.max(0, s.coins + Math.trunc(n)) })),
    }),
    {
      name: PLAYER_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s): PlayerData => ({ player1: s.player1, player2: s.player2, coins: s.coins, difficulty: s.difficulty }),
      migrate: persisted => persisted as PlayerData,
      merge: (persisted, current) => {
        const p = isRecord(persisted) ? persisted : {};
        return {
          ...current,
          player1: parsePlayerConfig(p.player1, DEFAULT_P1),
          player2: parsePlayerConfig(p.player2, DEFAULT_P2),
          coins: typeof p.coins === 'number' && Number.isFinite(p.coins) && p.coins >= 0 ? Math.floor(p.coins) : current.coins,
          difficulty: isDifficulty(p.difficulty) ? p.difficulty : current.difficulty,
        };
      },
    },
  ),
);
