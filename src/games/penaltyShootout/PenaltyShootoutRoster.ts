import type { GameRoster } from '../shared/characters/Roster';
import { FOOTBALLS } from './PenaltyShootoutBalls';
import { STADIUMS } from './PenaltyShootoutStadiums';

/** Eight footballs and five stadiums, all cosmetic: every ball has the same size, weight and bounce, so there are no stat bars. */
export const PENALTY_ROSTER: GameRoster = { kind: 'football', characters: FOOTBALLS, arenas: STADIUMS, noun: 'Ball', showStats: false };
