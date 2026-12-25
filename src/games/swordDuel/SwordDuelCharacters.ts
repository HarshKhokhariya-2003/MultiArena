import type { RosterCharacter } from '../shared/characters/Roster';

export const SWORD_CHARACTERS: readonly RosterCharacter[] = [
  { id: 'knight', name: 'Knight', description: 'Armoured and dependable. Solid defence with a steady blade.', stats: { speed: 6, attack: 7, defense: 8, stamina: 7 }, primary: '#9FB4C9', secondary: '#D94C4C' },
  { id: 'samurai', name: 'Samurai', description: 'Fast and sharp. Wins by striking first, but guards poorly.', stats: { speed: 8, attack: 8, defense: 5, stamina: 6 }, primary: '#C94A4A', secondary: '#F2E3C6' },
  { id: 'guardian', name: 'Guardian', description: 'A wall with a shield. Slow, but nearly impossible to wear down.', stats: { speed: 4, attack: 6, defense: 9, stamina: 8 }, primary: '#5FA67A', secondary: '#E8D9A0' },
  { id: 'shadow', name: 'Shadow', description: 'Quick as a whisper and tireless, but fragile when caught.', stats: { speed: 9, attack: 6, defense: 4, stamina: 8 }, primary: '#5A4E8F', secondary: '#B7A5FF' },
  { id: 'warrior', name: 'Warrior', description: 'Hits like a hammer. Every swing counts, and every swing costs.', stats: { speed: 5, attack: 9, defense: 6, stamina: 6 }, primary: '#D98A2B', secondary: '#7A3B12' },
  { id: 'champion', name: 'Champion', description: 'Strong in every way. A well-rounded all-rounder.', stats: { speed: 7, attack: 7, defense: 7, stamina: 7 }, primary: '#E8C33C', secondary: '#2D5BD0' },
];
export const DEFAULT_FIGHTER = 'champion';
export const SWORD_IDS: readonly string[] = SWORD_CHARACTERS.map(c => c.id);
