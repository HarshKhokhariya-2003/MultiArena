/** Shell palette (menus, collection, setup, results): deep plum canvas so saturated game tiles pop, near-black outlines, red vs blue players. */
export const colors = {
  background: '#171221',
  backgroundDeep: '#110D1A',
  card: '#2A2140',
  cardRaised: '#352A50',
  border: '#46395F',
  accent: '#FFC53D',
  accentDark: '#FFC53D',
  text: '#FFFFFF',
  textMuted: '#BDB1D6',
  playerOne: '#EF5148',
  playerTwo: '#2F9BF0',
  success: '#2FD07A',
  danger: '#FF5A4F',
  /** Outline color for the sticker-flat art style (near black, as in the reference). */
  ink: '#0A0710',
  /** Hard offset shadow plate drawn behind sticker surfaces. */
  plate: 'rgba(0,0,0,0.45)',
  overlay: 'rgba(10,7,16,0.72)',
} as const;

/** In-game palette: dark surroundings keep the arenas and HUD readable. Used by everything under src/games. */
export const gameColors = {
  background: '#0F1420',
  backgroundDeep: '#0A101C',
  card: '#1E293B',
  cardRaised: '#26344B',
  border: '#33425C',
  accent: '#F4BD45',
  accentDark: '#B88A34',
  text: '#F8F3E7',
  textMuted: '#94A3B8',
  playerOne: '#EF5148',
  playerTwo: '#397EEB',
  success: '#22C55E',
  danger: '#EF5148',
  ink: '#0B0B12',
  plate: 'rgba(0,0,0,0.38)',
  overlay: 'rgba(10,16,28,0.72)',
} as const;

export type ColorName = keyof typeof colors;
