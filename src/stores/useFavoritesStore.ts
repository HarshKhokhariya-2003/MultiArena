import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { isGameId } from '../games/registry/gameSelectors';
import type { GameId } from '../games/registry/gameTypes';
import { isRecord, safeStorage } from '../services/persistence/storage';

export const MAX_RECENT = 8;
export const LIBRARY_STORAGE_KEY = 'multiarena.library';

type LibraryData = { favorites: GameId[]; recent: GameId[] };
type LibraryState = LibraryData & {
  toggleFavorite: (id: GameId) => void;
  markPlayed: (id: GameId) => void;
  clearRecent: () => void;
  reset: () => void;
};

const cleanIds = (v: unknown, max = Infinity): GameId[] =>
  Array.isArray(v) ? Array.from(new Set(v.filter(isGameId))).slice(0, max) : [];

export const useFavoritesStore = create<LibraryState>()(
  persist(
    set => ({
      favorites: [],
      recent: [],
      toggleFavorite: id =>
        set(s => ({ favorites: s.favorites.includes(id) ? s.favorites.filter(f => f !== id) : [...s.favorites, id] })),
      markPlayed: id => set(s => ({ recent: [id, ...s.recent.filter(r => r !== id)].slice(0, MAX_RECENT) })),
      clearRecent: () => set({ recent: [] }),
      reset: () => set({ favorites: [], recent: [] }),
    }),
    {
      name: LIBRARY_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s): LibraryData => ({ favorites: s.favorites, recent: s.recent }),
      migrate: persisted => persisted as LibraryData,
      merge: (persisted, current) => {
        const p = isRecord(persisted) ? persisted : {};
        return { ...current, favorites: cleanIds(p.favorites), recent: cleanIds(p.recent, MAX_RECENT) };
      },
    },
  ),
);

export const selectIsFavorite = (id: GameId) => (s: LibraryState) => s.favorites.includes(id);
