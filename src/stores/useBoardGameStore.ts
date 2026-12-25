import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { isRecord, safeStorage } from '../services/persistence/storage';
import type { CompactMove } from '../games/shared/turnBased/BoardMoveHistory';
import type { PlayerNo, WinningCombination } from '../games/shared/turnBased/BoardTypes';

export const BOARD_GAME_KEY = 'multiarena.boardgames';
export const SAVE_SCHEMA_VERSION = 1;

/** An unfinished match, stored as moves (not boards) so it can be re-validated by replaying it. */
export type SavedMatch = {
  v: number;
  gameId: string;
  /** Identifies the settings the match was started with; a save is only offered to the same settings. */
  sig: string;
  round: number;
  starter: PlayerNo;
  roundsWon: [number, number];
  draws: number;
  moves: CompactMove[];
  /** Seconds of the current turn already used. */
  turnUsed: number;
  stats: Record<string, number>;
  savedAt: number;
};

export type ReplayRound = { starter: PlayerNo; moves: CompactMove[]; winner: PlayerNo | 0; combos: WinningCombination[]; reason: string };
export type ReplayRecord = {
  gameId: string;
  width: number; height: number; winLength: number; exact: boolean; gravity: boolean;
  theme: string; style: string;
  names: [string, string];
  rounds: ReplayRound[];
  finishedAt: number;
};

type Data = { saves: Record<string, SavedMatch>; replays: Record<string, ReplayRecord> };
type State = Data & {
  save: (m: SavedMatch) => void;
  clearSave: (gameId: string) => void;
  getSave: (gameId: string) => SavedMatch | null;
  setReplay: (r: ReplayRecord) => void;
  getReplay: (gameId: string) => ReplayRecord | null;
  resetAll: () => void;
};

const isCompactList = (v: unknown): v is CompactMove[] =>
  Array.isArray(v) && v.length <= 600 && v.every(m => Array.isArray(m) && m.length === 5 && m.every(x => typeof x === 'number' && Number.isFinite(x)));

/** Local persistence for strategy games: the unfinished match per game, and the last completed match for review. */
export const useBoardGameStore = create<State>()(
  persist(
    (set, get) => ({
      saves: {},
      replays: {},
      save: m => set(s => ({ saves: { ...s.saves, [m.gameId]: m } })),
      clearSave: gameId => set(s => { if (!s.saves[gameId]) return s; const x = { ...s.saves }; delete x[gameId]; return { saves: x }; }),
      getSave: gameId => get().saves[gameId] ?? null,
      setReplay: r => set(s => ({ replays: { ...s.replays, [r.gameId]: r } })),
      getReplay: gameId => get().replays[gameId] ?? null,
      resetAll: () => set({ saves: {}, replays: {} }),
    }),
    {
      name: BOARD_GAME_KEY,
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s): Data => ({ saves: s.saves, replays: s.replays }),
      migrate: p => p as Data,
      merge: (persisted, current) => {
        const saves: Record<string, SavedMatch> = {};
        const replays: Record<string, ReplayRecord> = {};
        if (isRecord(persisted)) {
          if (isRecord(persisted.saves)) {
            for (const [k, v] of Object.entries(persisted.saves)) {
              if (isRecord(v) && v.v === SAVE_SCHEMA_VERSION && typeof v.sig === 'string' && isCompactList(v.moves)) saves[k] = v as unknown as SavedMatch;
            }
          }
          if (isRecord(persisted.replays)) {
            for (const [k, v] of Object.entries(persisted.replays)) {
              if (isRecord(v) && Array.isArray(v.rounds) && v.rounds.every(r => isRecord(r) && isCompactList(r.moves))) replays[k] = v as unknown as ReplayRecord;
            }
          }
        }
        return { ...current, saves, replays };
      },
    },
  ),
);
