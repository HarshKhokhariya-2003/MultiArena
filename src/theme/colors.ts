/** Shell palette (menus, collection, setup, results): warm canvas, dark ink, red vs blue players, gold for victory. */
export const colors = {
  background: '#F5F1E8',
  backgroundDeep: '#EBE4D4',
  card: '#FFFFFF',
  cardRaised: '#FBF8F1',
  border: '#D9D0BD',
  accent: '#F4BD45',
  accentDark: '#A8720F',
  text: '#242A35',
  textMuted: '#667085',
  playerOne: '#EF5148',
  playerTwo: '#397EEB',
  success: '#1FA855',
  danger: '#EF5148',
  /** Outline color for the sticker-flat art style. */
  ink: '#242A35',
  /** Hard offset shadow plate drawn behind sticker surfaces. */
  plate: 'rgba(36,42,53,0.22)',
  overlay: 'rgba(36,42,53,0.62)',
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
