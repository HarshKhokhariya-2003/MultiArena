export type SurfaceKind = 'asphalt' | 'dirt' | 'gravel' | 'snow' | 'ice' | 'grass' | 'sand';

/** Handling numbers of a surface. `grip` scales tyre grip, `roll` scales rolling resistance (off-road slowdown). */
export const SURFACES: Record<SurfaceKind, { grip: number; roll: number; label: string }> = {
  asphalt: { grip: 1, roll: 1, label: 'Asphalt' },
  dirt: { grip: 0.66, roll: 2.1, label: 'Dirt' },
  gravel: { grip: 0.55, roll: 3.4, label: 'Gravel' },
  snow: { grip: 0.45, roll: 2.4, label: 'Snow' },
  ice: { grip: 0.3, roll: 1.1, label: 'Ice' },
  grass: { grip: 0.5, roll: 4.6, label: 'Grass' },
  sand: { grip: 0.52, roll: 4.2, label: 'Sand' },
};
export const SURFACE_ORDER: readonly SurfaceKind[] = ['asphalt', 'dirt', 'gravel', 'snow', 'ice', 'grass', 'sand'];

export type TrackDifficulty = 'beginner' | 'easy' | 'medium' | 'hard' | 'expert';

/** A polygon corner: the centre line runs between vertices and is rounded at each by an arc of `r`; optional road half-width at the vertex. */
export type TrackVertex = readonly [x: number, y: number, r: number, halfWidth?: number];

export type SurfaceZone = { from: number; to: number; kind: SurfaceKind };

export type TrackTheme = {
  id: 'rookie' | 'city' | 'desert' | 'forest' | 'snow' | 'grand';
  ground: string; groundDetail: string;
  asphalt: string; asphaltLine: string;
  kerbA: string; kerbB: string;
  offroad: string; offroadKind: SurfaceKind;
  barrierA: string; barrierB: string;
  dirt: string;
  decor: 'tree' | 'building' | 'cactus' | 'pine' | 'snowpine' | 'stand';
};

export type TrackDefinition = {
  id: string;
  name: string;
  difficulty: TrackDifficulty;
  /** Human label such as "Easy to Medium". */
  difficultyLabel: string;
  description: string;
  vertices: readonly TrackVertex[];
  halfWidth: number;
  /** Non-asphalt stretches, as fractions of the lap measured from the start line. */
  surfaces: readonly SurfaceZone[];
  /** Number of ordered checkpoints, evenly spaced; checkpoint 0 is the finish line. */
  checkpoints: number;
  defaultLaps: number;
  theme: TrackTheme;
  /** Future progression hooks. Every track is unlocked in Phase 6. */
  unlock: { order: number; coins: number; unlockedByDefault: boolean };
};

export const RUNOFF = 22;
export const KERB = 6;
export const BARRIER = 8;
/** Distance from the centre line (beyond the road half-width) at which the solid barrier begins. */
export const wallOffset = (halfWidth: number): number => halfWidth + RUNOFF;
