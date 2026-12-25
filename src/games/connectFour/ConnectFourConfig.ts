import type { BoardPieceStyle, BoardTheme } from '../shared/board/BoardTheme';
import type { DifficultyProfile } from '../shared/strategyAI/AIPlan';
import type { BoardConfiguration } from '../shared/turnBased/BoardTypes';

export const C4_BOARDS = [
  { id: 'classic', name: 'Classic', width: 7, height: 6, winLength: 4, description: '7 × 6, connect four' },
  { id: 'compact', name: 'Compact', width: 6, height: 5, winLength: 4, description: '6 × 5, connect four' },
  { id: 'advanced', name: 'Advanced', width: 9, height: 7, winLength: 5, description: '9 × 7, connect five' },
] as const;
export const c4Board = (id: unknown): (typeof C4_BOARDS)[number] => C4_BOARDS.find(b => b.id === id) ?? C4_BOARDS[0];
export const c4Configuration = (id: unknown): BoardConfiguration => {
  const b = c4Board(id);
  return { width: b.width, height: b.height, winLength: b.winLength, gravity: true, exact: false };
};

export const C4_THEMES: readonly BoardTheme[] = [
  { id: 'classicBlue', name: 'Classic Blue', description: 'The familiar blue frame.', bgTop: '#1B3A8C', bgBottom: '#0E2260', surface: '#2456D6', surfaceAlt: '#1D49BA', edge: '#143A9A', grid: '#0C2B7A', p1: '#F4C20D', p1Dark: '#B88A00', p2: '#E53935', p2Dark: '#9C1F1B', accent: '#FFFFFF', text: '#FFFFFF', glow: false },
  { id: 'woodenDeluxe', name: 'Wooden Deluxe', description: 'Walnut frame, ivory and ebony.', bgTop: '#4A2F1A', bgBottom: '#2E1C0F', surface: '#8A5A33', surfaceAlt: '#7A4E2B', edge: '#5C3A1E', grid: '#3A2312', p1: '#F1E3C4', p1Dark: '#BCA676', p2: '#2A1B12', p2Dark: '#0E0805', accent: '#FFD27A', text: '#FFF1D8', glow: false },
  { id: 'neonGrid', name: 'Neon Grid', description: 'Dark frame, glowing rings.', bgTop: '#0F0B26', bgBottom: '#06040F', surface: '#14103A', surfaceAlt: '#1B1650', edge: '#5B3BFF', grid: '#3A2A9E', p1: '#2DF5FF', p1Dark: '#0B97A3', p2: '#FF3DB5', p2Dark: '#A3126F', accent: '#F9F871', text: '#E8E4FF', glow: true },
  { id: 'metallicChampionship', name: 'Metallic Championship', description: 'Brushed steel, gold and silver.', bgTop: '#2B3038', bgBottom: '#15181D', surface: '#58606E', surfaceAlt: '#4B5260', edge: '#8A93A3', grid: '#2B3038', p1: '#E8C65A', p1Dark: '#A07A14', p2: '#C9D1DB', p2Dark: '#808996', accent: '#FFFFFF', text: '#F2F4F8', glow: false },
  { id: 'candyArcade', name: 'Candy Arcade', description: 'Bright pastel frame, sweet discs.', bgTop: '#FF8CC8', bgBottom: '#B06BFF', surface: '#FFE3F2', surfaceAlt: '#FFD3EA', edge: '#FF5FAE', grid: '#E985C0', p1: '#00C2A8', p1Dark: '#007F6D', p2: '#FF7A1A', p2Dark: '#B54D00', accent: '#5B2A86', text: '#4A1D70', glow: false },
];

export const C4_STYLES: readonly BoardPieceStyle[] = [
  { id: 'classicSolid', name: 'Classic Solid', description: 'Smooth plastic disc.' },
  { id: 'metallicCoin', name: 'Metallic Coin', description: 'Milled-edge metal coin.' },
  { id: 'neonRing', name: 'Neon Ring', description: 'A glowing ring.' },
  { id: 'woodenToken', name: 'Wooden Token', description: 'Turned wood with grain.' },
  { id: 'crystalDisc', name: 'Crystal Disc', description: 'Faceted translucent disc.' },
  { id: 'championshipMedal', name: 'Championship Medal', description: 'Engraved medal with a star.' },
];

export function c4Profile(boardId: string, level: 'easy' | 'medium' | 'hard'): DifficultyProfile {
  const big = boardId === 'advanced';
  if (level === 'easy') return { budget: { maxMs: 120, maxNodes: 4000, maxDepth: 2 }, minThinkSec: 0.4, winChance: 0.75, blockChance: 0.4, mistakeRate: 0, mistakeTop: 1, useSearch: false, randomTies: true, ttEntries: 2000 };
  if (level === 'medium') return { budget: { maxMs: 300, maxNodes: 60000, maxDepth: big ? 3 : 5 }, minThinkSec: 0.55, winChance: 1, blockChance: 1, mistakeRate: 0.12, mistakeTop: 3, useSearch: true, randomTies: true, ttEntries: 30000 };
  return { budget: { maxMs: big ? 900 : 1000, maxNodes: 900000, maxDepth: big ? 7 : 12 }, minThinkSec: 0.65, winChance: 1, blockChance: 1, mistakeRate: 0, mistakeTop: 1, useSearch: true, randomTies: true, ttEntries: 120000 };
}
