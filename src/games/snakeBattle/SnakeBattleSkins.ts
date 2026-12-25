import type { RosterCharacter } from '../shared/characters/Roster';

export type SnakePattern = 'bands' | 'scales' | 'dots' | 'stripes' | 'diamond' | 'spots' | 'rainbow' | 'mist';
export type SnakeHeadShape = 'dragon' | 'round' | 'viper' | 'python' | 'cobra' | 'frost' | 'shadow' | 'runner';
export type EyeStyle = 'slit' | 'round' | 'glow' | 'sleepy' | 'wide';

export type SnakeSkin = RosterCharacter & {
  pattern: SnakePattern;
  head: SnakeHeadShape;
  eye: EyeStyle;
  eyeColor: string;
  /** Underside / outline colour. */
  belly: string;
  /** Boost trail and thumbnail glow colour. */
  glow: string;
  tail: 'point' | 'rattle' | 'fin' | 'flame' | 'spade';
};

/** Skins are purely cosmetic: every skin has identical gameplay numbers. The stat bars in the picker are hidden for snakes. */
const FLAT = { speed: 5, attack: 5, defense: 5, stamina: 5 };

export const SNAKE_SKINS: readonly SnakeSkin[] = [
  { id: 'crimson', name: 'Crimson Dragon', description: 'Horned head and ember-red scales that trail sparks when boosting.', stats: FLAT, primary: '#D7263D', secondary: '#FF8A3D', belly: '#7A0F1E', glow: '#FF6A3D', pattern: 'scales', head: 'dragon', eye: 'slit', eyeColor: '#FFD84A', tail: 'flame' },
  { id: 'ocean', name: 'Ocean Serpent', description: 'Sleek teal serpent with wave bands and a finned tail.', stats: FLAT, primary: '#1B9AAA', secondary: '#7FE3F0', belly: '#0B4F5B', glow: '#5BE0F2', pattern: 'bands', head: 'round', eye: 'round', eyeColor: '#FFFFFF', tail: 'fin' },
  { id: 'neon', name: 'Neon Viper', description: 'Glowing green viper with a diamond-patterned back.', stats: FLAT, primary: '#39FF14', secondary: '#0B2E0B', belly: '#0E5A0A', glow: '#8CFF6A', pattern: 'diamond', head: 'viper', eye: 'glow', eyeColor: '#FF2D95', tail: 'point' },
  { id: 'golden', name: 'Golden Python', description: 'Heavy golden python with chestnut blotches.', stats: FLAT, primary: '#E8B923', secondary: '#8A4B12', belly: '#9A6A0C', glow: '#FFE07A', pattern: 'spots', head: 'python', eye: 'round', eyeColor: '#2B1A05', tail: 'point' },
  { id: 'emerald', name: 'Emerald Cobra', description: 'Hooded cobra in deep emerald with pale stripes.', stats: FLAT, primary: '#0FA968', secondary: '#C9F5D9', belly: '#06573A', glow: '#4BF0A5', pattern: 'stripes', head: 'cobra', eye: 'slit', eyeColor: '#FFF27A', tail: 'point' },
  { id: 'frost', name: 'Frost Serpent', description: 'Crystal-blue scales that shed ice sparkles.', stats: FLAT, primary: '#9FD8FF', secondary: '#FFFFFF', belly: '#4C86B8', glow: '#D6F0FF', pattern: 'dots', head: 'frost', eye: 'wide', eyeColor: '#1A4E8A', tail: 'spade' },
  { id: 'shadow', name: 'Shadow Snake', description: 'Near-black body with a faint violet mist and a single glowing stare.', stats: FLAT, primary: '#2A2438', secondary: '#7B5BD6', belly: '#120F1B', glow: '#9A7BFF', pattern: 'mist', head: 'shadow', eye: 'glow', eyeColor: '#C9A6FF', tail: 'rattle' },
  { id: 'rainbow', name: 'Rainbow Runner', description: 'A cheerful snake whose body cycles through every colour.', stats: FLAT, primary: '#FF5CA8', secondary: '#FFD23F', belly: '#6A2A8A', glow: '#FFFFFF', pattern: 'rainbow', head: 'runner', eye: 'wide', eyeColor: '#2B1A4A', tail: 'point' },
];

export const DEFAULT_SKIN_P1 = 'crimson';
export const DEFAULT_SKIN_P2 = 'ocean';
export const SKIN_IDS: readonly string[] = SNAKE_SKINS.map(s => s.id);
export const findSkin = (id: unknown): SnakeSkin => SNAKE_SKINS.find(s => s.id === id) ?? SNAKE_SKINS[0];
