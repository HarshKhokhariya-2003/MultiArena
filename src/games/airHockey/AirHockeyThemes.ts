export const AIR_HOCKEY_THEME_IDS = ['classic', 'neon', 'galaxy', 'championship'] as const;
export type AirHockeyThemeId = (typeof AIR_HOCKEY_THEME_IDS)[number];

export type AirHockeyTheme = {
  id: AirHockeyThemeId;
  label: string;
  backdrop: string;
  backdropBottom: string;
  table: string;
  rail: string;
  railHighlight: string;
  line: string;
  p1: string;
  p2: string;
  puck: string;
  puckRim: string;
  goalGlow: string;
  glow: boolean;
  stars: boolean;
  gold: boolean;
};

/** Themes change presentation only. Table size, friction, restitution and rules are identical everywhere. */
export const AIR_HOCKEY_THEMES: Record<AirHockeyThemeId, AirHockeyTheme> = {
  classic: {
    id: 'classic', label: 'Professional Classic', backdrop: '#1B2733', backdropBottom: '#0F1821', table: '#F4F7FA', rail: '#9AA8B5', railHighlight: '#E3EAF0',
    line: '#C7D2DC', p1: '#E5383B', p2: '#2D7DD2', puck: '#1B1F26', puckRim: '#FFFFFF', goalGlow: '#FFC93C', glow: false, stars: false, gold: false,
  },
  neon: {
    id: 'neon', label: 'Neon Cyber', backdrop: '#05050F', backdropBottom: '#0B0B22', table: '#0E1230', rail: '#27F0FF', railHighlight: '#27F0FF', line: '#3D4BFF',
    p1: '#FF3D6E', p2: '#27C9FF', puck: '#F2F6FF', puckRim: '#FFE14D', goalGlow: '#FF3D6E', glow: true, stars: false, gold: false,
  },
  galaxy: {
    id: 'galaxy', label: 'Galaxy Arena', backdrop: '#07041A', backdropBottom: '#150B35', table: '#1A1245', rail: '#7B5CFF', railHighlight: '#A99BFF', line: '#4D3FA8',
    p1: '#FF5C8A', p2: '#38D6FF', puck: '#FFFFFF', puckRim: '#FFD76A', goalGlow: '#A99BFF', glow: false, stars: true, gold: false,
  },
  championship: {
    id: 'championship', label: 'Championship Arena', backdrop: '#0C0F14', backdropBottom: '#171B22', table: '#16233A', rail: '#C9A24A', railHighlight: '#F3D98B', line: '#C9A24A',
    p1: '#E5383B', p2: '#3B82F6', puck: '#F5F1E6', puckRim: '#C9A24A', goalGlow: '#F3D98B', glow: false, stars: false, gold: true,
  },
};

export const getAirHockeyTheme = (id: string): AirHockeyTheme => AIR_HOCKEY_THEMES[id as AirHockeyThemeId] ?? AIR_HOCKEY_THEMES.classic;

/** WCAG relative luminance of a #RRGGBB colour. */
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

/** WCAG contrast ratio between two colours (1..21). */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
