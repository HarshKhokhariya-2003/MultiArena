import { useSettingsStore } from '../../../stores/useSettingsStore';
import { getSoundEngine } from './SoundEngine';

/** UI click sound, respecting the Sound setting. Never throws; silent until the engine has decoded its files. */
export function playButtonSound(): void {
  try {
    if (useSettingsStore.getState().sound) getSoundEngine().play('button', 0.6);
  } catch { /* audio must never break a button */ }
}
