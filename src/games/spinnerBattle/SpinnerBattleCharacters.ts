import type { RosterCharacter } from '../shared/characters/Roster';

/** The six selectable spinners. Stats are the initial balancing values (1..10); SpinnerBattleConfig turns them into physics. */
export const SPINNER_CHARACTERS: readonly RosterCharacter[] = [
  { id: 'striker', name: 'Striker', description: 'A fast, sharp attacker that wins by hitting first. Fragile when caught.', stats: { speed: 8, attack: 9, defense: 4, stamina: 5 }, primary: '#FF5A4D', secondary: '#FFB02E' },
  { id: 'guardian', name: 'Guardian', description: 'A heavy shield-shaped top. Slow to start, hard to move and spins for a long time.', stats: { speed: 4, attack: 5, defense: 9, stamina: 8 }, primary: '#2FBF71', secondary: '#B9F3D0' },
  { id: 'cyclone', name: 'Cyclone', description: 'The quickest top on the arena. Wins by keeping its distance and choosing its moment.', stats: { speed: 9, attack: 6, defense: 4, stamina: 7 }, primary: '#35C7F0', secondary: '#FFFFFF' },
  { id: 'titan', name: 'Titan', description: 'The biggest hitter and the toughest shell, but slow and quick to run out of spin.', stats: { speed: 3, attack: 9, defense: 9, stamina: 4 }, primary: '#8E5BE8', secondary: '#C9CED8' },
  { id: 'phantom', name: 'Phantom', description: 'Slippery and long-lasting. Light hits, but it can wait out an opponent.', stats: { speed: 9, attack: 5, defense: 5, stamina: 8 }, primary: '#4B3A8F', secondary: '#FF4FD8' },
  { id: 'balance', name: 'Balance', description: 'No weakness and no standout. A good first spinner.', stats: { speed: 7, attack: 7, defense: 7, stamina: 7 }, primary: '#F4C13A', secondary: '#3A6BE0' },
];

export const DEFAULT_SPINNER = 'balance';
export const SPINNER_IDS: readonly string[] = SPINNER_CHARACTERS.map(c => c.id);
