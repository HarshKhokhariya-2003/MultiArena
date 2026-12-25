import type { TrackDefinition } from '../TrackDefinition';

/** Track 4: narrower, winding road through the trees, with a few wider passing zones. */
export const FOREST_RUN: TrackDefinition = {
  id: 'forest', name: 'Forest Run', difficulty: 'medium', difficultyLabel: 'Medium',
  description: 'A winding forest road, narrow in places and wider in others, with curved lines for overtaking.',
  vertices: [[130, 880, 150, 52], [600, 890, 170, 52], [800, 650, 190, 46], [620, 430, 130, 42], [830, 250, 130, 46], [560, 70, 160, 54], [270, 150, 140, 62], [130, 400, 170, 56], [360, 620, 130, 46]],
  halfWidth: 52, surfaces: [], checkpoints: 12, defaultLaps: 3,
  theme: { id: 'forest', ground: '#2F6B3A', groundDetail: '#295E33', asphalt: '#4A4B50', asphaltLine: '#E8E4D0', kerbA: '#7A5A3A', kerbB: '#B49468', offroad: '#3F7F48', offroadKind: 'grass', barrierA: '#7A5A3A', barrierB: '#4E3A24', dirt: '#8A6A44', decor: 'pine' },
  unlock: { order: 4, coins: 800, unlockedByDefault: true },
};
