import type { RosterArena } from '../shared/characters/Roster';

export type SumoArena = RosterArena & {
  /** Surface friction: 1 is normal; lower means slower to start and stop. */
  grip: number;
  palette: { bgTop: string; bgBottom: string; floor: string; ring: string; rope: string; edge: string; accent: string; deco: string };
};

/** All four rings are the same size; only grip and looks differ. Decoration stays outside the ring. */
export const SUMO_ARENAS: readonly SumoArena[] = [
  { id: 'dojo', name: 'Traditional Dojo', description: 'A classic clay ring on warm wooden boards.', physics: 'Normal grip.', grip: 1,
    palette: { bgTop: '#4A2E1A', bgBottom: '#2A180D', floor: '#C79A5E', ring: '#E2BC86', rope: '#F4E3C4', edge: '#FFFFFF', accent: '#E85D4A', deco: '#7A4A26' } },
  { id: 'temple', name: 'Mountain Temple', description: 'A stone ring beneath snowy peaks.', physics: 'Normal grip. Plain stone, easy to read.', grip: 1,
    palette: { bgTop: '#33445C', bgBottom: '#1B2433', floor: '#7D8794', ring: '#A7B0BC', rope: '#E8EDF3', edge: '#FFFFFF', accent: '#7FD6C2', deco: '#566277' } },
  { id: 'ice', name: 'Ice Ring', description: 'A frozen ring. Everything slides.', physics: 'Slippery: you speed up and stop more slowly, so keep your balance near the edge.', grip: 0.45,
    palette: { bgTop: '#0F3350', bgBottom: '#08192B', floor: '#8FC7E0', ring: '#CDEBF7', rope: '#FFFFFF', edge: '#FFFFFF', accent: '#5CC8FF', deco: '#4E8AA8' } },
  { id: 'championship', name: 'Grand Championship', description: 'Gold trim, bright lights and a roaring crowd.', physics: 'Normal grip.', grip: 1,
    palette: { bgTop: '#1B1030', bgBottom: '#0B0618', floor: '#2A1B4A', ring: '#E8D7A2', rope: '#FFD84A', edge: '#FFFFFF', accent: '#FFD84A', deco: '#6A4BB0' } },
];
export const DEFAULT_SUMO_ARENA = 'dojo';
export const findSumoArena = (id: unknown): SumoArena => SUMO_ARENAS.find(a => a.id === id) ?? SUMO_ARENAS[0];
