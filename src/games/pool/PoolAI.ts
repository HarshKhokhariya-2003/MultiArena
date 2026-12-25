import type { SeededRandom } from '../shared/ai/SeededRandom';
import { PHYS, PoolSim, cloneBalls, inBounds, overlaps } from './PoolPhysics';
import { choosePushOut, legalTargets, needsCall, resolveShot, type PoolState } from './PoolRules';
import { POCKETS } from './PoolTables';
import { HEAD_X, TABLE, type BallBody, type ShotInput } from './PoolTypes';

export type PoolAiLevel = 'beginner' | 'easy' | 'medium' | 'hard' | 'expert';
export const POOL_LEVELS: readonly PoolAiLevel[] = ['beginner', 'easy', 'medium', 'hard', 'expert'];

interface Profile {
  angleSd: number; powerSd: number; spinSd: number;
  /** Candidate shots verified by physics simulation. */
  sims: number; budgetMs: number;
  banks: boolean; combos: boolean; spin: boolean; safeties: boolean; shape: boolean;
}
export const POOL_PROFILES: Record<PoolAiLevel, Profile> = {
  beginner: { angleSd: 0.05, powerSd: 0.28, spinSd: 0, sims: 0, budgetMs: 0, banks: false, combos: false, spin: false, safeties: false, shape: false },
  easy: { angleSd: 0.022, powerSd: 0.16, spinSd: 0, sims: 0, budgetMs: 0, banks: false, combos: false, spin: false, safeties: false, shape: false },
  medium: { angleSd: 0.0105, powerSd: 0.09, spinSd: 0.03, sims: 5, budgetMs: 350, banks: true, combos: false, spin: false, safeties: false, shape: true },
  hard: { angleSd: 0.0048, powerSd: 0.05, spinSd: 0.03, sims: 9, budgetMs: 800, banks: true, combos: false, spin: true, safeties: true, shape: true },
  expert: { angleSd: 0.0017, powerSd: 0.022, spinSd: 0.02, sims: 14, budgetMs: 1500, banks: true, combos: true, spin: true, safeties: true, shape: true },
};

export interface AiShot extends ShotInput { called: number | null; pushOut: boolean; place: { x: number; y: number } | null; note: string }
export interface CancelToken { cancelled: boolean }

const { R, L, W } = TABLE;
const D = 2 * R;
const yieldNow = (): Promise<void> => new Promise(r => setTimeout(r, 0));
const clock = (): number => Date.now();

// ---------- geometry ----------
interface Pt { x: number; y: number }
const segDist = (p: Pt, a: Pt, b: Pt): number => {
  const ex = b.x - a.x; const ey = b.y - a.y; const l2 = ex * ex + ey * ey;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * ex + (p.y - a.y) * ey) / l2));
  return Math.hypot(p.x - (a.x + ex * t), p.y - (a.y + ey * t));
};
const clear = (balls: readonly BallBody[], a: Pt, b: Pt, ignore: readonly number[], clearance = D - 1): boolean => {
  for (const o of balls) if (o.status === 'live' && !ignore.includes(o.id) && segDist(o, a, b) < clearance) return false;
  return true;
};

/** Distance a ball rolling with the cloth model travels from speed v until it stops. */
const travel = (v: number): number => { const c0 = PHYS.muRoll * PHYS.g; const k = PHYS.drag; return v / k - (c0 / (k * k)) * Math.log(1 + (k * v) / c0); };
const speedFor = (s: number): number => { let lo = 0; let hi = PHYS.maxSpeed; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (travel(m) < s) lo = m; else hi = m; } return hi; };
const powerFor = (v: number, spinMag = 0): number => Math.max(0.04, Math.min(1, Math.pow(v / (PHYS.maxSpeed * (1 - 0.18 * spinMag)), 1 / 1.5)));

export interface Cand {
  target: number; pocket: number; angle: number; power: number; quality: number; kind: 'direct' | 'bank' | 'combo';
  cut: number; ghost: Pt; via?: number;
}

