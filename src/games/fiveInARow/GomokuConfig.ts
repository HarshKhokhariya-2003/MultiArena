import type { BoardPieceStyle, BoardTheme } from '../shared/board/BoardTheme';
import type { DifficultyProfile } from '../shared/strategyAI/AIPlan';
import type { BoardConfiguration } from '../shared/turnBased/BoardTypes';

export const GOMOKU_BOARDS = [
  { id: 'compact', name: 'Compact', size: 9, description: '9 × 9, quick games' },
  { id: 'standard', name: 'Standard', size: 15, description: '15 × 15, the usual board' },
  { id: 'extended', name: 'Extended', size: 19, description: '19 × 19, a long fight' },
] as const;
export const gomokuBoard = (id: unknown): (typeof GOMOKU_BOARDS)[number] => GOMOKU_BOARDS.find(b => b.id === id) ?? GOMOKU_BOARDS[1];

export const GOMOKU_VARIANTS = [
  { id: 'freestyle', name: 'Freestyle', description: 'Five or more in a row wins.' },
  { id: 'exact', name: 'Exact Five', description: 'Exactly five wins. Six or more does not.' },
] as const;
export const gomokuVariant = (id: unknown): 'freestyle' | 'exact' => (id === 'exact' ? 'exact' : 'freestyle');

export const gomokuConfiguration = (boardId: unknown, variant: unknown): BoardConfiguration => {
  const b = gomokuBoard(boardId);
  return { width: b.size, height: b.size, winLength: 5, gravity: false, exact: gomokuVariant(variant) === 'exact' };
};

export const GOMOKU_THEMES: readonly BoardTheme[] = [
  { id: 'traditionalBamboo', name: 'Traditional Bamboo', description: 'Pale bamboo board, black and white stones.', bgTop: '#5E7B4B', bgBottom: '#34502B', surface: '#E2C27D', surfaceAlt: '#D8B76B', edge: '#A57C34', grid: '#4A3416', p1: '#1B1B1D', p1Dark: '#000000', p2: '#F7F4EC', p2Dark: '#B9B4A6', accent: '#E04B3A', text: '#F4EDD2', glow: false },
  { id: 'premiumWalnut', name: 'Premium Walnut', description: 'Deep walnut with a fine grain.', bgTop: '#3B2416', bgBottom: '#21130B', surface: '#9A6A3E', surfaceAlt: '#8B5E36', edge: '#5E3A1D', grid: '#2D1A0D', p1: '#14100E', p1Dark: '#000000', p2: '#F1E8D3', p2Dark: '#B3A584', accent: '#FFC25A', text: '#F8E9CF', glow: false },
  { id: 'marbleMaster', name: 'Marble Master', description: 'Polished marble and graphite lines.', bgTop: '#2C3038', bgBottom: '#16181D', surface: '#E9E7E2', surfaceAlt: '#DFDCD5', edge: '#9A9588', grid: '#555A63', p1: '#23272F', p1Dark: '#08090B', p2: '#F9F9F6', p2Dark: '#B7B9BE', accent: '#3B82F6', text: '#EEF0F4', glow: false },
  { id: 'zenGarden', name: 'Zen Garden', description: 'Raked sand and river stones.', bgTop: '#7A8F82', bgBottom: '#4C5F54', surface: '#EADFC6', surfaceAlt: '#E1D4B6', edge: '#BFAE86', grid: '#7C6F55', p1: '#3B3F46', p1Dark: '#16181B', p2: '#F3EFE4', p2Dark: '#B5AD97', accent: '#C0504D', text: '#F5F1E4', glow: false },
  { id: 'neonStrategy', name: 'Neon Strategy', description: 'Dark board with glowing stones.', bgTop: '#0D0A24', bgBottom: '#05030F', surface: '#120E31', surfaceAlt: '#18124A', edge: '#4B33C9', grid: '#4A3DB8', p1: '#2DF5FF', p1Dark: '#0B97A3', p2: '#FF3DB5', p2Dark: '#A3126F', accent: '#F9F871', text: '#E8E4FF', glow: true },
];

export const GOMOKU_STYLES: readonly BoardPieceStyle[] = [
  { id: 'traditional', name: 'Traditional', description: 'Classic black and white stones.' },
  { id: 'marble', name: 'Polished Marble', description: 'Veined polished stone.' },
  { id: 'metallic', name: 'Metallic', description: 'Brushed metal with a bright rim.' },
  { id: 'wooden', name: 'Wooden', description: 'Turned wood with visible grain.' },
  { id: 'crystal', name: 'Crystal', description: 'Faceted glass.' },
  { id: 'neon', name: 'Neon', description: 'Glowing orbs.' },
];

export function gomokuProfile(level: 'easy' | 'medium' | 'hard'): DifficultyProfile {
  if (level === 'easy') return { budget: { maxMs: 100, maxNodes: 3000, maxDepth: 1, yieldEvery: 16 }, minThinkSec: 0.4, winChance: 0.85, blockChance: 0.6, mistakeRate: 0, mistakeTop: 1, useSearch: false, randomTies: true, ttEntries: 1000 };
  if (level === 'medium') return { budget: { maxMs: 350, maxNodes: 30000, maxDepth: 3, yieldEvery: 16 }, minThinkSec: 0.6, winChance: 1, blockChance: 1, mistakeRate: 0.1, mistakeTop: 3, useSearch: true, randomTies: true, ttEntries: 30000 };
  return { budget: { maxMs: 1000, maxNodes: 300000, maxDepth: 8, yieldEvery: 16 }, minThinkSec: 0.7, winChance: 1, blockChance: 1, mistakeRate: 0, mistakeTop: 1, useSearch: true, randomTies: true, ttEntries: 80000 };
}
