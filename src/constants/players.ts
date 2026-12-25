import { colors } from '../theme';

export const PLAYER_COLORS = [
  { id: 'coral', label: 'Coral', hex: colors.playerOne },
  { id: 'blue', label: 'Blue', hex: colors.playerTwo },
  { id: 'green', label: 'Green', hex: colors.success },
  { id: 'gold', label: 'Gold', hex: colors.accent },
  { id: 'violet', label: 'Violet', hex: '#A78BFA' },
  { id: 'orange', label: 'Orange', hex: '#F08A3C' },
] as const;

export type PlayerColorId = (typeof PLAYER_COLORS)[number]['id'];

export const AVATAR_IDS = ['fox', 'owl', 'cat', 'bear', 'robot', 'panda', 'frog', 'dino'] as const;
export type AvatarId = (typeof AVATAR_IDS)[number];

export const MAX_NAME_LENGTH = 12;

export const colorValue = (id: PlayerColorId): string =>
  PLAYER_COLORS.find(c => c.id === id)?.hex ?? colors.accent;

export const isPlayerColorId = (v: unknown): v is PlayerColorId => PLAYER_COLORS.some(c => c.id === v);
export const isAvatarId = (v: unknown): v is AvatarId => (AVATAR_IDS as readonly unknown[]).includes(v);
