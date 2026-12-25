import { CITY_SPRINT } from './CitySprint';
import { DESERT_RALLY } from './DesertRally';
import { FOREST_RUN } from './ForestRun';
import { GRAND_CHAMPIONSHIP } from './GrandChampionship';
import { ROOKIE_CIRCUIT } from './RookieCircuit';
import { SNOW_DRIFT } from './SnowDrift';
import type { TrackDefinition } from '../TrackDefinition';

export const TRACK_DEFINITIONS: readonly TrackDefinition[] = [ROOKIE_CIRCUIT, CITY_SPRINT, DESERT_RALLY, FOREST_RUN, SNOW_DRIFT, GRAND_CHAMPIONSHIP];
export const TRACK_IDS: readonly string[] = TRACK_DEFINITIONS.map(t => t.id);
export const DEFAULT_TRACK = 'rookie';
export const findTrackDef = (id: unknown): TrackDefinition => TRACK_DEFINITIONS.find(t => t.id === id) ?? TRACK_DEFINITIONS[0];
