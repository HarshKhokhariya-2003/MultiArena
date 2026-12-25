import { useEffect } from 'react';
import { AppState, BackHandler } from 'react-native';
import type { GameSession } from '../core/GameSession';

/**
 * Pauses on backgrounding (never auto-resumes: the player gets the pause menu) and maps the Android back button
 * to pause / resume while a match is active. Outside an active match back behaves normally.
 */
export function useGameLifecycle(session: GameSession<any, any, any, any> | null): void {
  useEffect(() => {
    if (!session) return undefined;
    const appSub = AppState.addEventListener('change', next => {
      if (next !== 'active') session.pause();
    });
    const backSub = BackHandler.addEventListener('hardwareBackPress', () => {
      const s = session.status;
      if (s === 'playing' || s === 'countdown') return session.pause();
      if (s === 'paused') return session.resume();
      return false;
    });
    return () => {
      appSub.remove();
      backSub.remove();
    };
  }, [session]);
}
