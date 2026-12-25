export const PING_PONG_THEME_IDS = ['classic', 'neon', 'wooden', 'ice'] as const;
export type PingPongThemeId = (typeof PING_PONG_THEME_IDS)[number];

export type PingPongTheme = {
  id: PingPongThemeId;
  label: string;
  backdrop: string;
  backdropBottom: string;
  table: string;
  tableAlt: string;
  line: string;
  border: string;
  p1: string;
  p2: string;
  ball: string;
  ballOutline: string;
  /** Text and indicator colour drawn over the table. */
  ink: string;
  glow: boolean;
  frost: boolean;
  wood: boolean;
};

/** Themes only change presentation. Physics, speeds and rules are identical in every theme. */
export const PING_PONG_THEMES: Record<PingPongThemeId, PingPongTheme> = {
  classic: {
    id: 'classic', label: 'Classic Green', backdrop: '#0F3D22', backdropBottom: '#0A2916', table: '#1E8A4C', tableAlt: '#1A7C44',
    line: '#FFFFFF', border: '#FFFFFF', p1: '#E5383B', p2: '#2D7DD2', ball: '#FFFFFF', ballOutline: '#16301F', ink: '#FFFFFF', glow: false, frost: false, wood: false,
  },
  neon: {
    id: 'neon', label: 'Neon Arcade', backdrop: '#07061A', backdropBottom: '#0E0A2B', table: '#120F33', tableAlt: '#17123F',
    line: '#7C5CFF', border: '#39F0FF', p1: '#FF3D81', p2: '#39F0FF', ball: '#F5F2FF', ballOutline: '#7C5CFF', ink: '#B8A8FF', glow: true, frost: false, wood: false,
  },
  wooden: {
    id: 'wooden', label: 'Wooden Classic', backdrop: '#2B1A10', backdropBottom: '#1D110A', table: '#B8793E', tableAlt: '#AD6F36',
    line: '#F5E2C0', border: '#5A3418', p1: '#8E1B1B', p2: '#143D6B', ball: '#FFF6E5', ballOutline: '#4A2A12', ink: '#F5E2C0', glow: false, frost: false, wood: true,
  },
  ice: {
    id: 'ice', label: 'Ice Arena', backdrop: '#0F2A44', backdropBottom: '#0A1D33', table: '#CFEAFB', tableAlt: '#BFE1F7',
    line: '#6FB3E0', border: '#EAF6FF', p1: '#E4572E', p2: '#1F5FBF', ball: '#17365C', ballOutline: '#FFFFFF', ink: '#3F7CAC', glow: false, frost: true, wood: false,
  },
};

export const getPingPongTheme = (id: string): PingPongTheme => PING_PONG_THEMES[id as PingPongThemeId] ?? PING_PONG_THEMES.classic;
