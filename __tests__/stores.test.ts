import AsyncStorage from '@react-native-async-storage/async-storage';
import { LIBRARY_STORAGE_KEY, MAX_RECENT, useFavoritesStore } from '../src/stores/useFavoritesStore';
import { DEFAULT_P1, PLAYER_STORAGE_KEY, usePlayerStore } from '../src/stores/usePlayerStore';
import { SETTINGS_STORAGE_KEY, useSettingsStore } from '../src/stores/useSettingsStore';
import { GAME_IDS } from '../src/games/registry/gameTypes';

const mem = (AsyncStorage as unknown as { __store: Map<string, string> }).__store;
const flush = () => new Promise<void>(r => setImmediate(r));
const envelope = (state: unknown, version = 1) => JSON.stringify({ state, version });

beforeEach(async () => {
  mem.clear();
  useFavoritesStore.setState({ favorites: [], recent: [] });
  usePlayerStore.setState({ player1: DEFAULT_P1, coins: 100, difficulty: 'medium' });
  await flush();
});

describe('favorites & recent', () => {
  it('toggles favorites', () => {
    useFavoritesStore.getState().toggleFavorite('chess');
    expect(useFavoritesStore.getState().favorites).toEqual(['chess']);
    useFavoritesStore.getState().toggleFavorite('chess');
    expect(useFavoritesStore.getState().favorites).toEqual([]);
  });

  it('keeps recent most-recent-first, deduplicated and capped', () => {
    const s = useFavoritesStore.getState();
    GAME_IDS.slice(0, 12).forEach(id => s.markPlayed(id));
    s.markPlayed(GAME_IDS[5]);
    const { recent } = useFavoritesStore.getState();
    expect(recent[0]).toBe(GAME_IDS[5]);
    expect(recent).toHaveLength(MAX_RECENT);
    expect(new Set(recent).size).toBe(MAX_RECENT);
  });

  it('persists favorites and restores them after a restart (rehydrate)', async () => {
    useFavoritesStore.getState().toggleFavorite('pool');
    useFavoritesStore.getState().markPlayed('pingPong');
    await flush();
    const snapshot = mem.get(LIBRARY_STORAGE_KEY);
    expect(snapshot).toBeDefined();

    useFavoritesStore.setState({ favorites: [], recent: [] }); // simulate fresh process
    await flush();
    mem.set(LIBRARY_STORAGE_KEY, snapshot as string);
    await useFavoritesStore.persist.rehydrate();
    expect(useFavoritesStore.getState().favorites).toEqual(['pool']);
    expect(useFavoritesStore.getState().recent).toEqual(['pingPong']);
  });

  it('drops invalid stored ids and survives wrong shapes', async () => {
    mem.set(LIBRARY_STORAGE_KEY, envelope({ favorites: ['pingPong', 'bogus', 5, 'pingPong'], recent: 'x' }));
    await useFavoritesStore.persist.rehydrate();
    expect(useFavoritesStore.getState().favorites).toEqual(['pingPong']);
    expect(useFavoritesStore.getState().recent).toEqual([]);
  });

  it('survives corrupt JSON in storage', async () => {
    mem.set(LIBRARY_STORAGE_KEY, '{not json');
    await expect(useFavoritesStore.persist.rehydrate()).resolves.not.toThrow();
    expect(Array.isArray(useFavoritesStore.getState().favorites)).toBe(true);
  });

  it('survives storage that throws', async () => {
    (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error('disk'));
    await expect(useFavoritesStore.persist.rehydrate()).resolves.not.toThrow();
  });
});

describe('player store', () => {
  it('persists and restores valid preferences', async () => {
    usePlayerStore.getState().updateProfile({ name: 'Zed', avatar: 'cat', color: 'gold' });
    usePlayerStore.getState().setDifficulty('hard');
    await flush();
    const snapshot = mem.get(PLAYER_STORAGE_KEY) as string;
    usePlayerStore.setState({ player1: DEFAULT_P1, difficulty: 'easy' });
    await flush();
    mem.set(PLAYER_STORAGE_KEY, snapshot);
    await usePlayerStore.persist.rehydrate();
    expect(usePlayerStore.getState().player1).toEqual({ name: 'Zed', avatar: 'cat', color: 'gold' });
    expect(usePlayerStore.getState().difficulty).toBe('hard');
  });

  it('repairs invalid stored values', async () => {
    mem.set(PLAYER_STORAGE_KEY, envelope({ player1: { name: '', avatar: 'x', color: 'y' }, coins: -5, difficulty: 'nightmare' }));
    await usePlayerStore.persist.rehydrate();
    const s = usePlayerStore.getState();
    expect(s.player1).toEqual(DEFAULT_P1);
    expect(s.coins).toBe(100);
    expect(s.difficulty).toBe('medium');
  });
});

describe('settings store', () => {
  it('only accepts booleans from storage', async () => {
    mem.set(SETTINGS_STORAGE_KEY, envelope({ sound: false, music: 'yes', haptics: 0 }));
    await useSettingsStore.persist.rehydrate();
    const s = useSettingsStore.getState();
    expect(s.sound).toBe(false);
    expect(s.music).toBe(true);
    expect(s.haptics).toBe(true);
  });
});
