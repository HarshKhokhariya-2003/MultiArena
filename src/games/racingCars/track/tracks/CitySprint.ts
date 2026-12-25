import type { TrackDefinition } from '../TrackDefinition';

/** Track 2: city streets, right-angle corners and several straights. */
export const CITY_SPRINT: TrackDefinition = {
  id: 'city', name: 'City Sprint', difficulty: 'easy', difficultyLabel: 'Easy to Medium',
  description: 'Urban streets with sharp 90-degree corners and long straights between the buildings.',
  vertices: [[80, 880, 70], [560, 880, 70], [560, 690, 70], [800, 690, 70], [800, 280, 70], [520, 280, 70], [520, 480, 70], [300, 480, 70], [300, 100, 70], [80, 100, 70]],
  halfWidth: 58, surfaces: [], checkpoints: 10, defaultLaps: 3,
  theme: { id: 'city', ground: '#6C7078', groundDetail: '#62666E', asphalt: '#3A3D45', asphaltLine: '#FFD84A', kerbA: '#FFFFFF', kerbB: '#7A7F8A', offroad: '#8A8F98', offroadKind: 'gravel', barrierA: '#F2F2F2', barrierB: '#FF8A3D', dirt: '#8B6E4E', decor: 'building' },
  unlock: { order: 2, coins: 200, unlockedByDefault: true },
};