/** Geometric shot candidates for the current layout. quality is roughly 0..1. */
export function candidates(balls: readonly BallBody[], targets: readonly number[], opts: { banks: boolean; combos: boolean }): Cand[] {
  const cue = balls[0];
  const out: Cand[] = [];
  for (const id of targets) {
    const b = balls[id];
    if (b.status !== 'live') continue;
    for (let p = 0; p < POCKETS.length; p++) {
      const k = POCKETS[p];
      const aimPt = pocketAim(k, b);
      const dx = aimPt.x - b.x; const dy = aimPt.y - b.y; const d = Math.hypot(dx, dy);
      const ux = dx / d; const uy = dy / d;
      const g: Pt = { x: b.x - ux * D, y: b.y - uy * D };
      if (!inBounds(g.x, g.y, -2)) continue;
      const cx = g.x - cue.x; const cy = g.y - cue.y; const cd = Math.hypot(cx, cy);
      if (cd < 1) continue;
      const cosCut = (cx * ux + cy * uy) / cd;
      if (cosCut < 0.12) continue;
      if (!clear(balls, cue, g, [0, id])) continue;
      if (!clear(balls, b, aimPt, [0, id])) continue;
      const cut = Math.acos(Math.min(1, cosCut));
      const quality = cosCut * 0.62 + 0.38 * Math.max(0, 1 - (cd + d) / 3400);
      // An object ball struck from rest slides first and keeps only 5/7 of its launch speed, so it needs a stronger hit.
      const vObj = speedFor(d + 220) * 1.4;
      const vCueContact = vObj / Math.max(0.2, cosCut * 0.93);
      const v0 = speedFor(cd + travel(vCueContact)) * 1.2;
      out.push({ target: id, pocket: p, angle: Math.atan2(cy, cx), power: powerFor(v0), quality, kind: 'direct', cut, ghost: g });
    }
    if (opts.banks) for (const c of bankCandidates(balls, id)) out.push(c);
  }
  if (opts.combos) for (const c of comboCandidates(balls, targets)) out.push(c);
  return out.sort((a, b) => b.quality - a.quality);
}

/** Aim at the centre of the pocket mouth (between the jaw tips), where a ball passes with the most room. */
function pocketAim(k: { x: number; y: number; corner: boolean }, _b: Pt): Pt {
  if (!k.corner) return { x: k.x, y: k.y < 0 ? 6 : W - 6 };
  const cx = k.x < L / 2 ? 0 : L; const cy = k.y < W / 2 ? 0 : W;
  return { x: cx + (cx === 0 ? 40 : -40), y: cy + (cy === 0 ? 40 : -40) };
}

function bankCandidates(balls: readonly BallBody[], id: number): Cand[] {
  const cue = balls[0]; const b = balls[id]; const out: Cand[] = [];
  const rails: Array<{ axis: 'x' | 'y'; at: number }> = [{ axis: 'y', at: R }, { axis: 'y', at: W - R }, { axis: 'x', at: R }, { axis: 'x', at: L - R }];
  for (const rail of rails) for (let p = 0; p < POCKETS.length; p++) {
    const k = POCKETS[p];
    const m: Pt = rail.axis === 'y' ? { x: k.x, y: 2 * rail.at - k.y } : { x: 2 * rail.at - k.x, y: k.y };
    const dx = m.x - b.x; const dy = m.y - b.y; const d = Math.hypot(dx, dy);
    if (d < 200) continue;
    const ux = dx / d; const uy = dy / d;
    // find where the object ball's centre meets the rail line
    const t = rail.axis === 'y' ? (rail.at - b.y) / uy : (rail.at - b.x) / ux;
    if (!(t > 40 && t < d)) continue;
    const hit: Pt = { x: b.x + ux * t, y: b.y + uy * t };
    if (!inBounds(hit.x, hit.y, 60)) continue;
    const g: Pt = { x: b.x - ux * D, y: b.y - uy * D };
    if (!inBounds(g.x, g.y, -2)) continue;
    const cx = g.x - cue.x; const cy = g.y - cue.y; const cd = Math.hypot(cx, cy);
    const cosCut = (cx * ux + cy * uy) / cd;
    if (cosCut < 0.45) continue;
    const pk: Pt = { x: k.x, y: k.y };
    if (!clear(balls, cue, g, [0, id]) || !clear(balls, b, hit, [0, id]) || !clear(balls, hit, pk, [0, id])) continue;
    const quality = 0.16 + cosCut * 0.22 - (d / 6000);
    const v0 = speedFor(cd + 0.55 * speedFor(0) + travel(speedFor(d + 500) / Math.max(0.3, cosCut)));
    out.push({ target: id, pocket: p, angle: Math.atan2(cy, cx), power: powerFor(v0), quality, kind: 'bank', cut: Math.acos(Math.min(1, cosCut)), ghost: g });
  }
  return out;
}

