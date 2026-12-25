import type { RosterArena } from '../shared/characters/Roster';

export type SwordArena = RosterArena & {
  palette: { bgTop: string; bgBottom: string; floor: string; floorAlt: string; trim: string; accent: string; deco: string };
};

/** Same fighting rectangle and rules in every arena; only the look changes. */
export const SWORD_ARENAS: readonly SwordArena[] = [
  { id: 'courtyard', name: 'Medieval Courtyard', description: 'Flagstones, banners and castle walls.', physics: 'Same floor and rules in every arena.',
    palette: { bgTop: '#3A4254', bgBottom: '#1D222D', floor: '#8C8A82', floorAlt: '#7B7970', trim: '#D8D2BE', accent: '#C0392B', deco: '#555C6E' } },
  { id: 'bamboo', name: 'Bamboo Temple', description: 'A quiet wooden deck among tall bamboo.', physics: 'Same floor and rules in every arena.',
    palette: { bgTop: '#2F5B3E', bgBottom: '#16301F', floor: '#B8935A', floorAlt: '#A67F49', trim: '#5A3C1E', accent: '#E8F0D0', deco: '#3F7A52' } },
  { id: 'desert', name: 'Desert Fortress', description: 'Sandstone under a burning sky.', physics: 'Same floor and rules in every arena.',
    palette: { bgTop: '#E0924A', bgBottom: '#8F4E26', floor: '#D8B77A', floorAlt: '#C9A566', trim: '#7A4E26', accent: '#FFE2A0', deco: '#B8703A' } },
  { id: 'moonlight', name: 'Moonlight Arena', description: 'A marble platform lit by a silver moon.', physics: 'Same floor and rules in every arena.',
    palette: { bgTop: '#101A38', bgBottom: '#060A1A', floor: '#5E6B8F', floorAlt: '#52607F', trim: '#C9D4F5', accent: '#9FC3FF', deco: '#27365F' } },
];
export const DEFAULT_SWORD_ARENA = 'courtyard';
export const findSwordArena = (id: unknown): SwordArena => SWORD_ARENAS.find(a => a.id === id) ?? SWORD_ARENAS[0];
