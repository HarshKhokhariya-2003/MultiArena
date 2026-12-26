import { SeededRandom } from '../../shared/ai/SeededRandom';
import { AI_PROFILES, AiMemory, chooseFirst, chooseSecond, thinkMs, waitCancellable, type AiProfile } from '../MemoryAI';
import { simulate } from '../MemorySim';
import { MemoryEngine } from '../MemoryEngine';
import { BOARDS } from '../MemoryConfig';
import type { AiLevel, EngineConfig } from '../MemoryTypes';

const base = (board: keyof typeof BOARDS, o: Partial<EngineConfig> = {}): EngineConfig => ({ rows: BOARDS[board].rows, cols: BOARDS[board].cols, players: 2, turnRule: 'again', previewMs: 0, timeLimitMs: null, moveLimit: null, seed: 1, ...o });
const LEVELS: AiLevel[] = ['beginner', 'easy', 'medium', 'hard', 'expert'];

describe('the AI cannot see the hidden board', () => {
  it('imports nothing from the engine and its decision functions take only memory, positions and an rng', () => {
    jest.resetModules();
    jest.doMock('../MemoryEngine', () => { throw new Error('the AI must never import the engine'); });
    jest.doMock('../MemorySim', () => { throw new Error('the AI must never import the simulator'); });
    let loaded: typeof import('../MemoryAI') | null = null;
    jest.isolateModules(() => { loaded = jest.requireActual('../MemoryAI'); });
    jest.dontMock('../MemoryEngine'); jest.dontMock('../MemorySim');
    expect(loaded).not.toBeNull();
    expect(chooseFirst.length).toBe(3); expect(chooseSecond.length).toBe(5);
  });
  it('a view carries no identities: passing the hidden layout in a view changes nothing about what it can use', () => {
    // The only data type accepted is { available: number[] }. Decisions depend on memory, so with empty memory
    // two games with different hidden layouts but the same rng make identical choices.
    const m1 = new AiMemory(AI_PROFILES.expert); const m2 = new AiMemory(AI_PROFILES.expert);
    const view = { available: [0, 1, 2, 3, 4, 5, 6, 7] };
    for (let s = 1; s < 20; s++) expect(chooseFirst(m1, view, new SeededRandom(s))).toBe(chooseFirst(m2, view, new SeededRandom(s)));
    const e1 = new MemoryEngine(base('beginner', { seed: 1 })); const e2 = new MemoryEngine(base('beginner', { seed: 99 }));
    expect(e1.cards.map(c => c.identity)).not.toEqual(e2.cards.map(c => c.identity));
    const v1 = { available: e1.faceDownIndices() }; const v2 = { available: e2.faceDownIndices() };
    expect(chooseFirst(new AiMemory(AI_PROFILES.expert), v1, new SeededRandom(5))).toBe(chooseFirst(new AiMemory(AI_PROFILES.expert), v2, new SeededRandom(5)));
    expect(JSON.stringify(v1)).not.toMatch(/identity/);
  });
  it('knows a card only after it was observed', () => {
    const m = new AiMemory(AI_PROFILES.expert);
    expect(m.size).toBe(0);
    const set = new Set([0, 1, 2, 3]);
    expect(m.knownPair(set)).toBeNull();
    m.observe(0, 7); expect(m.knownPair(set)).toBeNull();
    m.observe(2, 7); expect(m.knownPair(set)).toEqual([0, 2]);
  });
});

describe('memory model', () => {
  it('respects capacity by dropping the oldest observations', () => {
    const m = new AiMemory(AI_PROFILES.beginner);
    m.observe(0, 1); m.endTurn(new SeededRandom(1)); m.observe(1, 2); m.observe(2, 3);
    expect(m.size).toBeLessThanOrEqual(AI_PROFILES.beginner.capacity);
    expect(m.has(0)).toBe(false);
  });
  it('forgotten cards are never used', () => {
    const forgetful: AiProfile = { ...AI_PROFILES.expert, forget: 1 };
    const m = new AiMemory(forgetful);
    m.observe(3, 5); m.observe(9, 5);
    expect(m.knownPair(new Set([3, 9]))).not.toBeNull();
    m.endTurn(new SeededRandom(1));
    expect(m.size).toBe(0);
    expect(m.knownPair(new Set([3, 9]))).toBeNull();
    expect(m.partnerOf(5, 3, new Set([3, 9]))).toBeNull();
    expect(m.confidence(3)).toBe(0);
    // Over many seeds the second pick finds the forgotten partner only by chance (about 1 in 15).
    let found = 0;
    for (let s = 1; s <= 120; s++) if (chooseSecond(m, { available: Array.from({ length: 16 }, (_, i) => i) }, 3, 5, new SeededRandom(s)) === 9) found++;
    expect(found).toBeLessThan(25);
  });
  it('uses a remembered partner for the second card and a known pair for the first (expert)', () => {
    const m = new AiMemory(AI_PROFILES.expert);
    m.observe(4, 2); m.observe(11, 2); m.observe(6, 3);
    const view = { available: [0, 1, 4, 6, 11, 12] };
    expect(chooseFirst(m, view, new SeededRandom(1))).toBe(4);
    expect(chooseSecond(m, { available: [0, 1, 6, 11, 12] }, 4, 2, new SeededRandom(2))).toBe(11);
  });
  it('picks unseen cards first and avoids known mismatches (hard and expert)', () => {
    const m = new AiMemory(AI_PROFILES.expert);
    m.observe(0, 1); m.observe(1, 2); m.observe(2, 3);
    const view = { available: [0, 1, 2, 3, 4, 5] };
    for (let s = 1; s <= 40; s++) {
      expect([3, 4, 5]).toContain(chooseFirst(m, view, new SeededRandom(s)));
      expect([3, 4, 5]).toContain(chooseSecond(m, { available: [1, 2, 3, 4, 5] }, 0, 1, new SeededRandom(s)));
    }
  });
  it('confidence decays with age at the level forgetting rate and can be saved and restored', () => {
    const m = new AiMemory(AI_PROFILES.medium);
    m.observe(1, 4); expect(m.confidence(1)).toBe(1);
    m.turn = 3; expect(m.confidence(1)).toBeCloseTo(Math.pow(1 - AI_PROFILES.medium.forget, 3), 6);
    const s = JSON.parse(JSON.stringify(m.toSave()));
    const n = new AiMemory(AI_PROFILES.medium); n.loadSave(s);
    expect(n.list()).toEqual(m.list()); expect(n.turn).toBe(3);
  });
  it('profiles get stronger with the level and thinking delays are natural', () => {
    for (let i = 1; i < LEVELS.length; i++) {
      const a = AI_PROFILES[LEVELS[i - 1]]; const b = AI_PROFILES[LEVELS[i]];
      expect(b.capacity).toBeGreaterThanOrEqual(a.capacity); expect(b.forget).toBeLessThanOrEqual(a.forget); expect(b.smart).toBeGreaterThanOrEqual(a.smart);
    }
    expect(AI_PROFILES.expert.forget).toBe(0);
    const rng = new SeededRandom(3);
    for (const l of LEVELS) for (let k = 0; k < 40; k++) { const t = thinkMs(AI_PROFILES[l], rng); expect(t).toBeGreaterThanOrEqual(450); expect(t).toBeLessThanOrEqual(1100); }
  });
  it('a cancelled wait never reports success', async () => {
    const tok = { cancelled: false };
    const p = waitCancellable(5, tok); tok.cancelled = true;
    expect(await p).toBe(false);
    expect(await waitCancellable(1, { cancelled: false })).toBe(true);
  });
});