function comboCandidates(balls: readonly BallBody[], targets: readonly number[]): Cand[] {
  const cue = balls[0]; const out: Cand[] = [];
  for (const lead of targets) {
    const L1 = balls[lead]; if (L1.status !== 'live') continue;
    for (const o of balls) {
      if (o.id === 0 || o.id === lead || o.status !== 'live') continue;
      if (Math.hypot(o.x - L1.x, o.y - L1.y) > 700) continue;
      for (let p = 0; p < POCKETS.length; p++) {
        const k = POCKETS[p]; const aim = pocketAim(k, o);
        const dx = aim.x - o.x; const dy = aim.y - o.y; const d = Math.hypot(dx, dy); const ux = dx / d; const uy = dy / d;
        const gO: Pt = { x: o.x - ux * D, y: o.y - uy * D };           // where the lead ball must arrive
        const lx = gO.x - L1.x; const ly = gO.y - L1.y; const ld = Math.hypot(lx, ly);
        if (ld < 1) continue;
        const lux = lx / ld; const luy = ly / ld;
        const gL: Pt = { x: L1.x - lux * D, y: L1.y - luy * D };       // where the cue must arrive at the lead ball
        const cx = gL.x - cue.x; const cy = gL.y - cue.y; const cd = Math.hypot(cx, cy);
        const cosCut = (cx * lux + cy * luy) / cd;
        if (cosCut < 0.55 || !inBounds(gL.x, gL.y, -2)) continue;
        if (!clear(balls, cue, gL, [0, lead]) || !clear(balls, L1, gO, [0, lead, o.id]) || !clear(balls, o, aim, [0, lead, o.id])) continue;
        const v = speedFor(d + 200) / 0.8 / Math.max(0.5, cosCut);
        const v0 = speedFor(cd + ld + travel(v));
        out.push({ target: lead, pocket: p, angle: Math.atan2(cy, cx), power: powerFor(v0), quality: 0.2 + 0.1 * cosCut, kind: 'combo', cut: Math.acos(Math.min(1, cosCut)), ghost: gL, via: o.id });
      }
    }
  }
  return out;
}

/** Best geometric quality available to the player to move (position-play heuristic). */
export function bestQuality(balls: readonly BallBody[], state: PoolState, asPlayer: 0 | 1): number {
  const s = { ...state, current: asPlayer };
  const targets = legalTargets(s);
  const c = candidates(balls, targets, { banks: false, combos: false });
  return c.length ? c[0].quality : 0;
}

// ---------- simulation of candidates ----------
function simulate(balls: readonly BallBody[], shot: ShotInput): PoolSim {
  const sim = new PoolSim(balls); sim.emit = false; sim.strike(shot); sim.run(16);
  return sim;
}

function score(balls: readonly BallBody[], state: PoolState, shot: ShotInput, called: number | null, pushOut: boolean, shape: boolean): number {
  const sim = simulate(balls, shot);
  const res = resolveShot(state, sim.record, { called, pushOut });
  const me = state.current;
  if (res.state.winner === me) return 10000;
  if (res.state.winner !== null) return -10000;
  let sc = 0;
  if (res.foul) sc -= sim.record.cuePocketed ? 520 : 380;
  sc += res.scored.length * 220;
  const after = sim.balls.map(b => ({ ...b }));
  const next = res.state;
  if (res.continues && shape) sc += 140 * bestQuality(after, next, next.current);
  if (!res.continues && !res.foul && shape) sc -= 90 * bestQuality(after, next, next.current);
  if (res.foul) sc -= 40 * bestQuality(after, next, next.current);
  return sc;
}

function pickCalled(state: PoolState, c: Cand | null): number | null {
  if (!needsCall(state)) return null;
  return c ? c.pocket : 0;
}

