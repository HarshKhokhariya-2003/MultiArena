import { SeededRandom } from '../shared/ai/SeededRandom';
import { AI_PROFILES, AiMemory, chooseFirst, chooseSecond } from './MemoryAI';
import { MemoryEngine } from './MemoryEngine';
import type { AiLevel, EngineConfig, Seat } from './MemoryTypes';

/**
 * Headless play-through used by the tests (and for tuning). The computer sees a card only when the engine turns it face
 * up, exactly like the real screen: observations are copied out of `select` results, never out of the board.
 */
export interface SimPlayer { level: AiLevel }

export function simulate(config: EngineConfig, players: readonly SimPlayer[], seed: number, maxAttempts = 400): MemoryEngine {
  const engine = new MemoryEngine(config);
  engine.endPreview();
  const rngs = players.map((_, i) => new SeededRandom(seed * 31 + i * 7919 + 1));
  const memories = players.map(p => new AiMemory(AI_PROFILES[p.level]));
  // A preview shows every card to everyone; the engine ends it above, so feed what was visible to memories explicitly.
  if (config.previewMs > 0) engine.cards.forEach((c, i) => memories.forEach(m => m.observe(i, c.identity)));
  let guard = 0;
  while (!engine.over && guard++ < maxAttempts) {
    const seat: Seat = engine.current;
    const seatIdx = Math.min(seat, players.length - 1);
    const mem = memories[seatIdx]; const rng = rngs[seatIdx];
    const view = { available: engine.faceDownIndices() };
    const a = chooseFirst(mem, view, rng);
    const r1 = engine.select(a);
    if (!r1.ok) throw new Error(`illegal first pick ${a}`);
    memories.forEach(m => m.observe(r1.index, r1.identity));
    const b = chooseSecond(mem, { available: engine.faceDownIndices() }, a, r1.identity, rng);
    const r2 = engine.select(b);
    if (!r2.ok) throw new Error(`illegal second pick ${b}`);
    memories.forEach(m => m.observe(r2.index, r2.identity));
    const res = engine.resolve();
    if (res?.match) memories.forEach(m => m.discard([res.a, res.b]));
    memories.forEach((m, i) => m.endTurn(rngs[i]));
  }
  return engine;
}
