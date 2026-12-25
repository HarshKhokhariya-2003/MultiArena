import type { HoleDef, SurfaceId } from '../GolfTypes';
import { ANCIENT_TEMPLE } from './AncientTemple';
import { DESERT_CANYON } from './DesertCanyon';
import { GARDEN_MEADOWS } from './GardenMeadows';
import { NEON_CITY } from './NeonCity';
import { PINE_FOREST } from './PineForest';
import { SKY_ISLANDS } from './SkyIslands';
import { SNOW_VALLEY } from './SnowValley';
import { TROPICAL_ISLAND } from './TropicalIsland';

export interface CourseTheme {
  sky: [string, string]; ground: [string, string]; wall: [string, string]; accent: string; decor: string[]; ambient: string; grid?: boolean;
}
export interface CourseDef { id: string; name: string; difficulty: string; level: number; blurb: string; theme: CourseTheme; holes: readonly HoleDef[]; surfaces: SurfaceId[] }

export const COURSES: readonly CourseDef[] = [
  { id: 'garden', name: 'Garden Meadows', difficulty: 'Beginner', level: 1, blurb: 'Green lawns, flower boxes and gentle slopes.', theme: { sky: ['#9BE0F5', '#E9F9D2'], ground: ['#79C84A', '#5FB63E'], wall: ['#C58B52', '#8E5C30'], accent: '#FF8FB1', decor: ['flower', 'bush', 'tree'], ambient: 'birds' }, holes: GARDEN_MEADOWS, surfaces: ['green', 'fast', 'sand', 'rough'] },
  { id: 'pine', name: 'Pine Forest', difficulty: 'Easy', level: 2, blurb: 'Pine trees, rope bridges and sliding logs.', theme: { sky: ['#6FB6C9', '#CFE8C8'], ground: ['#4C9A52', '#2F7A3C'], wall: ['#8B5E34', '#5A3B1E'], accent: '#C8E26A', decor: ['pine', 'rock', 'fern'], ambient: 'wind' }, holes: PINE_FOREST, surfaces: ['green', 'rough', 'sand', 'wood'] },
  { id: 'tropical', name: 'Tropical Island', difficulty: 'Easy–Medium', level: 3, blurb: 'Palms, lagoons and wooden walkways.', theme: { sky: ['#5ED3F3', '#FFF3C4'], ground: ['#53C77B', '#33AE66'], wall: ['#D9A15E', '#A87136'], accent: '#FF6B8A', decor: ['palm', 'flower', 'shell'], ambient: 'waves' }, holes: TROPICAL_ISLAND, surfaces: ['green', 'sand', 'wood'] },
  { id: 'desert', name: 'Desert Canyon', difficulty: 'Medium', level: 4, blurb: 'Sandstone canyons, sand traps and mesas.', theme: { sky: ['#F7C26B', '#FBE7B8'], ground: ['#D9A85B', '#C48C3E'], wall: ['#B5653A', '#7E3F22'], accent: '#6DBB6A', decor: ['cactus', 'rock', 'bones'], ambient: 'wind' }, holes: DESERT_CANYON, surfaces: ['green', 'sand', 'stone'] },
  { id: 'snow', name: 'Snow Valley', difficulty: 'Medium–Hard', level: 5, blurb: 'Ice lanes, frozen bridges and snow banks.', theme: { sky: ['#A9CBEA', '#EAF4FF'], ground: ['#E9F3FA', '#CFE3F1'], wall: ['#F5FAFF', '#9DB7CC'], accent: '#5BA4E6', decor: ['snowpine', 'snowpile', 'rock'], ambient: 'wind' }, holes: SNOW_VALLEY, surfaces: ['ice', 'rough', 'green'] },
  { id: 'temple', name: 'Ancient Temple', difficulty: 'Hard', level: 6, blurb: 'Stone halls with sliding gates and spinning wheels.', theme: { sky: ['#6C5B7B', '#C8B6A6'], ground: ['#A39A86', '#8C8370'], wall: ['#6E6556', '#463F34'], accent: '#E7B84A', decor: ['pillar', 'brazier', 'statue'], ambient: 'echo' }, holes: ANCIENT_TEMPLE, surfaces: ['stone', 'green'] },
  { id: 'neon', name: 'Neon City', difficulty: 'Hard', level: 7, blurb: 'Glowing rails, pulsing gates and fast lanes.', theme: { sky: ['#1A1040', '#3B1B6B'], ground: ['#1F2A5C', '#17204A'], wall: ['#2C3B8F', '#121A44'], accent: '#33F0FF', decor: ['tower', 'sign', 'wire'], ambient: 'hum', grid: true }, holes: NEON_CITY, surfaces: ['fast', 'green'] },
  { id: 'sky', name: 'Sky Islands', difficulty: 'Expert', level: 8, blurb: 'Floating islands, jump ramps and narrow skywalks.', theme: { sky: ['#78C8FF', '#E8F6FF'], ground: ['#7ED36B', '#5BBE5B'], wall: ['#CFE3F2', '#8FB0CB'], accent: '#FFD166', decor: ['cloud', 'crystal', 'bird'], ambient: 'wind' }, holes: SKY_ISLANDS, surfaces: ['green', 'wood'] },
];

export const findCourse = (id: unknown): CourseDef => COURSES.find(c => c.id === id) ?? COURSES[0];
export const ALL_HOLES: readonly HoleDef[] = COURSES.flatMap(c => c.holes);
export const findHole = (id: string): HoleDef | undefined => ALL_HOLES.find(h => h.id === id);
