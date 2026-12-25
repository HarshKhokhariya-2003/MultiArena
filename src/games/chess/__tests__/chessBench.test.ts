import { SeededRandom } from '../../shared/ai/SeededRandom';
import { CHESS_PROFILES, searchBestMove, type ChessDifficulty } from '../ChessAI';
import { parseFen, startPosition } from '../ChessNotation';

/** Records real search timings (Node/Jest, not a phone). Run with `jest chessBench --verbose` to see them. */
describe('AI search timing (measured, desktop Node)', () => {
  const positions = { start: startPosition(), middlegame: parseFen('r1bq1rk1/pp2bppp/2n1pn2/2pp4/3P1B2/2PBPN2/PP1N1PPP/R2QK2R w KQ - 0 8')! };
  for (const level of Object.keys(CHESS_PROFILES) as ChessDifficulty[]) {
    it(`${level} answers within its budget`, async () => {
      for (const [name, pos] of Object.entries(positions)) {
        const t = Date.now();
        const r = await searchBestMove(pos, level, { cancelled: false }, new SeededRandom(5));
        const ms = Date.now() - t;
        // eslint-disable-next-line no-console
        console.log(`chess-ai ${level} ${name}: depth ${r?.depth} nodes ${r?.nodes} ${ms}ms (${r ? Math.round((r.nodes / Math.max(1, ms)) * 1000) : 0} nps)`);
        expect(r).not.toBeNull();
        expect(ms).toBeLessThan(CHESS_PROFILES[level].timeMs + 800);
      }
    }, 20000);
  }
});
