export const colors = {
  background: '#101827',
  backgroundDeep: '#0A101C',
  card: '#1E293B',
  cardRaised: '#26344B',
  border: '#33425C',
  accent: '#E8B85C',
  accentDark: '#B88A34',
  text: '#F8F3E7',
  textMuted: '#94A3B8',
  playerOne: '#E45B50',
  playerTwo: '#4B91E2',
  success: '#22C55E',
  danger: '#E45B50',
  /** Outline color for the sticker-flat art style (near black, slightly cool). */
  ink: '#0B0B12',
  /** Hard offset shadow plate drawn behind sticker surfaces. */
  plate: 'rgba(0,0,0,0.38)',
  overlay: 'rgba(10,16,28,0.72)',
} as const;

export type ColorName = keyof typeof colors;
