import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { isRecord, safeStorage } from '../services/persistence/storage';

export const SPORTS_KEY = 'multiarena.sports';
export const SPORTS_SCHEMA_VERSION = 1;

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const str = (v: unknown): v is string => typeof v === 'string';

/** An unfinished Pool match, saved at a stable shot boundary (all balls at rest). */
export interface PoolSave {
  v: number;
  sig: string;
  ruleset: 'eight' | 'nine';
  balls: Array<{ id: number; x: number; y: number; status: 'live' | 'pocketed' }>;
  state: {
    current: 0 | 1; onTable: boolean[]; groups: [string | null, string | null]; open: boolean; breakPending: boolean; ballInHand: boolean;
    handZone: 'any' | 'head'; fouls: [number, number]; pushOutAvailable: boolean; pushOutChoicePending: boolean; shots: number;
  };
  scores: [number, number];
  round: number;
  starter: 0 | 1;
  stats: Record<string, number>;
  seed: number;
  savedAt: number;
}

/** An unfinished Mini Golf match, saved between strokes (ball at rest). */
export interface GolfSave {
  v: number;
  sig: string;
  courseId: string;
  holes: number[];
  holeIndex: number;
  current: 0 | 1;
  balls: Array<{ x: number; y: number }>;
  strokes: number[][];
  penalties: number[][];
  holed: boolean[];
  stats: Record<string, number>;
  simTime: number;
  savedAt: number;
}

export interface GolfProgress {
  /** Best total strokes per course (stroke play, any hole count) keyed by `${courseId}:${holeCount}`. */
  best: Record<string, number>;
  completed: Record<string, number>;
  /** Best strokes per hole keyed `${courseId}:${hole}`. */
  holeBest: Record<string, number>;
  unlocked: number;
}

export const emptyProgress = (): GolfProgress => ({ best: {}, completed: {}, holeBest: {}, unlocked: 8 });

type Data = { pool: PoolSave | null; golf: GolfSave | null; progress: GolfProgress };
type State = Data & {
  savePool: (s: PoolSave | null) => void;
  saveGolf: (s: GolfSave | null) => void;
  recordGolf: (courseId: string, holeCount: number, total: number, holeStrokes: Array<[number, number]>) => void;
  resetAll: () => void;
};

const numRecord = (v: unknown): v is Record<string, number> => isRecord(v) && Object.values(v).every(num);

export function parsePoolSave(raw: unknown): PoolSave | null {
  if (!isRecord(raw) || raw.v !== SPORTS_SCHEMA_VERSION || !str(raw.sig) || (raw.ruleset !== 'eight' && raw.ruleset !== 'nine')) return null;
  const n = raw.ruleset === 'eight' ? 16 : 10;
  if (!Array.isArray(raw.balls) || raw.balls.length !== n) return null;
  for (const b of raw.balls) if (!isRecord(b) || !num(b.id) || !num(b.x) || !num(b.y) || (b.status !== 'live' && b.status !== 'pocketed')) return null;
  const s = raw.state;
  if (!isRecord(s) || (s.current !== 0 && s.current !== 1) || !Array.isArray(s.onTable) || s.onTable.length !== 16 || !s.onTable.every(x => typeof x === 'boolean')) return null;
  if (!Array.isArray(s.groups) || s.groups.length !== 2 || !s.groups.every(g => g === null || g === 'solids' || g === 'stripes')) return null;
  if (!Array.isArray(s.fouls) || s.fouls.length !== 2 || !s.fouls.every(num)) return null;
  if (typeof s.open !== 'boolean' || typeof s.breakPending !== 'boolean' || typeof s.ballInHand !== 'boolean' || typeof s.pushOutAvailable !== 'boolean' || typeof s.pushOutChoicePending !== 'boolean') return null;
  if (s.handZone !== 'any' && s.handZone !== 'head') return null;
  if (!Array.isArray(raw.scores) || raw.scores.length !== 2 || !raw.scores.every(num)) return null;
  if (!num(raw.round) || (raw.starter !== 0 && raw.starter !== 1) || !numRecord(raw.stats) || !num(raw.seed)) return null;
  return raw as unknown as PoolSave;
}

export function parseGolfSave(raw: unknown): GolfSave | null {
  if (!isRecord(raw) || raw.v !== SPORTS_SCHEMA_VERSION || !str(raw.sig) || !str(raw.courseId)) return null;
  if (!Array.isArray(raw.holes) || raw.holes.length === 0 || raw.holes.length > 6 || !raw.holes.every(num)) return null;
  if (!num(raw.holeIndex) || raw.holeIndex < 0 || raw.holeIndex >= raw.holes.length) return null;
  if (raw.current !== 0 && raw.current !== 1) return null;
  if (!Array.isArray(raw.balls) || raw.balls.length !== 2 || !raw.balls.every(b => isRecord(b) && num(b.x) && num(b.y))) return null;
  for (const k of ['strokes', 'penalties'] as const) { const a = raw[k]; if (!Array.isArray(a) || a.length !== 2 || !a.every(r => Array.isArray(r) && r.length <= 6 && r.every(num))) return null; }
  if (!Array.isArray(raw.holed) || raw.holed.length !== 2 || !raw.holed.every(h => typeof h === 'boolean')) return null;
  if (!numRecord(raw.stats) || !num(raw.simTime)) return null;
  return raw as unknown as GolfSave;
}

export function parseProgress(raw: unknown): GolfProgress {
  const out = emptyProgress();
  if (!isRecord(raw)) return out;
  if (numRecord(raw.best)) out.best = raw.best;
  if (numRecord(raw.completed)) out.completed = raw.completed;
  if (numRecord(raw.holeBest)) out.holeBest = raw.holeBest;
  return out;
}

export const useSportsStore = create<State>()(
  persist(
    set => ({
      pool: null, golf: null, progress: emptyProgress(),
      savePool: s => set({ pool: s }),
      saveGolf: s => set({ golf: s }),
      recordGolf: (courseId, holeCount, total, holeStrokes) => set(st => {
        const p: GolfProgress = { best: { ...st.progress.best }, completed: { ...st.progress.completed }, holeBest: { ...st.progress.holeBest }, unlocked: st.progress.unlocked };
        const k = `${courseId}:${holeCount}`;
        if (p.best[k] === undefined || total < p.best[k]) p.best[k] = total;
        p.completed[courseId] = (p.completed[courseId] ?? 0) + 1;
        for (const [hole, strokes] of holeStrokes) { const hk = `${courseId}:${hole}`; if (p.holeBest[hk] === undefined || strokes < p.holeBest[hk]) p.holeBest[hk] = strokes; }
        return { progress: p };
      }),
      resetAll: () => set({ pool: null, golf: null, progress: emptyProgress() }),
    }),
    {
      name: SPORTS_KEY,
      version: SPORTS_SCHEMA_VERSION,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s): Data => ({ pool: s.pool, golf: s.golf, progress: s.progress }),
      migrate: () => ({ pool: null, golf: null, progress: emptyProgress() }),
      merge: (persisted, current) => {
        const p = isRecord(persisted) ? persisted : {};
        return { ...current, pool: parsePoolSave(p.pool), golf: parseGolfSave(p.golf), progress: parseProgress(p.progress) };
      },
    },
  ),
);
