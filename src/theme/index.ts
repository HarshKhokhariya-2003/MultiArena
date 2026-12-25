import { Platform, type TextStyle } from 'react-native';
import { colors, gameColors } from './colors';

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 10, md: 16, lg: 22, pill: 999 } as const;

/** Lilita One (SIL OFL), bundled in assets/fonts. Android resolves by file name, iOS by PostScript name. */
export const fonts = {
  display: Platform.select({ ios: 'LilitaOne', android: 'LilitaOne-Regular', default: 'LilitaOne-Regular' }),
  /** Condensed sports face for in-game scoreboards, timers and labels (system font, so no extra asset). */
  hud: Platform.select({ ios: 'AvenirNextCondensed-Heavy', android: 'sans-serif-condensed', default: 'sans-serif-condensed' }),
} as const;

/** In-game typography: heavy condensed numerals for scores, tracked caps for labels. */
export const hudType = {
  score: { fontFamily: fonts.hud, fontWeight: '900', fontVariant: ['tabular-nums'] },
  label: { fontFamily: fonts.hud, fontWeight: '800', letterSpacing: 1.4 },
  name: { fontFamily: fonts.hud, fontWeight: '800', letterSpacing: 0.5 },
} as const satisfies Record<string, TextStyle>;

// Display type: chunky rounded face. fontWeight stays normal so Android doesn't synthesize bold over it.
const display = { fontFamily: fonts.display, fontWeight: 'normal' } as const;

export const typography = {
  display: { ...display, fontSize: 40, letterSpacing: 1.5 },
  title: { ...display, fontSize: 26, letterSpacing: 0.6 },
  heading: { ...display, fontSize: 19, letterSpacing: 0.4 },
  body: { fontSize: 15, fontWeight: '600' },
  caption: { ...display, fontSize: 13, letterSpacing: 0.8 },
} as const;

/** Display text on the warm canvas: dark ink, no shadow. */
export const stickerText: TextStyle = { color: colors.text };

/** White display text with a hard ink drop, for titles printed on bright game tiles and buttons. */
export const stickerOnColor: TextStyle = {
  color: '#FFFFFF',
  textShadowColor: colors.ink,
  textShadowOffset: { width: 0, height: 3 },
  textShadowRadius: 0,
};

/** Flat sticker geometry shared by every outlined surface. */
export const sticker = { border: 3, dx: 4, dy: 5 } as const;

export const shadow = {
  card: { shadowColor: '#000', shadowOpacity: 0.28, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
} as const;

/** Bright flat tile colors used behind game art and play cards. */
export const tiles = {
  sun: '#FFB52A',
  sky: '#19A7E8',
  ocean: '#0F5BD6',
  grass: '#2DBE4E',
  teal: '#1FC7A0',
  grape: '#7B2FA0',
  lilac: '#B79CFF',
  tomato: '#FF4B4B',
  clay: '#D9532C',
  night: '#1B1230',
} as const;

export const theme = { colors, spacing, radius, typography, shadow, tiles, sticker };
export { colors, gameColors };
