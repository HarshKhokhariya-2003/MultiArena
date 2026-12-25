import AsyncStorage from '@react-native-async-storage/async-storage';
import type { StateStorage } from 'zustand/middleware';

/** AsyncStorage adapter that never throws: persistence failures degrade to in-memory state. */
export const safeStorage: StateStorage = {
  getItem: async name => {
    try {
      return await AsyncStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: async (name, value) => {
    try {
      await AsyncStorage.setItem(name, value);
    } catch {
      /* ignore: state remains in memory */
    }
  },
  removeItem: async name => {
    try {
      await AsyncStorage.removeItem(name);
    } catch {
      /* ignore */
    }
  },
};

export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