// ---------- cue ball placement ----------
export function chooseCuePlacement(balls: readonly BallBody[], state: PoolState, rng: SeededRandom, level: PoolAiLevel): Pt {
  const zoneMax = state.handZone === 'head' ? HEAD_X : L - R;
  if (state.breakPending) return { x: HEAD_X, y: W / 2 + rng.noise(120) };
  const targets = legalTargets(state);
  let best: Pt = { x: HEAD_X, y: W / 2 }; let bestQ = -1;
  const trial = cloneBalls(balls);
  const step = level === 'beginner' ? 400 : 140;
  for (let x = R + 5; x <= zoneMax; x += step) for (let y = R + 5; y <= W - R - 5; y += step) {
    if (overlaps(balls, x, y, 0, 2)) continue;
    let tooClose = false; for (const k of POCKETS) if (Math.hypot(k.x - x, k.y - y) < 120) tooClose = true;
    if (tooClose) continue;
    trial[0].x = x; trial[0].y = y; trial[0].status = 'live';
    const c = candidates(trial, targets, { banks: false, combos: false });
    const q = (c.length ? c[0].quality : 0) + rng.noise(level === 'beginner' ? 0.5 : level === 'easy' ? 0.15 : 0.02);
    if (q > bestQ) { bestQ = q; best = { x, y }; }
  }
  return best;
}

