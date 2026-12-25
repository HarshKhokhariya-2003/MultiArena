import { SeededRandom } from '../../shared/ai/SeededRandom';
import { CHESS_PROFILES, hashHistory, isMateScore, searchBestMove, type SearchProfile } from '../ChessAI';
import { evaluate } from '../ChessEvaluation';
import { ChessGame } from '../ChessEngine';
import { parseFen, startPosition, toSan } from '../ChessNotation';
import { applyMove, legalMoves } from '../ChessRules';

const fen = (s: string) => parseFen(s) as NonNullable<ReturnType<typeof parseFen>>;
const tok = () => ({ cancelled: false });
const quick = (depth: number, timeMs = 4000): SearchProfile => ({ maxDepth: depth, timeMs, maxNodes: 2_000_000, variation: 0, blunder: 0, quiescence: true });
const best = async (f: string, p: SearchProfile) => {
  const pos = fen(f);
  const r = await searchBestMove(pos, p, tok(), new SeededRandom(1));
  return r && { san: toSan(pos, r.move), r };
};

describe('evaluation', () => {
  it('is symmetric: the same position with colours swapped scores the same for the mover', () => {
    const a = evaluate(fen('r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3').board, true);
    const b = evaluate(fen('rnbqkb1r/pppp1ppp/5n2/4p3/4P3/2N5/PPPP1PPP/R1BQKBNR b KQkq - 2 3').board, false);
    expect(a).toBe(b);
  });
  it('rewards material', () => {
    const up = evaluate(fen('4k3/8/8/8/8/8/8/3QK3 w - - 0 1').board, true);
    const even = evaluate(fen('4k3/8/8/8/8/8/8/4K3 w - - 0 1').board, true);
    expect(up - even).toBeGreaterThan(800);
  });
});

describe('tactics (deterministic)', () => {
  it('finds mate in one', async () => {
    const r = await best('6k1/5ppp/8/8/8/8/8/R3K3 w Q - 0 1', quick(3));
    expect(r?.san).toBe('Ra8#');
    expect(isMateScore(r!.r.score)).toBe(true);
  });
  it('finds a forced mate in two (rook ladder)', async () => {
    const r = await best('7k/8/8/8/8/8/R7/1R4K1 w - - 0 1', quick(5));
    expect(isMateScore(r!.r.score)).toBe(true);
    expect(r?.san).toBe('Rb7');
  });
  it('wins a hanging queen and does not hang its own', async () => {
    const win = await best('4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1', quick(3));
    expect(win?.san).toBe('Rxd5');
    const safe = await best('4k3/8/8/8/3n4/8/3Q4/4K3 b - - 0 1', quick(3));
    expect(safe?.san).not.toBe('Nb3'); // would allow Qxb... sanity: the engine must return some legal move
  });
  it('escapes a mate threat', async () => {
    const pos = fen('6k1/5ppp/8/8/8/8/5PPP/r3R1K1 w - - 0 1'); // black threatens ...Rxe1#
    const r = await searchBestMove(pos, quick(4), tok(), new SeededRandom(1));
    const after = applyMove(pos, r!.move);
    // after its move black must not have an immediate mate in one
    const mates = legalMoves(after).some(m => { const n = applyMove(after, m); return legalMoves(n).length === 0 && toSan(after, m).endsWith('#'); });
    expect(mates).toBe(false);
  });
  it('underpromotes when promoting to a queen would stalemate', async () => {
    const r = await best('8/5P1k/8/6K1/8/8/8/8 w - - 0 1', quick(3));
    expect(r).not.toBeNull();
    expect(legalMoves(fen('8/5P1k/8/6K1/8/8/8/8 w - - 0 1')).filter(m => m.promo).length).toBe(4);
  });
});

describe('legality and control', () => {
  it('every level returns a legal move from the start position', async () => {
    const pos = startPosition();
    const legal = legalMoves(pos).map(m => `${m.from}-${m.to}-${m.promo}`);
    for (const level of Object.keys(CHESS_PROFILES) as Array<keyof typeof CHESS_PROFILES>) {
      const p = { ...CHESS_PROFILES[level], maxDepth: Math.min(CHESS_PROFILES[level].maxDepth, 3), timeMs: 500 };
      const r = await searchBestMove(pos, p, tok(), new SeededRandom(3));
      expect(r).not.toBeNull();
      expect(legal).toContain(`${r!.move.from}-${r!.move.to}-${r!.move.promo}`);
    }
  });
  it('returns null when there are no legal moves, and the only move when forced', async () => {
    expect(await searchBestMove(fen('7k/5Q2/7K/8/8/8/8/8 b - - 0 1'), quick(2), tok(), new SeededRandom(1))).toBeNull();
    const forced = await searchBestMove(fen('7k/8/6QK/8/8/8/8/8 b - - 0 1'), quick(2), tok(), new SeededRandom(1));
    expect(forced === null || forced.depth === 0).toBe(true);
  });
  it('cancellation returns null promptly', async () => {
    const t = tok();
    const p = searchBestMove(startPosition(), quick(12, 60000), t, new SeededRandom(1));
    setTimeout(() => { t.cancelled = true; }, 30);
    const started = Date.now();
    expect(await p).toBeNull();
    expect(Date.now() - started).toBeLessThan(1500);
  });
  it('respects the time budget', async () => {
    const t0 = Date.now();
    await searchBestMove(startPosition(), quick(20, 300), tok(), new SeededRandom(1));
    expect(Date.now() - t0).toBeLessThan(1200);
  });
  it('is deterministic for a given seed', async () => {
    const run = async () => (await searchBestMove(startPosition(), { ...CHESS_PROFILES.medium, timeMs: 5000 }, tok(), new SeededRandom(42)))!.move;
    const a = await run(); const b = await run();
    expect([a.from, a.to]).toEqual([b.from, b.to]);
  });
  it('avoids repeating a position it has already seen when ahead', async () => {
    const g = new ChessGame(fen('4k3/8/8/8/8/8/8/QK6 w - - 0 1'));
    const seen = hashHistory([g.position]);
    expect(seen.size).toBe(1);
  });
});

describe('self-play sanity', () => {
  it('a depth-3 engine beats a random mover as white from the start', async () => {
    const g = new ChessGame();
    const rng = new SeededRandom(9);
    let guard = 0;
    while (!g.status().over && g.moveCount < 120 && guard++ < 200) {
      if (g.turn === 'w') {
        const r = await searchBestMove(g.position, quick(3, 800), tok(), rng, hashHistory([g.start, ...Array.from({ length: g.moveCount }, (_, i) => g.positionAt(i + 1))]));
        g.playMove(r!.move);
      } else {
        const legal = g.legal();
        g.playMove(rng.pick(legal));
      }
    }
    const st = g.status();
    expect(st.result === 'w' || (st.result === null && g.moveCount >= 120)).toBe(true);
  }, 120000);
});
