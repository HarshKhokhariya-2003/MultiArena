import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { isRecord, safeStorage } from '../services/persistence/storage';

export const STRATEGY_KEY = 'multiarena.strategy';
export const STRATEGY_SCHEMA_VERSION = 1;

/** An unfinished Chess or Checkers match: the start and the moves (not boards), so it is re-validated by replaying it. */
export type StrategySave = {
  v: number;
  gameId: 'chess' | 'checkers';
  /** Settings the match was started with: it is only offered back to the same settings. */
  sig: string;
  /** Chess: start FEN. Checkers: variant name. */
  start: string;
  moves: string[];
  /** Milliseconds left per side at save time (index 0 = first side). Empty when unlimited. */
  clocks: number[];
  /** Player-side the human plays (chess: 'w'|'b'). */
  side: string;
  stats: Record<string, number>;
  savedAt: number;
};

type Data = { saves: Partial<Record<'chess' | 'checkers', StrategySave>>; tutorials: Record<string, number> };
type State = Data & {
  save: (s: StrategySave) => void;
  clear: (g: 'chess' | 'checkers') => void;
  get: (g: 'chess' | 'checkers') => StrategySave | null;
  resetAll: () => void;
};

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
export function parseSave(raw: unknown, gameId: 'chess' | 'checkers'): StrategySave | null {
  if (!isRecord(raw) || raw.v !== STRATEGY_SCHEMA_VERSION || raw.gameId !== gameId) return null;
  if (typeof raw.sig !== 'string' || typeof raw.start !== 'string' || typeof raw.side !== 'string') return null;
  if (!Array.isArray(raw.moves) || raw.moves.length > 1500 || !raw.moves.every(m => typeof m === 'string' && m.length < 120)) return null;
  if (!Array.isArray(raw.clocks) || raw.clocks.length > 2 || !raw.clocks.every(num)) return null;
  if (!isRecord(raw.stats) || !Object.values(raw.stats).every(num)) return null;
  return { v: raw.v, gameId, sig: raw.sig, start: raw.start, moves: raw.moves as string[], clocks: raw.clocks as number[], side: raw.side, stats: raw.stats as Record<string, number>, savedAt: num(raw.savedAt) ? raw.savedAt : 0 };
}

export const useStrategyStore = create<State>()(
  persist(
    (set, get) => ({
      saves: {},
      tutorials: {},
      save: s => set(st => ({ saves: { ...st.saves, [s.gameId]: s } })),
      clear: g => set(st => { if (!st.saves[g]) return st; const x = { ...st.saves }; delete x[g]; return { saves: x }; }),
      get: g => get().saves[g] ?? null,
      resetAll: () => set({ saves: {}, tutorials: {} }),
    }),
    {
      name: STRATEGY_KEY,
      version: STRATEGY_SCHEMA_VERSION,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s): Data => ({ saves: s.saves, tutorials: s.tutorials }),
      migrate: () => ({ saves: {}, tutorials: {} }),
      merge: (persisted, current) => {
        const saves: Data['saves'] = {};
        if (isRecord(persisted) && isRecord(persisted.saves)) {
          for (const g of ['chess', 'checkers'] as const) { const p = parseSave(persisted.saves[g], g); if (p) saves[g] = p; }
        }
        return { ...current, saves };
      },
    },
  ),
);
