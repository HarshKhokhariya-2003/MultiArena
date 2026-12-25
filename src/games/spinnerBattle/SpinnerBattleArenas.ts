import type { RosterArena } from '../shared/characters/Roster';

export type SpinnerArena = RosterArena & {
  /** Surface friction multiplier: more friction slows sliding and stops spinners sooner. */
  friction: number;
  /** How quickly a spinner can change direction (1 = normal). */
  traction: number;
  /** Braking multiplier when the stick is released. */
  brake: number;
  palette: { bgTop: string; bgBottom: string; floor: string; floorInner: string; rim: string; edge: string; accent: string; hazard: string };
};

/** Every arena has the same size and rules; only surface physics and looks differ, so no arena favours a player. */
export const SPINNER_ARENAS: readonly SpinnerArena[] = [
  { id: 'classic', name: 'Classic Arena', description: 'A circular metal platform with a clear edge.', physics: 'Standard friction. Spinners turn and stop at a normal rate.', friction: 1, traction: 1, brake: 1,
    palette: { bgTop: '#1B2433', bgBottom: '#0E131C', floor: '#8A96A6', floorInner: '#A9B4C2', rim: '#5C6675', edge: '#E8EDF3', accent: '#FFC93C', hazard: '#0B0F16' } },
  { id: 'neon', name: 'Neon Arena', description: 'A dark platform with glowing boundary lines.', physics: 'Slightly smoother than Classic: spinners keep their speed a little longer.', friction: 0.85, traction: 0.95, brake: 0.9,
    palette: { bgTop: '#06061A', bgBottom: '#12082E', floor: '#12163A', floorInner: '#1A2058', rim: '#3D4BFF', edge: '#27F0FF', accent: '#FF3DA8', hazard: '#04040E' } },
  { id: 'ice', name: 'Ice Arena', description: 'A frozen disc. Everything slides.', physics: 'Much less friction. Turning and stopping take longer, so plan your moves and watch the edge.', friction: 0.3, traction: 0.55, brake: 0.28,
    palette: { bgTop: '#10324A', bgBottom: '#0A1A2B', floor: '#BFE6F5', floorInner: '#DDF4FC', rim: '#7FB9D4', edge: '#FFFFFF', accent: '#5CC8FF', hazard: '#07131F' } },
  { id: 'lava', name: 'Lava Arena', description: 'A stone platform above a lava pit.', physics: 'Rough stone: a little more friction than Classic, so spinners stop and turn sharply. The lava is only a danger zone outside the edge.', friction: 1.2, traction: 1.05, brake: 1.15,
    palette: { bgTop: '#2A0A06', bgBottom: '#120403', floor: '#4A3B38', floorInner: '#5E4C47', rim: '#2B1F1D', edge: '#FF7A2E', accent: '#FFB02E', hazard: '#FF3B14' } },
];

export const DEFAULT_SPINNER_ARENA = 'classic';
export const findSpinnerArena = (id: unknown): SpinnerArena => SPINNER_ARENAS.find(a => a.id === id) ?? SPINNER_ARENAS[0];
