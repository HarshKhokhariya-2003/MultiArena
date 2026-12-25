import type { RosterCharacter } from '../shared/characters/Roster';

export type BasketballDesign = RosterCharacter & { seam: string; accent: string; pattern: 'classic' | 'panel' | 'stripe' | 'neon' | 'galaxy' | 'frost' };
const eq = { speed: 5, attack: 5, defense: 5, stamina: 5 };
const mk = (id: string, name: string, description: string, primary: string, seam: string, accent: string, pattern: BasketballDesign['pattern']): BasketballDesign =>
  ({ id, name, description, stats: eq, primary, secondary: seam, seam, accent, pattern });

/** Eight cosmetic basketballs. Size, weight and bounce are identical for all of them. */
export const BASKETBALLS: readonly BasketballDesign[] = [
  mk('classic', 'Classic Orange', 'The familiar orange ball with black seams.', '#F28A2E', '#1B1B1B', '#FFC48A', 'classic'),
  mk('midnight', 'Midnight Black', 'A matte black ball with silver seams.', '#22242B', '#C9CED8', '#5A6070', 'panel'),
  mk('crimson', 'Crimson Pro', 'Deep red with bold white seams.', '#C8283A', '#FFFFFF', '#FF8A96', 'stripe'),
  mk('ocean', 'Ocean Blue', 'A cool blue ball with light seams.', '#2A74D6', '#E8F3FF', '#8CC0FF', 'panel'),
  mk('golden', 'Golden Elite', 'A shining gold ball for champions.', '#E8B730', '#6B4300', '#FFF0A6', 'classic'),
  mk('neon', 'Neon Street', 'Dark ball with glowing green seams.', '#15171F', '#39FF88', '#FF3DA1', 'neon'),
  mk('galaxy', 'Galaxy Edition', 'Deep purple with a field of stars.', '#34196B', '#E7B8FF', '#FFD9A8', 'galaxy'),
  mk('frost', 'Frost Champion', 'Icy white and blue.', '#DDF1FF', '#3C86B8', '#9ED6FF', 'frost'),
];
export const BALL_IDS: readonly string[] = BASKETBALLS.map(b => b.id);
export const findBasketball = (id: string): BasketballDesign => BASKETBALLS.find(b => b.id === id) ?? BASKETBALLS[0];
