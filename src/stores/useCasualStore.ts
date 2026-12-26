import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { isRecord, safeStorage } from '../services/persistence/storage';

export const CASUAL_KEY = 'multiarena.casual';
export const CASUAL_SCHEMA_VERSION = 1;
/** Longest list kept per history key (reaction times, for example), newest last. */
export const HIST_CAP = 200;

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const numRecord = (v: unknown): v is Record<string, number> => isRecord(v) && Object.values(v).every(num);

/**
 * Persisted data for Memory Match, Rock Paper Scissors and Quick Tap. Deliberately generic so each game owns its own
 * format and validates it on restore:
 *  - saves:    one unfinished match per game (`memory`, `rps`), JSON, saved only at stable boundaries; `null` when none.
 *  - records:  personal bests, keyed `<game>.<mode>.<config>.<metric>`. Lower-is-better or higher-is-better is the caller's choice.
 *  - progress: monotonic counters (highest unlocked level, stars, completions).
 *  - hist:     capped number lists (valid reaction times in ms), newest last.
 */
export type CasualData = {
  saves: Record<string, unknown>;
  records: Record<string, number>;
  progress: Record<string, number>;
  hist: Record<string, number[]>;
};
type State = CasualData & {
  setSave: (key: string, value: unknown) => void;
  /** Stores the value if it beats the stored one; returns true when it is a new personal record. */
  setRecord: (key: string, value: number, lowerIsBetter: boolean) => boolean;
  /** Raises a progress counter (never lowers it). */
  raiseProgress: (key: string, value: number) => void;
  addProgress: (key: string, by: number) => void;
  pushHist: (key: string, value: number) => void;
  resetAll: () => void;
};

export const emptyCasual = (): CasualData => ({ saves: {}, records: {}, progress: {}, hist: {} });

export function parseCasual(raw: unknown): CasualData {
  const out = emptyCasual();
  if (!isRecord(raw)) return out;
  if (isRecord(raw.saves)) out.saves = raw.saves;
  if (numRecord(raw.records)) out.records = raw.records;
  if (numRecord(raw.progress)) out.progress = raw.progress;
  if (isRecord(raw.hist)) for (const [k, v] of Object.entries(raw.hist)) if (Array.isArray(v) && v.every(num)) out.hist[k] = v.slice(-HIST_CAP);
  return out;
}

export const useCasualStore = create<State>()(
  persist(
    (set, get) => ({
      ...emptyCasual(),
      setSave: (key, value) => set(st => { const saves = { ...st.saves }; if (value === null || value === undefined) delete saves[key]; else saves[key] = value; return { saves }; }),
      setRecord: (key, value, lowerIsBetter) => {
        if (!Number.isFinite(value)) return false;
        const cur = get().records[key];
        const better = cur === undefined || (lowerIsBetter ? value < cur : value > cur);
        if (better) set(st => ({ records: { ...st.records, [key]: value } }));
        return better;
      },
      raiseProgress: (key, value) => set(st => (value > (st.progress[key] ?? 0) ? { progress: { ...st.progress, [key]: value } } : st)),
      addProgress: (key, by) => set(st => ({ progress: { ...st.progress, [key]: (st.progress[key] ?? 0) + by } })),
      pushHist: (key, value) => set(st => ({ hist: { ...st.hist, [key]: [...(st.hist[key] ?? []), value].slice(-HIST_CAP) } })),
      resetAll: () => set(emptyCasual()),
    }),
    {
      name: CASUAL_KEY,
      version: CASUAL_SCHEMA_VERSION,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s): CasualData => ({ saves: s.saves, records: s.records, progress: s.progress, hist: s.hist }),
      migrate: () => emptyCasual(),
      merge: (persisted, current) => ({ ...current, ...parseCasual(persisted) }),
    },
  ),
);
