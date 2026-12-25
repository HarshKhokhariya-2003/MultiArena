/** Colours for one board theme. Every board game defines five of these and draws with them. */
export type BoardTheme = {
  id: string;
  name: string;
  description: string;
  /** Screen background, top to bottom. */
  bgTop: string;
  bgBottom: string;
  /** The board surface and its border. */
  surface: string;
  surfaceAlt: string;
  edge: string;
  /** Grid lines / slot rims. */
  grid: string;
  /** Piece colours for player one and player two, plus a contrasting detail colour for each. */
  p1: string;
  p1Dark: string;
  p2: string;
  p2Dark: string;
  /** Last-move marker, hints and highlights. */
  accent: string;
  /** Text drawn on the board and in the status strip. */
  text: string;
  /** Glow the pieces and win line get (neon themes). */
  glow: boolean;
};

export type BoardPieceStyle = { id: string; name: string; description: string };

export const findById = <T extends { id: string }>(list: readonly T[], id: unknown, fallback: T): T => list.find(x => x.id === id) ?? fallback;
