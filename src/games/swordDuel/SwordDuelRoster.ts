import type { GameRoster } from '../shared/characters/Roster';
import { SWORD_ARENAS } from './SwordDuelArenas';
import { SWORD_CHARACTERS } from './SwordDuelCharacters';

export const SWORD_ROSTER: GameRoster = { kind: 'sword', characters: SWORD_CHARACTERS, arenas: SWORD_ARENAS, noun: 'Fighter' };
