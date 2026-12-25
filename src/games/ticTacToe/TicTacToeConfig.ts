import type { BoardTheme, BoardPieceStyle } from '../shared/board/BoardTheme';
import type { BoardConfiguration } from '../shared/turnBased/BoardTypes';
import type { DifficultyProfile } from '../shared/strategyAI/AIPlan';

export const TTT_BOARDS = [
  { id: 'classic', name: 'Classic', size: 3, winLength: 3, description: '3 × 3, three in a row' },
  { id: 'advanced', name: 'Advanced', size: 4, winLength: 4, description: '4 × 4, four in a row' },
  { id: 'expert', name: 'Expert', size: 5, winLength: 4, description: '5 × 5, four in a row' },
] as const;
export type TttBoardId = (typeof TTT_BOARDS)[number]['id'];
export const tttBoard = (id: unknown): (typeof TTT_BOARDS)[number] => TTT_BOARDS.find(b => b.id === id) ?? TTT_BOARDS[0];
export const tttConfiguration = (id: unknown): BoardConfiguration => {
  const b = tttBoard(id);
  return { width: b.size, height: b.size, winLength: b.winLength, gravity: false, exact: false };
};

export const TTT_THEMES: readonly BoardTheme[] = [
  { id: 'arcadeFlat', name: 'Arcade Flat', description: 'Flat colour, thick black lines.', bgTop: '#DC8A6A', bgBottom: '#DC8A6A', surface: '#DC8A6A', surfaceAlt: '#DC8A6A', edge: '#0B0B0F', grid: '#0B0B0F', p1: '#EF5148', p1Dark: '#0B0B0F', p2: '#1FA3EA', p2Dark: '#0B0B0F', accent: '#FFFFFF', text: '#0B0B0F', glow: false },
  { id: 'modernMinimal', name: 'Modern Minimal', description: 'Clean white, soft grey, bold marks.', bgTop: '#F4F6FA', bgBottom: '#DDE3EC', surface: '#FFFFFF', surfaceAlt: '#F0F3F8', edge: '#C9D1DE', grid: '#9AA5B8', p1: '#1D2A44', p1Dark: '#0E1626', p2: '#F0566B', p2Dark: '#B02B40', accent: '#3B82F6', text: '#1D2A44', glow: false },
  { id: 'neonArcade', name: 'Neon Arcade', description: 'Dark grid, glowing marks.', bgTop: '#120A2B', bgBottom: '#07041A', surface: '#160D36', surfaceAlt: '#1D1245', edge: '#5B34D6', grid: '#6A4BFF', p1: '#27E8FF', p1Dark: '#0A8FA3', p2: '#FF3FA8', p2Dark: '#A3166B', accent: '#F9F871', text: '#EDE9FF', glow: true },
  { id: 'marbleElite', name: 'Marble Elite', description: 'Polished stone, gold lines.', bgTop: '#2A2D34', bgBottom: '#16181D', surface: '#E8E6E1', surfaceAlt: '#DAD7D0', edge: '#B8963E', grid: '#B8963E', p1: '#232A36', p1Dark: '#0F131A', p2: '#A63A3A', p2Dark: '#6B1F1F', accent: '#E6C35C', text: '#F5EFD9', glow: false },
  { id: 'chalkboard', name: 'Chalkboard', description: 'Slate board, chalk strokes.', bgTop: '#2F4A3F', bgBottom: '#1F332B', surface: '#2B3F37', surfaceAlt: '#32483F', edge: '#6B4C2E', grid: '#E9EFE6', p1: '#F5F1E3', p1Dark: '#CFC9B5', p2: '#FFD166', p2Dark: '#C99A2E', accent: '#7BE0AD', text: '#F2F5EE', glow: false },
];

export const TTT_STYLES: readonly BoardPieceStyle[] = [
  { id: 'classic', name: 'Classic', description: 'Plain X and O.' },
  { id: 'metallic', name: 'Metallic', description: 'Brushed steel and copper.' },
  { id: 'neon', name: 'Neon', description: 'Glowing tubes.' },
  { id: 'wooden', name: 'Wooden', description: 'Carved wood with grain.' },
  { id: 'crystal', name: 'Crystal', description: 'Faceted translucent glass.' },
  { id: 'starMoon', name: 'Star & Moon', description: 'A star against a crescent moon.' },
];

/** Search settings per board and level. Easy mostly plays random moves; Hard on the classic board searches everything. */
export function tttProfile(boardId: string, level: 'easy' | 'medium' | 'hard'): DifficultyProfile {
  const classic = boardId === 'classic';
  if (level === 'easy') return { budget: { maxMs: 100, maxNodes: 4000, maxDepth: 2 }, minThinkSec: 0.35, winChance: 0.6, blockChance: 0.45, mistakeRate: 0, mistakeTop: 1, useSearch: false, randomTies: true, ttEntries: 2000 };
  if (level === 'medium') return { budget: { maxMs: 250, maxNodes: 40000, maxDepth: classic ? 4 : 3 }, minThinkSec: 0.5, winChance: 1, blockChance: 0.9, mistakeRate: 0.18, mistakeTop: 3, useSearch: true, randomTies: true, ttEntries: 20000 };
  if (classic) return { budget: { maxMs: 1000, maxNodes: 2_000_000, maxDepth: 9 }, minThinkSec: 0.6, winChance: 1, blockChance: 1, mistakeRate: 0, mistakeTop: 1, useSearch: true, randomTies: true, ttEntries: 80000 };
  return { budget: { maxMs: boardId === 'advanced' ? 900 : 700, maxNodes: 400000, maxDepth: boardId === 'advanced' ? 8 : 6 }, minThinkSec: 0.6, winChance: 1, blockChance: 1, mistakeRate: 0, mistakeTop: 1, useSearch: true, randomTies: true, ttEntries: 80000 };
}

export const TTT_OPTION = {
  board: 'board', bestOf: 'bestOf', turnTimer: 'turnTimer', practice: 'practice', undo: 'undo', hints: 'hints',
} as const;
