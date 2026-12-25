import type { CategoryFilter, GameCategory } from './gameTypes';

export const CATEGORY_LABELS: Record<GameCategory, string> = {
  sports: 'Sports',
  action: 'Action',
  strategy: 'Strategy',
  puzzle: 'Puzzle',
  reaction: 'Reaction',
  board: 'Board Games',
};

/** Order shown in filter chips and on the home screen. */
export const CATEGORY_ORDER: readonly GameCategory[] = ['action', 'sports', 'strategy', 'puzzle', 'reaction', 'board'];

export const CATEGORY_FILTERS: ReadonlyArray<{ key: CategoryFilter; label: string }> = [
  { key: 'all', label: 'All Games' },
  ...CATEGORY_ORDER.map(key => ({ key, label: CATEGORY_LABELS[key] })),
];
