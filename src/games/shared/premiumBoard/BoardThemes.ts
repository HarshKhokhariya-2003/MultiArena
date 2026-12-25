export type BoardMaterial = 'wood' | 'marble' | 'glass' | 'stone' | 'neon' | 'metal' | 'plain';

export interface BoardTheme {
  id: string;
  name: string;
  description: string;
  material: BoardMaterial;
  /** Frame colours: light (top edge), mid, dark (shadow side). */
  frame: [string, string, string];
  lightSquare: string;
  darkSquare: string;
  /** Screen background behind the board. */
  table: [string, string];
  /** Engraved coordinate / grid line colour. */
  ink: string;
  /** Selection, last-move and legal-move colours. */
  select: string;
  lastMove: string;
  hint: string;
  check: string;
}

const common = { select: '#FFD54A', lastMove: '#FFE066', hint: '#36C46F', check: '#FF4D4D' };

/** Six original chess board looks. All keep strong light/dark square contrast so pieces stay readable. */
export const CHESS_BOARD_THEMES: readonly BoardTheme[] = [
  { id: 'walnut', name: 'Classic Walnut', description: 'Dark walnut and warm maple.', material: 'wood', frame: ['#8A5632', '#5E3720', '#3A2012'], lightSquare: '#EBCB97', darkSquare: '#A9703E', table: ['#2B1A12', '#170E09'], ink: '#F3DFB8', ...common },
  { id: 'marble', name: 'Royal Marble', description: 'Black and white marble with gold.', material: 'marble', frame: ['#E3C46A', '#B8923A', '#7C5E1E'], lightSquare: '#F1EEE8', darkSquare: '#4B4B55', table: ['#1B1B22', '#0E0E12'], ink: '#F6E7B0', ...common },
  { id: 'championship', name: 'Championship', description: 'Clean tournament green and cream.', material: 'plain', frame: ['#3E5C48', '#2C4435', '#1B2D22'], lightSquare: '#EEEED2', darkSquare: '#769656', table: ['#1F2A24', '#121915'], ink: '#EEEED2', ...common },
  { id: 'glass', name: 'Modern Glass', description: 'Frosted glass in cool blue.', material: 'glass', frame: ['#BFD6EA', '#8FB0CC', '#5B7C99'], lightSquare: '#DCEBF7', darkSquare: '#6E97BB', table: ['#16283A', '#0B1520'], ink: '#EAF4FC', ...common },
  { id: 'kingdom', name: 'Ancient Kingdom', description: 'Weathered sandstone and slate.', material: 'stone', frame: ['#7C7468', '#5A5349', '#38332C'], lightSquare: '#CFC6B2', darkSquare: '#6C6556', table: ['#262019', '#14110D'], ink: '#E9DFC6', ...common },
  { id: 'neon', name: 'Neon Strategy', description: 'Dark futuristic grid with glowing lines.', material: 'neon', frame: ['#2A2358', '#1B1640', '#0E0B26'], lightSquare: '#3A3A66', darkSquare: '#14142B', table: ['#0C0A1E', '#05040F'], ink: '#7DF9FF', select: '#FF4FD8', lastMove: '#7DF9FF', hint: '#7DFF9B', check: '#FF4D6D' },
];

/** Six original checkers board looks. Pieces sit on the dark squares, so those stay the clear contrast surface. */
export const CHECKERS_BOARD_THEMES: readonly BoardTheme[] = [
  { id: 'classicWood', name: 'Classic Wood', description: 'Honey oak and dark stain.', material: 'wood', frame: ['#9A6B3C', '#6F4524', '#412712'], lightSquare: '#E9C894', darkSquare: '#7B4A28', table: ['#2A1B12', '#150D08'], ink: '#F1DDB4', ...common },
  { id: 'walnut', name: 'Royal Walnut', description: 'Rich walnut with cream squares.', material: 'wood', frame: ['#6B3E26', '#4A2817', '#2B160B'], lightSquare: '#E7D3AE', darkSquare: '#5A3320', table: ['#241410', '#120A07'], ink: '#EBD6AE', ...common },
  { id: 'marble', name: 'Black Marble', description: 'Polished black and white marble.', material: 'marble', frame: ['#555560', '#33333C', '#18181E'], lightSquare: '#E9E6DF', darkSquare: '#26262E', table: ['#17171C', '#0B0B0E'], ink: '#D9D9E0', ...common },
  { id: 'championship', name: 'Championship Board', description: 'Tournament green and buff.', material: 'plain', frame: ['#2F5D44', '#214534', '#122B20'], lightSquare: '#EDE5C9', darkSquare: '#4F7F5E', table: ['#17261E', '#0B140F'], ink: '#EDE5C9', ...common },
  { id: 'metal', name: 'Metallic Arena', description: 'Brushed steel and graphite.', material: 'metal', frame: ['#A9B2BD', '#6F7885', '#3B424C'], lightSquare: '#C9D1DA', darkSquare: '#3F4651', table: ['#1A1E24', '#0C0E12'], ink: '#E8EDF2', ...common },
  { id: 'neon', name: 'Neon Arcade', description: 'Dark board with glowing squares.', material: 'neon', frame: ['#3A1F66', '#27134A', '#130A26'], lightSquare: '#2B2150', darkSquare: '#150F2E', table: ['#0C0818', '#05030C'], ink: '#FF7AF0', select: '#7DF9FF', lastMove: '#FF7AF0', hint: '#7DFF9B', check: '#FF4D6D' },
];

export const findTheme = (list: readonly BoardTheme[], id: unknown): BoardTheme => list.find(t => t.id === id) ?? list[0];
