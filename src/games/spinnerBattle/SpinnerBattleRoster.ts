import type { GameRoster } from '../shared/characters/Roster';
import { SPINNER_ARENAS } from './SpinnerBattleArenas';
import { SPINNER_CHARACTERS } from './SpinnerBattleCharacters';

export const SPINNER_ROSTER: GameRoster = { kind: 'spinner', characters: SPINNER_CHARACTERS, arenas: SPINNER_ARENAS, noun: 'Spinner' };
