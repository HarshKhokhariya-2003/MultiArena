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
    id: 'classic', label: 'Arcade Orange', backdrop: '#DCCB60', backdropBottom: '#C9B84C', table: '#E58E67', tableAlt: '#D97F57',
    line: '#FFFFFF', border: '#FFFFFF', p1: '#E5583B', p2: '#2F7CC1', ball: '#FFFFFF', ballOutline: '#0B0B0F', ink: '#0B0B0F', glow: false, frost: false, wood: false,
  },
  neon: {
    id: 'neon', label: 'Night Court', backdrop: '#55335C', backdropBottom: '#47294E', table: '#7A4A86', tableAlt: '#6C3F78',
    line: '#FFFFFF', border: '#39F0FF', p1: '#FF3D81', p2: '#39F0FF', ball: '#F5F2FF', ballOutline: '#7C5CFF', ink: '#B8A8FF', glow: false, frost: false, wood: false,
  },
  wooden: {
    id: 'wooden', label: 'Clubhouse Green', backdrop: '#3F9467', backdropBottom: '#37855D', table: '#58B97F', tableAlt: '#4EAB73',
    line: '#FFFFFF', border: '#5A3418', p1: '#8E1B1B', p2: '#143D6B', ball: '#FFF6E5', ballOutline: '#4A2A12', ink: '#0B0B0F', glow: false, frost: false, wood: false,
  },
  ice: {
    id: 'ice', label: 'Ice Blue', backdrop: '#6FB5E8', backdropBottom: '#5FA6DB', table: '#EAF5FD', tableAlt: '#D9EBF8',
    line: '#2F7CC1', border: '#EAF6FF', p1: '#E4572E', p2: '#1F5FBF', ball: '#FFFFFF', ballOutline: '#0B0B0F', ink: '#0B0B0F', glow: false, frost: false, wood: false,
  },
};

export const getPingPongTheme = (id: string): PingPongTheme => PING_PONG_THEMES[id as PingPongThemeId] ?? PING_PONG_THEMES.classic;
