import { SeededRandom } from '../../shared/ai/SeededRandom';
import type { EngineContext, GameConfiguration, GameInput, GamePlayer, PlayerId } from '../../shared/core/GameTypes';
import { createPenaltyState, stepPenalty, type PenaltyEvent } from '../PenaltyShootoutEngine';
import { handlePenaltyInput, ballScreen } from '../PenaltyShootoutInput';
import { PROJECTION } from '../PenaltyShootoutPhysics';
import { WORLD } from '../PenaltyShootoutConfig';
import type { PenaltyState } from '../PenaltyShootoutTypes';
import { swipePoints } from '../../shared/sports/ScriptedInput';

export const DT = 1 / 60;
export const players = (ai = false): [GamePlayer, GamePlayer] => [
  { id: 'p1', name: 'A', avatar: 'fox', colorId: 'coral', color: '#f00', isAI: false },
  { id: 'p2', name: ai ? 'CPU' : 'B', avatar: 'owl', colorId: 'blue', color: '#00f', isAI: ai },
];
export const config = (options: Record<string, string | number> = {}, mode: 'local' | 'ai' = 'local', difficulty: 'easy' | 'medium' | 'hard' = 'medium', seed = 5): GameConfiguration => ({
  gameId: 'penaltyShootout', mode, difficulty, options, players: players(mode === 'ai'), format: { bestOf: 1, suddenDeath: false }, seed,
});

export type Harness = { s: PenaltyState; ctx: EngineContext<PenaltyEvent> & { time: number }; events: PenaltyEvent[]; ends: Array<{ winner: string; reason?: string }>; scores: Record<string, number>; rng: SeededRandom };

export function fresh(options: Record<string, string | number> = {}, mode: 'local' | 'ai' = 'local', difficulty: 'easy' | 'medium' | 'hard' = 'medium', seed = 5): Harness {
  const cfg = config(options, mode, difficulty, seed);
  const rng = new SeededRandom(seed);
  const events: PenaltyEvent[] = []; const ends: Array<{ winner: string; reason?: string }> = []; const scores: Record<string, number> = { p1: 0, p2: 0 };
  const seen = new Set<string>();
  const ctx = {
    config: cfg, round: 1, rng, time: 0, sound: jest.fn(), haptic: jest.fn(), loop: jest.fn(), feedback: jest.fn(),
    emit: (e: PenaltyEvent) => { events.push(e); },
    score: (p: PlayerId, pts = 1, id?: string) => { if (id) { if (seen.has(id)) return false; seen.add(id); } scores[p] += pts; return true; },
    endRound: (o: { winner: string; reason?: string }) => { ends.push(o); },
  } as unknown as EngineContext<PenaltyEvent> & { time: number };
  const s = createPenaltyState(cfg, ctx);
  return { s, ctx, events, ends, scores, rng };
}

export function step(h: Harness, sec: number, until?: () => boolean): void {
  for (let i = 0; i < Math.round(sec / DT); i++) { h.ctx.time += DT; stepPenalty(h.s, DT, h.ctx); if (until?.()) return; }
}

/** Feed a finger path as drag events, one per frame, through the same handler touches use. World coordinates; flip is applied like the screen would. */
export function swipe(h: Harness, player: PlayerId, sx: number, sy: number, ex: number, ey: number, dur: number, bulge = 0, ease = 1.25): void {
  const pts = swipePoints(sx, sy, ex, ey, dur, bulge, ease);
  const flip = h.s.flip;
  const f = (x: number, y: number): { x: number; y: number } => (flip ? { x: 360 - x, y: 640 - y } : { x, y });
  let px = sx; let py = sy;
  const base = h.ctx.time;
  pts.forEach((pt, i) => {
    h.ctx.time = base + pt.t;
    const q = f(pt.x, pt.y);
    const input: GameInput = { type: 'drag', player, x: q.x, y: q.y, dx: pt.x - px, dy: pt.y - py, phase: i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'move' };
    handlePenaltyInput(h.s, input, h.ctx);
    px = pt.x; py = pt.y;
  });
}

/** A swipe that aims at world goal point (tx, ty) with the game's own 2.15x reach mapping. */
export function aimSwipe(h: Harness, tx: number, ty: number, dur: number, bulge = 0): void {
  const b = { x: 0, y: 0 }; ballScreen(b);
  const t = { x: 0, y: 0, scale: 0, depth: 0 };
  PROJECTION.project(tx, ty, WORLD.goalZ, t);
  const ex = b.x + (t.x - b.x) / 2.15; const ey = b.y + (t.y - b.y) / 2.15;
  swipe(h, h.s.shooter, b.x, b.y, ex, ey, dur, bulge);
}

import type { AIController } from '../../shared/ai/AIController';
export function stepAI(h: Harness, ai: AIController<PenaltyState>, sec: number, until?: () => boolean): void {
  for (let i = 0; i < Math.round(sec / DT); i++) {
    h.ctx.time += DT;
    for (const inp of ai.update(h.s, DT)) handlePenaltyInput(h.s, inp, h.ctx);
    stepPenalty(h.s, DT, h.ctx);
    if (until?.()) return;
  }
}
