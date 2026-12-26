import type { SkCanvas } from '@shopify/react-native-skia';
import type { Painter } from '../shared/rendering/Painter';
import type { Gfx } from '../shared/rendering/premium/Gfx';

/** Contract between the Memory Match art (CardArt.ts, MemoryEnvironments.ts) and the game screen/engine. */
export const COLLECTION_IDS = ['animals', 'fruits', 'space', 'vehicles', 'sports', 'ocean', 'fantasy', 'arcade'] as const;
export type CollectionId = (typeof COLLECTION_IDS)[number];
export const ENV_IDS = ['wood', 'marble', 'room', 'station', 'island', 'neon'] as const;
export type EnvId = (typeof ENV_IDS)[number];

/** One matching identity. `draw` paints an original vector illustration centred at (cx, cy) inside a square of side `size`. */
export interface CardFace {
  id: string;
  name: string;
  draw: (c: SkCanvas, p: Painter, g: Gfx, cx: number, cy: number, size: number) => void;
}

export interface CardCollection {
  id: CollectionId;
  name: string;
  accent: string;
  /** Card-back colours (pattern is drawn by drawCardBack). */
  backA: string;
  backB: string;
  /** At least 18 distinct identities (silhouette and pattern differ, not only colour). */
  faces: readonly CardFace[];
}

export interface MemoryEnv {
  id: EnvId;
  name: string;
  /** Full-screen background (cache it in a Skia picture; `low` simplifies textures). */
  draw: (c: SkCanvas, p: Painter, g: Gfx, w: number, h: number, low: boolean) => void;
  /** Mood colour used for HUD text contrast. */
  ink: string;
  /** Felt/board tint behind the cards. */
  board: string;
}
