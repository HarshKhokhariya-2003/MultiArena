import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { isRecord, safeStorage } from '../services/persistence/storage';

export const TUTORIAL_KEY = 'multiarena.tutorials';

type TutorialData = { completed: Record<string, boolean> };
type TutorialState = TutorialData & {
  complete: (id: string) => void;
  isDone: (id: string) => boolean;
  reset: (id?: string) => void;
};

/** Which in-game tutorials have been finished or skipped, kept on this device. */
export const useTutorialStore = create<TutorialState>()(
  persist(
    (set, get) => ({
      completed: {},
      complete: id => set(s => (s.completed[id] ? s : { completed: { ...s.completed, [id]: true } })),
      isDone: id => get().completed[id] === true,
      reset: id => set(s => { if (!id) return { completed: {} }; const c = { ...s.completed }; delete c[id]; return { completed: c }; }),
    }),
    {
      name: TUTORIAL_KEY,
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s): TutorialData => ({ completed: s.completed }),
      migrate: p => p as TutorialData,
      merge: (persisted, current) => {
        const out: Record<string, boolean> = {};
        const raw = isRecord(persisted) && isRecord(persisted.completed) ? persisted.completed : {};
        for (const [k, v] of Object.entries(raw)) if (v === true) out[k] = true;
        return { ...current, completed: out };
      },
    },
  ),
);