// ---------- the planner ----------
export async function planShot(balls: readonly BallBody[], state: PoolState, level: PoolAiLevel, rng: SeededRandom, token: CancelToken): Promise<AiShot | null> {
  await yieldNow();
  if (token.cancelled) return null;
  const prof = POOL_PROFILES[level];
  const started = clock();
  const work = cloneBalls(balls);
  let place: Pt | null = null;
  if (state.ballInHand || work[0].status !== 'live') {
    place = chooseCuePlacement(work, state, rng, level);
    work[0].x = place.x; work[0].y = place.y; work[0].status = 'live'; work[0].vx = work[0].vy = work[0].wx = work[0].wy = work[0].wz = 0;
  }
  const finish = (shot: ShotInput, called: number | null, pushOut: boolean, note: string): AiShot => {
    // Human-like execution error: the same noise model as a skilled-but-imperfect player. Physics is untouched.
    const noisy: ShotInput = {
      angle: shot.angle + rng.noise(prof.angleSd) * 1.7,
      power: Math.max(0.03, Math.min(1, shot.power * (1 + rng.noise(prof.powerSd)))),
      spinX: Math.max(-0.9, Math.min(0.9, shot.spinX + (shot.spinX || shot.spinY ? rng.noise(prof.spinSd) : 0))),
      spinY: Math.max(-0.9, Math.min(0.9, shot.spinY + (shot.spinX || shot.spinY ? rng.noise(prof.spinSd) : 0))),
    };
    return { ...noisy, called, pushOut, place, note };
  };

  const cue = work[0];
  if (state.breakPending) {
    const apex = work[state.ruleset === 'eight' ? 1 : 1];
    const target = work.filter(b => b.id !== 0).reduce((a, b) => (b.x < a.x ? b : a), apex);
    const angle = Math.atan2(target.y - cue.y, target.x - cue.x);
    const power = level === 'beginner' ? 0.7 : level === 'easy' ? 0.8 : 0.95;
    return finish({ angle, power, spinX: 0, spinY: level === 'expert' ? 0.05 : 0 }, null, false, 'break');
  }

  const targets = legalTargets(state);
  const cands = candidates(work, targets, { banks: prof.banks, combos: prof.combos });

  // Beginner / Easy: take a direct shot, no look-ahead.
  if (prof.sims === 0) {
    const direct = cands.filter(c => c.kind === 'direct');
    const pool = level === 'beginner' ? direct.slice(0, Math.max(1, direct.length)) : direct.slice(0, 3);
    const pickC = pool.length ? (level === 'beginner' ? pool[rng.int(0, pool.length)] : pool[0]) : null;
    if (pickC) {
      const power = level === 'beginner' ? Math.min(1, Math.max(0.2, pickC.power * 1.15)) : pickC.power;
      return finish({ angle: pickC.angle, power, spinX: 0, spinY: 0 }, pickCalled(state, pickC), false, 'direct shot');
    }
    const near = targets.map(i => work[i]).filter(b => b.status === 'live').sort((a, b) => Math.hypot(a.x - cue.x, a.y - cue.y) - Math.hypot(b.x - cue.x, b.y - cue.y))[0];
    const angle = near ? Math.atan2(near.y - cue.y, near.x - cue.x) : 0;
    return finish({ angle, power: level === 'beginner' ? 0.35 : 0.3, spinX: 0, spinY: 0 }, pickCalled(state, null), false, 'hit a ball');
  }

  // Push-out decision for 9-ball.
  if (state.pushOutAvailable && cands.filter(c => c.quality > 0.42).length === 0 && prof.safeties) {
    const near = work[targets[0]];
    return finish({ angle: Math.atan2(near.y - cue.y, near.x - cue.x) + 0.18, power: 0.22, spinX: 0, spinY: 0 }, null, true, 'push-out');
  }

  // Medium and up: verify the best geometric candidates with the real physics, choose by outcome.
  let best: { shot: ShotInput; called: number | null; sc: number; note: string } | null = null;
  const spinSets: Array<[number, number]> = prof.spin ? [[0, 0], [0, 0.55], [0, -0.55], [0.4, 0], [-0.4, 0]] : [[0, 0]];
  const top = cands.slice(0, prof.sims);
  for (let i = 0; i < top.length; i++) {
    if (token.cancelled) return null;
    if (i > 0 && clock() - started > prof.budgetMs) break;
    const c = top[i];
    const sets = i < 3 ? spinSets : [[0, 0] as [number, number]];
    for (const [sx, sy] of sets) {
      if (token.cancelled) return null;
      if (clock() - started > prof.budgetMs && best) break;
      const called = pickCalled(state, c);
      for (const mul of [1, 0.88, 1.14, 1.3]) {
        const shot: ShotInput = { angle: c.angle, power: Math.min(1, c.power * mul), spinX: sx, spinY: sy };
        const sc = score(work, state, shot, called, false, prof.shape) + c.quality * 20;
        if (!best || sc > best.sc) best = { shot, called, sc, note: `${c.kind}${sx || sy ? ' with spin' : ''}` };
        await yieldNow();
        if (token.cancelled) return null;
      }
    }
  }

  // Defensive play when nothing scores.
  if ((!best || best.sc < 120) && prof.safeties) {
    for (const id of targets.slice(0, 6)) {
      const b = work[id]; if (!b || b.status !== 'live') continue;
      const base = Math.atan2(b.y - cue.y, b.x - cue.x);
      for (const off of [0, 0.05, -0.05, 0.12, -0.12]) for (const pw of [0.2, 0.32, 0.5]) {
        if (token.cancelled) return null;
        if (clock() - started > prof.budgetMs * 1.6 && best) break;
        if (!clear(work, cue, b, [0, id], D - 1)) continue;
        const shot: ShotInput = { angle: base + off, power: pw, spinX: 0, spinY: 0 };
        const sc = score(work, state, shot, pickCalled(state, null), false, true) - 25;
        if (!best || sc > best.sc) best = { shot, called: pickCalled(state, null), sc, note: 'safety' };
        await yieldNow();
      }
    }
  }
  if (token.cancelled) return null;
  if (best) return finish(best.shot, best.called, false, best.note);

  // Last resort: hit the nearest legal ball.
  if (token.cancelled) return null;
  const near = targets.map(i => work[i]).filter(b => b && b.status === 'live').sort((a, b) => Math.hypot(a.x - cue.x, a.y - cue.y) - Math.hypot(b.x - cue.x, b.y - cue.y))[0];
  return finish({ angle: near ? Math.atan2(near.y - cue.y, near.x - cue.x) : 0, power: 0.3, spinX: 0, spinY: 0 }, pickCalled(state, null), false, 'fallback');
}

/** 9-ball: after a push-out the opponent plays on (true) or hands the shot back (false). */
export function aiPushOutChoice(balls: readonly BallBody[], state: PoolState, level: PoolAiLevel): boolean {
  const s = { ...state, current: state.current };
  const q = bestQuality(balls, s, state.current);
  const threshold = level === 'beginner' ? 0.0 : level === 'easy' ? 0.2 : 0.38;
  return q >= threshold;
}
export { choosePushOut };
