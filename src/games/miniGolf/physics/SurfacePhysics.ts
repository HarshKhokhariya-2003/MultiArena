import type { SurfaceId } from '../GolfTypes';

/** Every surface has real, configurable numbers. `decel` is rolling deceleration in units/s², `drag` is per-second speed loss. */
export interface SurfaceProps { id: SurfaceId; name: string; decel: number; drag: number; wallBounce: number; /** colour pair for rendering (light, dark) */ look: [string, string] }

export const SURFACES: Record<SurfaceId, SurfaceProps> = {
  green: { id: 'green', name: 'Standard green', decel: 82, drag: 0.22, wallBounce: 0.78, look: ['#58C25A', '#3FA84A'] },
  fast: { id: 'fast', name: 'Fast green', decel: 46, drag: 0.1, wallBounce: 0.78, look: ['#7BE06A', '#5CCB5C'] },
  rough: { id: 'rough', name: 'Rough grass', decel: 190, drag: 0.7, wallBounce: 0.6, look: ['#3F8F3F', '#2F7A33'] },
  sand: { id: 'sand', name: 'Sand', decel: 470, drag: 1.6, wallBounce: 0.45, look: ['#E9D18A', '#D8BC6A'] },
  ice: { id: 'ice', name: 'Ice', decel: 9, drag: 0.012, wallBounce: 0.88, look: ['#CFEFFF', '#A9DBF5'] },
  stone: { id: 'stone', name: 'Stone', decel: 70, drag: 0.16, wallBounce: 0.9, look: ['#B9B2A3', '#9D9686'] },
  mud: { id: 'mud', name: 'Mud', decel: 340, drag: 1.2, wallBounce: 0.4, look: ['#7B5A3C', '#654829'] },
  wood: { id: 'wood', name: 'Wooden boards', decel: 58, drag: 0.12, wallBounce: 0.82, look: ['#C9955B', '#B07E46'] },
};
