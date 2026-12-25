import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { isGameId } from '../games/registry/gameSelectors';
import type { Difficulty, GameId, GameMode, MatchOptions, MatchSummary } from '../games/registry/gameTypes';
import { isRecord, safeStorage } from '../services/persistence/storage';

export const MATCH_HISTORY_KEY = 'multiarena.matchHistory';
export const MAX_HISTORY = 40;

export type MatchRecord = {
  id: string;
  gameId: GameId;
  mode: GameMode;
  difficulty: Difficulty;
  options: MatchOptions;
  playerNames: readonly [string, string];
  summary: MatchSummary;
  playedAt: number;
};

type HistoryState = {
  matches: MatchRecord[];
  /** The match that just ended, for the result screen. Not persisted. */
  last: MatchRecord | null;
  record: (m: Omit<MatchRecord, 'id' | 'playedAt'> & { playedAt?: number }) => MatchRecord;
  clear: () => void;
};

let seq = 0;

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isPair = (v: unknown): v is [number, number] => Array.isArray(v) && v.length === 2 && v.every(isNum);

/** Drops anything malformed from storage instead of crashing on it. */
export function cleanRecord(v: unknown): MatchRecord | null {
  if (!isRecord(v) || typeof v.id !== 'string' || !isGameId(v.gameId) || !isNum(v.playedAt)) return null;
  const s = v.summary;
  if (!isRecord(s) || !isPair(s.scores) || !isPair(s.roundsWon) || !isNum(s.durationSec) || !isNum(s.roundCount)) return null;
  if (s.winner !== 'p1' && s.winner !== 'p2' && s.winner !== 'draw') return null;
  const names = v.playerNames;
  if (!Array.isArray(names) || names.length !== 2 || names.some(n => typeof n !== 'string')) return null;
  return v as unknown as MatchRecord;
}

export const useMatchHistoryStore = create<HistoryState>()(
  persist(
    set => ({
      matches: [],
      last: null,
      record: m => {
        const rec: MatchRecord = { ...m, id: `m${Date.now().toString(36)}${(seq++).toString(36)}`, playedAt: m.playedAt ?? Date.now() };
        set(s => ({ matches: [rec, ...s.matches].slice(0, MAX_HISTORY), last: rec }));
        return rec;
      },
      clear: () => set({ matches: [], last: null }),
    }),
    {
      name: MATCH_HISTORY_KEY,
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      partialize: s => ({ matches: s.matches }),
      merge: (persisted, current) => {
        const p = isRecord(persisted) ? persisted : {};
        const list = Array.isArray(p.matches) ? p.matches.map(cleanRecord).filter((r): r is MatchRecord => r !== null) : [];
        return { ...current, matches: list.slice(0, MAX_HISTORY) };
      },
    },
  ),
);
