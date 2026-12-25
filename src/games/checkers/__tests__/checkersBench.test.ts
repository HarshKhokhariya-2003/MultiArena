import { SeededRandom } from '../../shared/ai/SeededRandom';
import { CHECKERS_PROFILES, searchCheckers, type CheckersDifficulty } from '../CheckersAI';
import { initialPosition } from '../CheckersRules';

/** Records real search timings (Node/Jest, not a phone). */
describe('Checkers AI search timing (measured, desktop Node)', () => {
  for (const variant of ['american', 'international'] as const) {
    for (const level of Object.keys(CHECKERS_PROFILES) as CheckersDifficulty[]) {
      it(`${variant} ${level} answers within its budget`, async () => {
        const t = Date.now();
        const r = await searchCheckers(initialPosition(variant), level, { cancelled: false }, new SeededRandom(5));
        const ms = Date.now() - t;
        // eslint-disable-next-line no-console
        console.log(`checkers-ai ${variant} ${level}: depth ${r?.depth} nodes ${r?.nodes} ${ms}ms`);
        expect(r).not.toBeNull();
        expect(ms).toBeLessThan(CHECKERS_PROFILES[level].timeMs + 800);
      }, 20000);
    }
  }
});
