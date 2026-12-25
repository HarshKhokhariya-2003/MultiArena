import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { isQualitySetting, type QualitySetting } from '../games/shared/performance/GraphicsQuality';
import { isRecord, safeStorage } from '../services/persistence/storage';

export const SETTINGS_STORAGE_KEY = 'multiarena.settings';

type SettingsData = { sound: boolean; music: boolean; haptics: boolean; lowEffects: boolean; reduceMotion: boolean; graphicsQuality: QualitySetting };
type SettingsState = SettingsData & {
  setSetting: <K extends keyof SettingsData>(key: K, value: SettingsData[K]) => void;
};

const DEFAULTS: SettingsData = { sound: true, music: true, haptics: true, lowEffects: false, reduceMotion: false, graphicsQuality: 'auto' };
const BOOLEAN_KEYS = ['sound', 'music', 'haptics', 'lowEffects', 'reduceMotion'] as const;

export const useSettingsStore = create<SettingsState>()(
  persist(
    set => ({ ...DEFAULTS, setSetting: (key, value) => set({ [key]: value } as Partial<SettingsData>) }),
    {
      name: SETTINGS_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s): SettingsData => ({ sound: s.sound, music: s.music, haptics: s.haptics, lowEffects: s.lowEffects, reduceMotion: s.reduceMotion, graphicsQuality: s.graphicsQuality }),
      migrate: persisted => persisted as SettingsData,
      merge: (persisted, current) => {
        const p = isRecord(persisted) ? persisted : {};
        const next: SettingsData = { ...DEFAULTS };
        for (const k of BOOLEAN_KEYS) if (typeof p[k] === 'boolean') next[k] = p[k] as boolean;
        if (isQualitySetting(p.graphicsQuality)) next.graphicsQuality = p.graphicsQuality;
        return { ...current, ...next };
      },
    },
  ),
);
