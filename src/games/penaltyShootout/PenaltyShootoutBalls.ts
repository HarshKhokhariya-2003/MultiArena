import type { RosterCharacter } from '../shared/characters/Roster';

export type BallPattern = 'classic' | 'stripes' | 'waves' | 'star' | 'neon' | 'street' | 'galaxy' | 'frost';
export type FootballDesign = RosterCharacter & { pattern: BallPattern; accent: string };

const eq = { speed: 5, attack: 5, defense: 5, stamina: 5 };
const mk = (id: string, name: string, description: string, primary: string, secondary: string, accent: string, pattern: BallPattern): FootballDesign =>
  ({ id, name, description, stats: eq, primary, secondary, accent, pattern });

/** Eight cosmetic footballs. Every one uses the same mass, size and bounce: the design never changes the physics. */
export const FOOTBALLS: readonly FootballDesign[] = [
  mk('classic', 'Classic White', 'The traditional white ball with dark panels.', '#F7F7F2', '#2B2D42', '#C9CCD6', 'classic'),
  mk('crimson', 'Crimson Strike', 'Bold red stripes across a white ball.', '#F5F5F5', '#D62839', '#7A1020', 'stripes'),
  mk('ocean', 'Ocean Pro', 'Flowing blue waves on a pale body.', '#E8F4FF', '#1E6FD9', '#0B3A7A', 'waves'),
  mk('golden', 'Golden Champion', 'A gold ball with a champion star.', '#F5C542', '#7A4B00', '#FFF2B0', 'star'),
  mk('neon', 'Neon Pulse', 'Dark panels with glowing neon seams.', '#1B1B2F', '#39FF88', '#FF3DA1', 'neon'),
  mk('street', 'Street Edition', 'A scuffed orange street ball with bold patches.', '#FF8A3D', '#2B2D42', '#FFD9B8', 'street'),
  mk('galaxy', 'Galaxy Ball', 'Deep space purple with scattered stars.', '#3A1C71', '#D76D77', '#FFAF7B', 'galaxy'),
  mk('frost', 'Frost Elite', 'Icy blue crystals on white.', '#EAF7FF', '#6EC6F5', '#2A7FB5', 'frost'),
];

export const FOOTBALL_IDS: readonly string[] = FOOTBALLS.map(b => b.id);
export const findFootball = (id: string): FootballDesign => FOOTBALLS.find(b => b.id === id) ?? FOOTBALLS[0];
