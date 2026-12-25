import { SeededRandom } from '../../shared/ai/SeededRandom';
import type { AIController } from '../../shared/ai/AIController';
import type { EngineContext, GameConfiguration, GameInput, GamePlayer, PlayerId } from '../../shared/core/GameTypes';
import { createBasketballState, stepBasketball, type BasketballEvent } from '../BasketballEngine';
import { ballScreen, handleBasketballInput } from '../BasketballInput';
import { swipePoints } from '../../shared/sports/ScriptedInput';
import type { BasketballState, Lane } from '../BasketballTypes';

export const DT = 1 / 60;
const players = (ai: boolean): [GamePlayer, GamePlayer] => [
  { id: 'p1', name: 'A', avatar: 'fox', colorId: 'coral', color: '#f00', isAI: false },
  { id: 'p2', name: ai ? 'CPU' : 'B', avatar: 'owl', colorId: 'blue', color: '#00f', isAI: ai },
];
export const config = (options: Record<string, string | number> = {}, mode: 'local' | 'ai' = 'local', difficulty: 'easy' | 'medium' | 'hard' = 'medium', seed = 5): GameConfiguration => ({
  gameId: 'basketball', mode, difficulty, options, players: players(mode === 'ai'), format: { bestOf: 1, suddenDeath: false }, seed,
});
export type Harness = { s: BasketballState; ctx: EngineContext<BasketballEvent> & { time: number }; events: BasketballEvent[]; ends: Array<{ winner: string; reason?: string }>; scores: Record<string, number> };

export function fresh(options: Record<string, string | number> = {}, mode: 'local' | 'ai' = 'local', difficulty: 'easy' | 'medium' | 'hard' = 'medium', seed = 5): Harness {
  const cfg = config(options, mode, difficulty, seed);
  const rng = new SeededRandom(seed);
  const events: BasketballEvent[] = []; const ends: Array<{ winner: string; reason?: string }> = []; const scores: Record<string, number> = { p1: 0, p2: 0 };
  const seen = new Set<string>();
  const ctx = {
    config: cfg, round: 1, rng, time: 0, sound: jest.fn(), haptic: jest.fn(), loop: jest.fn(), feedback: jest.fn(),
    emit: (e: BasketballEvent) => { events.push(e); },
    score: (p: PlayerId, pts = 1, id?: string) => { if (id) { if (seen.has(id)) return false; seen.add(id); } scores[p] += pts; return true; },
    endRound: (o: { winner: string; reason?: string }) => { ends.push(o); },
  } as unknown as EngineContext<BasketballEvent> & { time: number };
  return { s: createBasketballState(cfg), ctx, events, ends, scores };
}

export function step(h: Harness, sec: number, until?: () => boolean): void {
  for (let i = 0; i < Math.round(sec / DT); i++) { h.ctx.time += DT; stepBasketball(h.s, DT, h.ctx); if (until?.()) return; }
}

export function swipeLane(h: Harness, lane: Lane, player: PlayerId, sx: number, sy: number, ex: number, ey: number, dur: number): void {
  const pts = swipePoints(sx, sy, ex, ey, dur);
  const base = h.ctx.time; let px = sx; let py = sy;
  pts.forEach((pt, i) => {
    h.ctx.time = base + pt.t;
    const gx = pt.x + lane.x0; const gy = pt.y;
    const fx = h.s.flip ? 360 - gx : gx; const fy = h.s.flip ? 640 - gy : gy;
    const input: GameInput = { type: 'drag', player, x: fx, y: fy, dx: pt.x - px, dy: pt.y - py, phase: i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'move' };
    handleBasketballInput(h.s, input, h.ctx);
    px = pt.x; py = pt.y;
  });
}

/** A straight-up swipe of a given length and duration. */
export function shootStraight(h: Harness, lane: Lane, player: PlayerId, length: number, dur: number, angle = 0): void {
  const b = { x: 0, y: 0 }; ballScreen(lane, b);
  swipeLane(h, lane, player, b.x, b.y, b.x + Math.sin(angle) * length, b.y - Math.cos(angle) * length, dur);
}

export function stepAI(h: Harness, ai: AIController<BasketballState>, sec: number, until?: () => boolean): void {
  for (let i = 0; i < Math.round(sec / DT); i++) {
    h.ctx.time += DT;
    for (const inp of ai.update(h.s, DT)) handleBasketballInput(h.s, inp, h.ctx);
    stepBasketball(h.s, DT, h.ctx);
    if (until?.()) return;
  }
}
