export type KeeperDesign = {
  id: string;
  name: string;
  description: string;
  jersey: string;
  shorts: string;
  gloves: string;
  skin: string;
  hair: string;
  trim: string;
};

/** Six cosmetic goalkeepers. They share one set of physical limits; only the look differs. */
export const KEEPERS: readonly KeeperDesign[] = [
  { id: 'classic', name: 'Classic Keeper', description: 'A traditional green jersey.', jersey: '#2DBE4E', shorts: '#1B1B2F', gloves: '#FFD84A', skin: '#F2C29B', hair: '#3B2A20', trim: '#FFFFFF' },
  { id: 'street', name: 'Street Guardian', description: 'Loose orange street kit.', jersey: '#FF8A3D', shorts: '#2B2D42', gloves: '#F5F5F5', skin: '#C68A5E', hair: '#111111', trim: '#2B2D42' },
  { id: 'pro', name: 'Championship Pro', description: 'Deep blue pro kit with white trim.', jersey: '#1E4FD9', shorts: '#F5F5F5', gloves: '#FF3D5A', skin: '#E8B48A', hair: '#6B4A2B', trim: '#F5F5F5' },
  { id: 'neon', name: 'Neon Defender', description: 'Glowing magenta and black.', jersey: '#FF3DA1', shorts: '#14141F', gloves: '#39FF88', skin: '#F2C29B', hair: '#39FF88', trim: '#39FF88' },
  { id: 'arctic', name: 'Arctic Keeper', description: 'Icy white and sky blue.', jersey: '#BFE6FF', shorts: '#2A7FB5', gloves: '#FFFFFF', skin: '#F7D6BD', hair: '#D9E8F5', trim: '#2A7FB5' },
  { id: 'golden', name: 'Golden Guardian', description: 'A gold shirt for a golden save.', jersey: '#F5C542', shorts: '#7A4B00', gloves: '#2B2D42', skin: '#A86B45', hair: '#1A1209', trim: '#7A4B00' },
];

export const KEEPER_IDS: readonly string[] = KEEPERS.map(k => k.id);
export const findKeeper = (id: string): KeeperDesign => KEEPERS.find(k => k.id === id) ?? KEEPERS[0];
