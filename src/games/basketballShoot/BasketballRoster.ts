import type { GameRoster } from '../shared/characters/Roster';
import { BASKETBALLS } from './BasketballBalls';
import { COURTS } from './BasketballCourts';

export const BASKETBALL_ROSTER: GameRoster = { kind: 'basketball', characters: BASKETBALLS, arenas: COURTS, noun: 'Ball', showStats: false };