describe('legality and determinism', () => {
  it('never selects a matched or duplicate card across many full games', () => {
    for (const board of ['beginner', 'medium', 'expert'] as const) for (const lvl of LEVELS) for (let s = 1; s <= 6; s++) {
      const e = simulate(base(board, { seed: s }), [{ level: lvl }, { level: lvl }], s);
      expect(e.over).toBe(true); expect(e.outcome()?.completed).toBe(true); // simulate throws on any illegal pick
      expect(e.scores[0] + e.scores[1]).toBe(BOARDS[board].pairs);
    }
  });
  it('is deterministic for a seed', () => {
    const run = () => { const e = simulate(base('medium', { seed: 7 }), [{ level: 'medium' }, { level: 'hard' }], 7); return [e.attempts, e.scores, e.longest, e.current]; };
    expect(run()).toEqual(run());
    const other = simulate(base('medium', { seed: 8 }), [{ level: 'medium' }, { level: 'hard' }], 8);
    expect(other.cards.map(c => c.identity)).not.toEqual(simulate(base('medium', { seed: 7 }), [{ level: 'medium' }, { level: 'hard' }], 7).cards.map(c => c.identity));
  });
});

describe('strength', () => {
  const GAMES = 40;
  /** Average pairs found within a fixed attempt budget on a 4x4 board. */
  const avgPairs = (level: AiLevel): number => {
    let total = 0;
    for (let s = 1; s <= GAMES; s++) {
      // simulate stops at the move limit (a failed game still reports the pairs found)
      total += simulate(base('medium', { players: 1, seed: s * 13, moveLimit: 14 }), [{ level }], s).scores[0];
    }
    return total / GAMES;
  };
  it('hard >= medium >= easy >= beginner on average pairs in a fixed budget, and expert tops them', () => {
    const r = Object.fromEntries(LEVELS.map(l => [l, avgPairs(l)])) as Record<AiLevel, number>;
    const tol = 0.35;
    expect(r.hard).toBeGreaterThanOrEqual(r.medium - tol);
    expect(r.medium).toBeGreaterThanOrEqual(r.easy - tol);
    expect(r.easy).toBeGreaterThanOrEqual(r.beginner - tol);
    expect(r.expert).toBeGreaterThanOrEqual(r.hard - tol);
    expect(r.expert).toBeGreaterThan(r.beginner + 2);
    expect(r.hard).toBeGreaterThan(r.easy);
  });
  it('expert beats beginner by a clear margin in a seeded batch of head-to-head games', () => {
    let expertWins = 0; let beginnerWins = 0; let pairsE = 0; let pairsB = 0;
    for (let s = 1; s <= GAMES; s++) {
      const seats = s % 2 === 0 ? [{ level: 'expert' as const }, { level: 'beginner' as const }] : [{ level: 'beginner' as const }, { level: 'expert' as const }];
      const e = simulate(base('medium', { seed: s * 17 }), seats, s);
      const ex = s % 2 === 0 ? 0 : 1;
      pairsE += e.scores[ex]; pairsB += e.scores[1 - ex];
      const w = e.outcome()!.winner;
      if (w === ex) expertWins++; else if (w === 1 - ex) beginnerWins++;
    }
    expect(expertWins).toBeGreaterThanOrEqual(Math.floor(GAMES * 0.7));
    expect(expertWins).toBeGreaterThan(beginnerWins * 3);
    expect(pairsE).toBeGreaterThan(pairsB * 1.4);
  });
  it('an expert with a full preview clears a board in the minimum number of attempts', () => {
    const e = simulate(base('hard', { players: 1, previewMs: 5000, seed: 3 }), [{ level: 'expert' }], 3);
    expect(e.attempts).toBe(BOARDS.hard.pairs);
  });
});
