import type { GameFeedbackEvent } from '../core/GameTypes';
import { SOUND_COOLDOWN_MS, type SoundId } from './SoundIds';
import type { SoundEngine } from './SoundEngine';

export type FeedbackSettings = { sound: boolean; haptics: boolean };
export type AudioPlayer = { play: (event: GameFeedbackEvent) => void };
export type HapticPlayer = { play: (event: GameFeedbackEvent) => void; pulse?: (strength: 'light' | 'medium' | 'heavy') => void };
/** Direct sound playback (specific effects with a volume), plus pause/resume of the audio output. */
export type LoopHandle = (() => void) & { setGain?: (gain: number) => void; setRate?: (rate: number) => void };
export type SoundPlayer = { play: (id: SoundId, volume?: number) => void; loop?: (id: SoundId, volume?: number) => LoopHandle; suspend?: () => void; resume?: () => void };

const HAPTIC_PULSE = { light: 'impactLight', medium: 'impactMedium', heavy: 'impactHeavy' } as const;
/** Minimum gap between direct haptic pulses (ms). */
export const HAPTIC_COOLDOWN_MS = 45;

/** Minimum gap between two identical events (ms). Rapid collisions would otherwise machine-gun the speaker. */
export const DEFAULT_COOLDOWNS: Record<GameFeedbackEvent, number> = {
  buttonPress: 60, collision: 90, score: 150, roundStart: 300, countdownTick: 250, roundEnd: 300, win: 500, lose: 500, draw: 500,
};

const HAPTIC_KIND: Record<GameFeedbackEvent, 'impactLight' | 'impactMedium' | 'impactHeavy' | 'notificationSuccess' | 'notificationWarning' | null> = {
  buttonPress: 'impactLight', collision: 'impactLight', score: 'impactMedium', roundStart: null, countdownTick: 'impactLight',
  roundEnd: 'impactMedium', win: 'notificationSuccess', lose: 'notificationWarning', draw: 'impactMedium',
};

/** Haptics via react-native-haptic-feedback, loaded lazily and failure-tolerant (tests, unsupported devices). */
export function createDefaultHaptics(): HapticPlayer {
  return {
    pulse: strength => {
      try {
        const mod = require('react-native-haptic-feedback');
        (mod.default ?? mod).trigger(HAPTIC_PULSE[strength], { enableVibrateFallback: true, ignoreAndroidSystemSettings: false });
      } catch {
        /* haptics are optional */
      }
    },
    play: event => {
      const kind = HAPTIC_KIND[event];
      if (!kind) return;
      try {
        const mod = require('react-native-haptic-feedback');
        const api = mod.default ?? mod;
        api.trigger(kind, { enableVibrateFallback: true, ignoreAndroidSystemSettings: false });
      } catch {
        /* haptics are optional */
      }
    },
  };
}

export const silentAudio: AudioPlayer = { play: () => undefined };

const EVENT_SOUND: Partial<Record<GameFeedbackEvent, SoundId>> = {
  buttonPress: 'button', countdownTick: 'countdown', roundStart: 'go', win: 'win', lose: 'lose',
};

/** Generic engine events (countdown, results, buttons) mapped to bundled sounds. Games play their own impact sounds. */
export function createEventAudio(engine: Pick<SoundEngine, 'play'>): AudioPlayer {
  return { play: event => { const id = EVENT_SOUND[event]; if (id) engine.play(id); } };
}

/**
 * Routes gameplay events to sound and haptics, honouring user settings and per-event cooldowns. It never awaits
 * anything, so it cannot stall the game loop.
 */
export class GameFeedback {
  private last = new Map<GameFeedbackEvent, number>();
  private disposed = false;

  constructor(
    private readonly getSettings: () => FeedbackSettings,
    private readonly audio: AudioPlayer = silentAudio,
    private readonly haptics: HapticPlayer = createDefaultHaptics(),
    private readonly now: () => number = () => Date.now(),
    private readonly cooldowns: Record<GameFeedbackEvent, number> = DEFAULT_COOLDOWNS,
    private readonly sounds: SoundPlayer | null = null,
  ) {}

  private lastSound = new Map<SoundId, number>();
  private lastPulse = -Infinity;

  /** Play a specific effect at `volume` (0..1). Honours the sound setting and the sound's own cooldown. */
  sound(id: SoundId, volume = 1): void {
    if (this.disposed || !this.sounds || !this.getSettings().sound) return;
    const t = this.now();
    const prev = this.lastSound.get(id);
    if (prev !== undefined && t - prev < SOUND_COOLDOWN_MS[id]) return;
    this.lastSound.set(id, t);
    this.sounds.play(id, volume);
  }

  /** Direct haptic pulse (e.g. impact strength). Honours the vibration setting and a short global cooldown. */
  haptic(strength: 'light' | 'medium' | 'heavy'): void {
    if (this.disposed || !this.haptics.pulse || !this.getSettings().haptics) return;
    const t = this.now();
    if (t - this.lastPulse < HAPTIC_COOLDOWN_MS) return;
    this.lastPulse = t;
    this.haptics.pulse(strength);
  }

  private loops = new Map<SoundId, LoopHandle>();

  /** Start or stop a looping sound. Starting is idempotent (calling again with `on` updates its volume), honours the sound setting, and loops end on pause, round end and dispose. */
  loop(id: SoundId, on: boolean, volume = 1, rate?: number): void {
    const running = this.loops.get(id);
    if (!on || this.disposed || !this.getSettings().sound) {
      if (running) { running(); this.loops.delete(id); }
      return;
    }
    if (running) { running.setGain?.(volume); if (rate !== undefined) running.setRate?.(rate); return; } // already playing: follow the requested volume and pitch
    if (!this.sounds?.loop) return;
    const handle = this.sounds.loop(id, volume);
    if (rate !== undefined) handle.setRate?.(rate);
    this.loops.set(id, handle);
  }

  stopLoops(): void {
    for (const stop of this.loops.values()) stop();
    this.loops.clear();
  }

  /** Stop audio output while the match is paused or backgrounded. */
  suspendAudio(): void { this.stopLoops(); this.sounds?.suspend?.(); }
  resumeAudio(): void { this.sounds?.resume?.(); }

  emit(event: GameFeedbackEvent): void {
    if (this.disposed) return;
    if (event === 'roundEnd' || event === 'win' || event === 'lose' || event === 'draw') this.stopLoops();
    const t = this.now();
    const prev = this.last.get(event);
    if (prev !== undefined && t - prev < this.cooldowns[event]) return;
    this.last.set(event, t);
    const s = this.getSettings();
    if (s.sound) this.audio.play(event);
    if (s.haptics) this.haptics.play(event);
  }

  dispose(): void {
    this.stopLoops();
    this.disposed = true;
    this.last.clear();
    this.lastSound.clear();
  }
}
