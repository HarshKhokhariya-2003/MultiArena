import type { GameRoster, RosterArena } from '../shared/characters/Roster';
import { CARS } from './RacingCarsVehicles';
import { TRACK_DEFINITIONS } from './track/tracks';

const TRACKS: readonly RosterArena[] = TRACK_DEFINITIONS.map(t => ({
  id: t.id, name: t.name, description: t.description ?? `${t.name}: ${t.difficultyLabel}.`,
  physics: t.surfaces.length ? `Surfaces: ${[...new Set(t.surfaces.map(z => z.kind))].join(', ')}. Difficulty: ${t.difficultyLabel}.` : `Dry asphalt all the way round. Difficulty: ${t.difficultyLabel}.`,
}));

/** Ten cars (acceleration, handling and braking shown with their own names) and six tracks. */
export const CAR_ROSTER: GameRoster = {
  kind: 'car', characters: CARS, arenas: TRACKS, noun: 'Car',
  statLabels: { speed: 'Top speed', attack: 'Acceleration', defense: 'Handling', stamina: 'Braking' },
};
