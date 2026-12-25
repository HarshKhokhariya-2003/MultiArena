import type { TrackDefinition } from '../TrackDefinition';

/** Track 1: wide road, gentle corners, an easy clockwise loop. */
export const ROOKIE_CIRCUIT: TrackDefinition = {
  id: 'rookie', name: 'Rookie Circuit', difficulty: 'beginner', difficultyLabel: 'Easy',
  description: 'Wide roads, gentle corners and a short lap. The best place to learn the controls.',
  vertices: [[90, 760, 140], [640, 760, 170], [700, 420, 200], [470, 140, 170], [150, 190, 170], [60, 470, 170]],
  halfWidth: 74, surfaces: [], checkpoints: 8, defaultLaps: 3,
  theme: { id: 'rookie', ground: '#4FA24A', groundDetail: '#47953F', asphalt: '#43464F', asphaltLine: '#F2F2F2', kerbA: '#E63946', kerbB: '#FFFFFF', offroad: '#6DBB5C', offroadKind: 'grass', barrierA: '#E8E8E8', barrierB: '#C23B3B', dirt: '#A67C52', decor: 'tree' },
  unlock: { order: 1, coins: 0, unlockedByDefault: true },
};
