import type { RosterArena } from '../shared/characters/Roster';

export type SnakeObstacle = { x: number; y: number; r: number };

export type SnakeArena = RosterArena & {
  /** Colours: page background, playfield, playfield alternate (checks/grid), border. */
  palette: { bg: string; field: string; field2: string; border: string; line: string; obstacle: string; obstacleTop: string; wall: string };
  /** Obstacles in field coordinates, laid out symmetrically (rotated half a turn about the field centre) so neither side is favoured. */
  obstacles: readonly SnakeObstacle[];
  style: 'garden' | 'neon' | 'desert' | 'frozen' | 'space';
};

export const FIELD = { left: 18, top: 110, right: 342, bottom: 430 } as const;
export const FIELD_W = FIELD.right - FIELD.left;
export const FIELD_H = FIELD.bottom - FIELD.top;
export const FIELD_CX = (FIELD.left + FIELD.right) / 2;
export const FIELD_CY = (FIELD.top + FIELD.bottom) / 2;

/** Mirror an obstacle through the field centre, so each arena is point-symmetric. */
const pair = (x: number, y: number, r: number): SnakeObstacle[] => [{ x, y, r }, { x: 2 * FIELD_CX - x, y: 2 * FIELD_CY - y, r }];

export const SNAKE_ARENAS: readonly SnakeArena[] = [
  { id: 'garden', name: 'Classic Garden', style: 'garden', description: 'A clean green lawn with a hedge border and nothing in the way.', physics: 'Open arena: no obstacles. Only walls, bodies and your own tail can stop you.',
    palette: { bg: '#1F6B34', field: '#4FB65A', field2: '#46A952', border: '#2D7A3B', line: '#5CC468', obstacle: '#6B4B2A', obstacleTop: '#8A6238', wall: '#235C2E' }, obstacles: [] },
  { id: 'neon', name: 'Neon Grid', style: 'neon', description: 'A dark futuristic grid with glowing lines. Food and snakes stand out.', physics: 'Open arena with two small pillars of light at the centre of each side.',
    palette: { bg: '#0A0820', field: '#12103A', field2: '#161348', border: '#2DE2E6', line: '#2A2680', obstacle: '#FF2D95', obstacleTop: '#FF8AC8', wall: '#2DE2E6' }, obstacles: [...pair(FIELD_CX, FIELD_CY - 62, 11)] },
  { id: 'desert', name: 'Desert Ruins', style: 'desert', description: 'Warm sand with broken stone pillars that make you plan your path.', physics: 'Six stone pillars. They are solid: touching one eliminates you.',
    palette: { bg: '#8A5A22', field: '#E3B776', field2: '#DAAA64', border: '#A8782F', line: '#CF9D55', obstacle: '#8C7B66', obstacleTop: '#B5A388', wall: '#7A4F1C' }, obstacles: [...pair(FIELD_CX - 92, FIELD_CY - 50, 13), ...pair(FIELD_CX + 95, FIELD_CY - 20, 10), ...pair(FIELD_CX - 20, FIELD_CY - 100, 9)] },
  { id: 'frozen', name: 'Frozen World', style: 'frozen', description: 'Glittering ice with solid blue ice rocks.', physics: 'Four ice rocks. With "Slippery ice" on, turning is slower and smoother on this arena only.',
    palette: { bg: '#2B6B9B', field: '#CFEFFF', field2: '#BFE6FA', border: '#6BB6E0', line: '#A8D8F0', obstacle: '#4E94C4', obstacleTop: '#9AD1F2', wall: '#245C88' }, obstacles: [...pair(FIELD_CX - 95, FIELD_CY - 35, 14), ...pair(FIELD_CX + 90, FIELD_CY - 70, 11)] },
  { id: 'space', name: 'Space Arena', style: 'space', description: 'A starfield arena with drifting asteroids.', physics: 'Four asteroids float gently. Their collision circles stay where they are drawn at their centre.',
    palette: { bg: '#05030F', field: '#0E0A24', field2: '#120E2E', border: '#8F6BFF', line: '#241B55', obstacle: '#5C5470', obstacleTop: '#8C84A0', wall: '#8F6BFF' }, obstacles: [...pair(FIELD_CX - 95, FIELD_CY - 60, 12), ...pair(FIELD_CX + 82, FIELD_CY + 10, 15)] },
];

export const DEFAULT_SNAKE_ARENA = 'garden';
export const findSnakeArena = (id: unknown): SnakeArena => SNAKE_ARENAS.find(a => a.id === id) ?? SNAKE_ARENAS[0];
