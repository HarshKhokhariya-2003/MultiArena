import type { RosterCharacter } from '../shared/characters/Roster';

export const SUMO_CHARACTERS: readonly RosterCharacter[] = [
  { id: 'rookie', name: 'Rookie', description: 'Quick on their feet with plenty of stamina. A friendly first wrestler.', stats: { speed: 7, attack: 6, defense: 6, stamina: 8 }, primary: '#F2C089', secondary: '#E85D4A' },
  { id: 'titan', name: 'Titan', description: 'A mountain of a wrestler. Very hard to move, but slow to turn.', stats: { speed: 3, attack: 9, defense: 9, stamina: 6 }, primary: '#D9A06B', secondary: '#6B3FA0' },
  { id: 'flash', name: 'Flash', description: 'Lightning quick and light. Dodges and charges, but cannot take a shove.', stats: { speed: 9, attack: 5, defense: 4, stamina: 8 }, primary: '#F5CFA0', secondary: '#FFC21A' },
  { id: 'guardian', name: 'Guardian', description: 'Stands firm. A strong guard and a lot of stamina make a patient wall.', stats: { speed: 5, attack: 6, defense: 9, stamina: 8 }, primary: '#C98F5E', secondary: '#2F9E6B' },
  { id: 'crusher', name: 'Crusher', description: 'Hits like a truck. Burns through stamina and is easy to push back.', stats: { speed: 5, attack: 9, defense: 6, stamina: 5 }, primary: '#E3A877', secondary: '#C62828' },
  { id: 'master', name: 'Master', description: 'Well rounded in everything. A reliable champion.', stats: { speed: 7, attack: 7, defense: 7, stamina: 7 }, primary: '#EDB985', secondary: '#1F4FA8' },
];
export const DEFAULT_SUMO = 'master';
export const SUMO_IDS: readonly string[] = SUMO_CHARACTERS.map(c => c.id);
