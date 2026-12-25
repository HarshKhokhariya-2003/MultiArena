import type { GameRoster } from '../shared/characters/Roster';
import { SUMO_ARENAS } from './SumoBattleArenas';
import { SUMO_CHARACTERS } from './SumoBattleCharacters';

export const SUMO_ROSTER: GameRoster = { kind: 'sumo', characters: SUMO_CHARACTERS, arenas: SUMO_ARENAS, noun: 'Wrestler' };
