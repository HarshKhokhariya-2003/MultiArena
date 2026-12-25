import type { TrackDefinition } from '../TrackDefinition';

/** Track 5: snow-covered corners with low-grip stretches where a controlled drift pays off. */
export const SNOW_DRIFT: TrackDefinition = {
  id: 'snow', name: 'Snow Drift', difficulty: 'hard', difficultyLabel: 'Hard',
  description: 'Snow-packed bends with icy stretches that reward a controlled slide, and punish a clumsy one.',
  vertices: [[100, 850, 110], [560, 850, 130], [800, 700, 120], [800, 400, 110], [560, 250, 100], [650, 80, 100], [250, 80, 120], [130, 280, 110], [330, 430, 100], [140, 610, 110]],
  halfWidth: 56,
  surfaces: [{ from: 0.14, to: 0.26, kind: 'snow' }, { from: 0.44, to: 0.54, kind: 'ice' }, { from: 0.66, to: 0.8, kind: 'snow' }],
  checkpoints: 12, defaultLaps: 3,
  theme: { id: 'snow', ground: '#E8F1F8', groundDetail: '#D9E6F0', asphalt: '#5A6270', asphaltLine: '#FFFFFF', kerbA: '#2D7FD3', kerbB: '#FFFFFF', offroad: '#F4F9FC', offroadKind: 'snow', barrierA: '#2D7FD3', barrierB: '#FFFFFF', dirt: '#B9C7D3', decor: 'snowpine' },
  unlock: { order: 5, coins: 1200, unlockedByDefault: true },
};
