import type { RosterArena } from '../shared/characters/Roster';

export type StadiumTheme = {
  id: string;
  skyTop: string; skyBottom: string;
  /** Colours of the pitch bands near and far. */
  pitchA: string; pitchB: string;
  stand: string; standLight: string; crowd: readonly string[];
  post: string; net: string; line: string;
  /** Floodlight glow (night/dark stadiums). */
  lights: boolean;
  snow: boolean;
  /** Extra decoration kind. */
  deco: 'seats' | 'floodlights' | 'graffiti' | 'dunes' | 'snowfall';
};

export const STADIUM_THEMES: Record<string, StadiumTheme> = {
  classic: { id: 'classic', skyTop: '#6EC6FF', skyBottom: '#CFEFFF', pitchA: '#2FA84F', pitchB: '#37B85A', stand: '#7B8499', standLight: '#A4ACBF', crowd: ['#E63946', '#F5F5F5', '#2D7FD3', '#FFD84A'], post: '#FFFFFF', net: '#F2F2F2', line: '#FFFFFF', lights: false, snow: false, deco: 'seats' },
  night: { id: 'night', skyTop: '#070B1E', skyBottom: '#1B2552', pitchA: '#1D7A3A', pitchB: '#228A42', stand: '#262C4A', standLight: '#3A4270', crowd: ['#FFD84A', '#F5F5F5', '#FF6B6B', '#6EC6FF'], post: '#FFFFFF', net: '#DDE4F5', line: '#E8F0FF', lights: true, snow: false, deco: 'floodlights' },
  street: { id: 'street', skyTop: '#7F8FA6', skyBottom: '#C9CFD8', pitchA: '#6F7480', pitchB: '#777C88', stand: '#8A6B58', standLight: '#B58E78', crowd: ['#FF8A3D', '#2B2D42', '#39FF88'], post: '#FFD84A', net: '#EDEDED', line: '#F5F5F5', lights: false, snow: false, deco: 'graffiti' },
  desert: { id: 'desert', skyTop: '#FF9F5A', skyBottom: '#FFE1A8', pitchA: '#C98F4F', pitchB: '#D19A58', stand: '#B5703A', standLight: '#D99A5C', crowd: ['#7A1020', '#F5F5F5', '#2B2D42'], post: '#FFFFFF', net: '#FFF4DC', line: '#FFF8E6', lights: false, snow: false, deco: 'dunes' },
  snow: { id: 'snow', skyTop: '#9FB7D1', skyBottom: '#E9F2FA', pitchA: '#E3EDF5', pitchB: '#EAF2F8', stand: '#7C8DA5', standLight: '#B5C4D6', crowd: ['#E63946', '#1E6FD9', '#2B2D42'], post: '#E63946', net: '#FFFFFF', line: '#4A76A8', lights: false, snow: true, deco: 'snowfall' },
};

export const STADIUMS: readonly RosterArena[] = [
  { id: 'classic', name: 'Classic Stadium', description: 'A professional green pitch under the afternoon sun, with a full stand behind the goal.', physics: 'Standard physics: grass pitch.' },
  { id: 'night', name: 'Night Championship', description: 'Floodlights, a dark sky and a roaring crowd for the big final.', physics: 'Standard physics: only the lighting changes.' },
  { id: 'street', name: 'Street Football', description: 'A concrete urban court with painted walls and a rusty goal.', physics: 'Standard physics: the look changes, the ball does not.' },
  { id: 'desert', name: 'Desert Arena', description: 'Warm golden light over a sandy arena of carved stone.', physics: 'Standard physics: sand colour only.' },
  { id: 'snow', name: 'Snow Stadium', description: 'A winter ground with falling snow and high-contrast red goalposts.', physics: 'Standard physics: snow is only decoration.' },
];

export const STADIUM_IDS: readonly string[] = STADIUMS.map(s => s.id);
export const themeOf = (id: string): StadiumTheme => STADIUM_THEMES[id] ?? STADIUM_THEMES.classic;
