import type { RosterArena } from '../shared/characters/Roster';

export type CourtTheme = {
  id: string;
  wallTop: string; wallBottom: string;
  floorA: string; floorB: string; line: string;
  board: string; boardTrim: string; rim: string; net: string; pole: string;
  crowd: readonly string[];
  deco: 'arena' | 'street' | 'rooftop' | 'neon' | 'beach';
};

export const COURT_THEMES: Record<string, CourtTheme> = {
  arena: { id: 'arena', wallTop: '#1B2142', wallBottom: '#2C3566', floorA: '#C98B4E', floorB: '#D49A5C', line: '#FFFFFF', board: '#F4F7FF', boardTrim: '#E8501C', rim: '#FF5A1F', net: '#FFFFFF', pole: '#3A4254', crowd: ['#FF6B6B', '#FFD84A', '#6EC6FF', '#FFFFFF'], deco: 'arena' },
  street: { id: 'street', wallTop: '#8A6B58', wallBottom: '#B58E78', floorA: '#5E6470', floorB: '#666C79', line: '#F5F5F5', board: '#D9DEE6', boardTrim: '#2B2D42', rim: '#FF7A1F', net: '#EDEDED', pole: '#2B2D42', crowd: ['#FF8A3D', '#39FF88'], deco: 'street' },
  rooftop: { id: 'rooftop', wallTop: '#FF9F5A', wallBottom: '#FFD7A0', floorA: '#4F7C5A', floorB: '#58876A', line: '#F5F5F5', board: '#F2F4F7', boardTrim: '#1E4FD9', rim: '#FF5A1F', net: '#FFFFFF', pole: '#2B2D42', crowd: [], deco: 'rooftop' },
  neon: { id: 'neon', wallTop: '#0A0716', wallBottom: '#1A1038', floorA: '#171230', floorB: '#1E1840', line: '#39FF88', board: '#1A1038', boardTrim: '#FF3DA1', rim: '#39FF88', net: '#FF3DA1', pole: '#2A2048', crowd: ['#FF3DA1', '#39FF88', '#6EC6FF'], deco: 'neon' },
  beach: { id: 'beach', wallTop: '#6EC6FF', wallBottom: '#CFEFFF', floorA: '#E6CB92', floorB: '#EBD39F', line: '#FFFFFF', board: '#FFFFFF', boardTrim: '#00A6A6', rim: '#FF5A1F', net: '#FFFFFF', pole: '#7A5A36', crowd: [], deco: 'beach' },
};

export const COURTS: readonly RosterArena[] = [
  { id: 'arena', name: 'Professional Arena', description: 'A polished wooden floor under bright arena lights.', physics: 'Standard physics: only the look changes.' },
  { id: 'street', name: 'Street Court', description: 'A concrete neighbourhood court with a worn backboard.', physics: 'Standard physics: the look changes, the ball does not.' },
  { id: 'rooftop', name: 'Rooftop Court', description: 'A sunset game high above the city.', physics: 'Standard physics: decoration only.' },
  { id: 'neon', name: 'Neon Court', description: 'A dark court lit by glowing lines.', physics: 'Standard physics: lighting only.' },
  { id: 'beach', name: 'Beach Court', description: 'Warm sand, blue sky and a seaside hoop.', physics: 'Standard physics: sand colour only.' },
];
export const COURT_IDS: readonly string[] = COURTS.map(c => c.id);
export const courtTheme = (id: string): CourtTheme => COURT_THEMES[id] ?? COURT_THEMES.arena;
