import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { isRecord, safeStorage } from '../services/persistence/storage';

export const RACING_RECORDS_KEY = 'multiarena.racingRecords';

/** Personal best lap per track, in milliseconds, with the car that set it. */
export type LapRecord = { ms: number; car: string };
type RecordsData = { best: Record<string, LapRecord> };
type RecordsState = RecordsData & {
  /** Store a lap if it beats the current best. Returns true when it is a new personal record. */
  submit: (trackId: string, ms: number, car: string) => boolean;
  reset: () => void;
};

export const useRacingRecordsStore = create<RecordsState>()(
  persist(
    (set, get) => ({
      best: {},
      submit: (trackId, ms, car) => {
        if (!Number.isFinite(ms) || ms <= 0) return false;
        const cur = get().best[trackId];
        if (cur && cur.ms <= ms) return false;
        set(s => ({ best: { ...s.best, [trackId]: { ms: Math.round(ms), car } } }));
        return true;
      },
      reset: () => set({ best: {} }),
    }),
    {
      name: RACING_RECORDS_KEY,
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s): RecordsData => ({ best: s.best }),
      migrate: p => p as RecordsData,
      merge: (persisted, current) => {
        const out: Record<string, LapRecord> = {};
        const raw = isRecord(persisted) && isRecord(persisted.best) ? persisted.best : {};
        for (const [k, v] of Object.entries(raw)) if (isRecord(v) && typeof v.ms === 'number' && v.ms > 0 && typeof v.car === 'string') out[k] = { ms: v.ms, car: v.car };
        return { ...current, best: out };
      },
    },
  ),
);
