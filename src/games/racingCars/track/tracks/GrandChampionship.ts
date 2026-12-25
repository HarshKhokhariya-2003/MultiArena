import type { TrackDefinition } from '../TrackDefinition';

/** Track 6: a professional circuit with a long main straight, a hairpin and technical corner combinations. */
export const GRAND_CHAMPIONSHIP: TrackDefinition = {
  id: 'grand', name: 'Grand Championship', difficulty: 'expert', difficultyLabel: 'Expert',
  description: 'A full circuit: a very long main straight, a hairpin, fast sweepers and a technical chicane complex.',
  vertices: [[100, 900, 120], [740, 900, 110], [840, 760, 70], [700, 640, 60], [840, 520, 80], [820, 300, 110], [600, 220, 90], [640, 70, 90], [330, 70, 100], [220, 240, 80], [400, 340, 70], [300, 480, 90], [100, 560, 130]],
  halfWidth: 56, surfaces: [], checkpoints: 14, defaultLaps: 3,
  theme: { id: 'grand', ground: '#3C5A3F', groundDetail: '#365239', asphalt: '#35373D', asphaltLine: '#FFFFFF', kerbA: '#E63946', kerbB: '#FFFFFF', offroad: '#5C8A5F', offroadKind: 'grass', barrierA: '#FFFFFF', barrierB: '#1D3F8C', dirt: '#8F7A58', decor: 'stand' },
  unlock: { order: 6, coins: 2000, unlockedByDefault: true },
};
