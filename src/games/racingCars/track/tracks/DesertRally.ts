import type { TrackDefinition } from '../TrackDefinition';

/** Track 3: long sweeping turns, with two dirt stretches that cut grip. */
export const DESERT_RALLY: TrackDefinition = {
  id: 'desert', name: 'Desert Rally', difficulty: 'medium', difficultyLabel: 'Medium',
  description: 'Sandstone canyons and long sweeping bends. Two dirt sections have much less grip.',
  vertices: [[140, 840, 130], [640, 880, 170], [820, 560, 230], [540, 420, 200], [800, 150, 160], [330, 100, 230], [70, 400, 240], [330, 620, 190]],
  halfWidth: 64,
  surfaces: [{ from: 0.2, to: 0.34, kind: 'dirt' }, { from: 0.62, to: 0.78, kind: 'dirt' }],
  checkpoints: 10, defaultLaps: 3,
  theme: { id: 'desert', ground: '#D9A862', groundDetail: '#CF9C54', asphalt: '#4A4642', asphaltLine: '#F5E6C8', kerbA: '#C0532B', kerbB: '#F5E6C8', offroad: '#E2BB78', offroadKind: 'sand', barrierA: '#B8683A', barrierB: '#8C4A27', dirt: '#B07C45', decor: 'cactus' },
  unlock: { order: 3, coins: 500, unlockedByDefault: true },
};
