import { useEffect, useState, useSyncExternalStore } from 'react';
import { createDefaultHaptics, createEventAudio, GameFeedback, DEFAULT_COOLDOWNS } from '../audio/GameAudioEvents';
import { getSoundEngine } from '../audio/SoundEngine';
import { GameSession } from '../core/GameSession';
import type { GameConfiguration, GameModule, SessionSnapshot } from '../core/GameTypes';
import { useSettingsStore } from '../../../stores/useSettingsStore';

const IDLE: SessionSnapshot = { id: '', status: 'idle', scores: [0, 0], round: 1, roundsWon: [0, 0], timeLeft: null, countdown: null, elapsed: 0, overtime: false };
const NOOP_SUB = () => () => undefined;

/**
 * Creates a session for the lifetime of the component and disposes it on unmount. The session is built inside the
 * effect so React StrictMode's mount/unmount/mount cycle never reuses a disposed session.
 */
export function useGameSession<S, A, E, C extends GameConfiguration>(
  module: GameModule<S, A, E, C>,
  config: C,
  autoStart = true,
): { session: GameSession<S, A, E, C> | null; snapshot: SessionSnapshot } {
  const [session, setSession] = useState<GameSession<S, A, E, C> | null>(null);

  useEffect(() => {
    const engine = getSoundEngine();
    const feedback = new GameFeedback(
      () => {
        const s = useSettingsStore.getState();
        return { sound: s.sound, haptics: s.haptics };
      },
      createEventAudio(engine),
      createDefaultHaptics(),
      undefined,
      DEFAULT_COOLDOWNS,
      { play: (id, volume) => engine.play(id, volume), loop: (id, volume) => engine.loop(id, volume), suspend: () => engine.suspend(), resume: () => engine.resume() },
    );
    const created = new GameSession<S, A, E, C>({ module, config, feedback });
    created.load();
    if (autoStart) created.start();
    setSession(created);
    return () => {
      created.dispose();
      setSession(null);
    };
  }, [module, config, autoStart]);

  const snapshot = useSyncExternalStore(
    session ? session.subscribe.bind(session) : NOOP_SUB,
    session ? session.getSnapshot : () => IDLE,
    () => IDLE,
  );
  return { session, snapshot };
}
