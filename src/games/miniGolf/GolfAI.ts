import { SeededRandom } from '../shared/ai/SeededRandom';
import { GolfSim, newBall, type GolfShot } from './GolfPhysics';
import { type GolfAiLevel, type GolfBall, type HoleDef } from './GolfTypes';
import { buildField, fieldDist, waypoint, type NavField } from './physics/NavField';

export const GOLF_LEVELS: readonly GolfAiLevel[] = ['beginner', 'easy', 'medium', 'hard', 'expert'];
export const GOLF_LEVEL_NAMES = ['Beginner', 'Easy', 'Medium', 'Hard', 'Expert'] as const;

/** Per-level behaviour: execution error, search effort and which techniques are used. */
export const GOLF_PROFILES: Record<GolfAiLevel, { angleSd: number; powerSd: number; angles: number; powers: number; lookahead: boolean; timing: boolean; budgetMs: number }> = {
  beginner: { angleSd: 0.11, powerSd: 0.2, angles: 1, powers: 1, lookahead: false, timing: false, budgetMs: 60 },
  easy: { angleSd: 0.07, powerSd: 0.14, angles: 24, powers: 3, lookahead: false, timing: false, budgetMs: 120 },
  medium: { angleSd: 0.04, powerSd: 0.09, angles: 48, powers: 4, lookahead: false, timing: true, budgetMs: 220 },
  hard: { angleSd: 0.02, powerSd: 0.05, angles: 72, powers: 5, lookahead: false, timing: true, budgetMs: 350 },
  expert: { angleSd: 0.008, powerSd: 0.025, angles: 96, powers: 7, lookahead: true, timing: true, budgetMs: 600 },
};

const fields = new WeakMap<HoleDef, NavField>();
export const fieldFor = (h: HoleDef): NavField => { let f = fields.get(h); if (!f) { f = buildField(h); fields.set(h, f); } return f; };

export interface PlanResult { shot: GolfShot; predicted: string; sims: number }
const yieldNow = () => new Promise<void>(r => setTimeout(r, 0));
export interface CancelToken { cancelled: boolean }

function scoreOutcome(h: HoleDef, sim: GolfSim, field: NavField): number {
  if (sim.outcome === 'holed') return -1000;
  if (sim.outcome === 'water' || sim.outcome === 'oob') return 900 + fieldDist(field, sim.strokeStart.x, sim.strokeStart.y, sim.ball.level) * 0.2;
  const d = fieldDist(field, sim.ball.x, sim.ball.y, sim.ball.level);
  return Number.isFinite(d) ? d : 2000;
}

/** Simulate one candidate. Returns a score (lower is better). */
export function evaluate(h: HoleDef, ball: GolfBall, t: number, shot: GolfShot, field: NavField): { score: number; sim: GolfSim } {
  const sim = new GolfSim(h, ball, t); sim.emit = false; sim.putt(shot); sim.run(25);
  return { score: scoreOutcome(h, sim, field), sim };
}

/** Pick a putt. Searches angle × power with the real physics; Expert also looks one shot further. Cancellable and time-bounded. */
export async function planStroke(h: HoleDef, ball: GolfBall, t: number, level: GolfAiLevel, rng: SeededRandom, token: CancelToken = { cancelled: false }): Promise<PlanResult | null> {
  const p = GOLF_PROFILES[level]; const field = fieldFor(h);
  await yieldNow(); if (token.cancelled) return null;
  const started = Date.now(); let sims = 0;
  let best: GolfShot = { angle: 0, power: 0.5 }; let bestScore = Infinity; let bestOutcome = 'rest';
  const ahead = waypoint(field, ball.x, ball.y, ball.level, 60);
  const direct = Math.atan2(ahead.y - ball.y, ahead.x - ball.x);
  const cands: GolfShot[] = [];
  if (p.angles === 1) cands.push({ angle: direct, power: Math.min(1, Math.max(0.25, Math.hypot(h.hole.x - ball.x, h.hole.y - ball.y) / 420)) });
  else {
    for (let k = 0; k < p.angles; k++) {
      const a = direct + ((k % 2 === 0 ? 1 : -1) * Math.ceil(k / 2) * Math.PI * 2) / p.angles;
      for (let j = 0; j < p.powers; j++) cands.push({ angle: a, power: 0.12 + (0.88 * (j + 1)) / p.powers });
    }
  }
  const scored: Array<{ shot: GolfShot; score: number }> = [];
  for (let i = 0; i < cands.length; i++) {
    if (Date.now() - started > p.budgetMs && scored.length > 8) break;
    const { score, sim } = evaluate(h, ball, t, cands[i], field); sims++;
    scored.push({ shot: cands[i], score });
    if (score < bestScore) { bestScore = score; best = cands[i]; bestOutcome = sim.outcome ?? 'rest'; }
    if (i % 12 === 11) { await yieldNow(); if (token.cancelled) return null; }
  }
  if (p.lookahead && bestScore > -500) {
    scored.sort((a, b) => a.score - b.score);
    let bestTwo = Infinity;
    for (const c of scored.slice(0, 5)) {
      if (c.score >= 900) continue;
      const s1 = new GolfSim(h, ball, t); s1.emit = false; s1.putt(c.shot); s1.run(25); sims++;
      if (s1.outcome !== 'rest') continue;
      const next: GolfBall = { ...s1.ball, vx: 0, vy: 0 };
      let nb = Infinity;
      for (let k = 0; k < 36; k++) for (const pw of [0.3, 0.5, 0.75, 1]) { const r = evaluate(h, next, s1.t, { angle: (k / 36) * Math.PI * 2, power: pw }, field); sims++; nb = Math.min(nb, r.score); }
      await yieldNow(); if (token.cancelled) return null;
      if (nb < bestTwo) { bestTwo = nb; if (c.score > bestScore + 25 || nb <= -900) { /* take the plan with the cheaper follow-up */ best = c.shot; bestScore = c.score; } }
    }
  }
  if (token.cancelled) return null;
  const shot: GolfShot = { angle: best.angle + (rng.noise(1) + rng.noise(1) + rng.noise(1)) * 0.58 * p.angleSd, power: Math.max(0.08, Math.min(1, best.power * (1 + (rng.noise(1) + rng.noise(1) + rng.noise(1)) * 0.58 * p.powerSd))) };
  return { shot, predicted: bestOutcome, sims };
}
