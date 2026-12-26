import { SeededRandom } from '../shared/ai/SeededRandom';
import { choicesFor, outcome, type Choice, type RoundRecord, type Variant } from './RPSRules';

export type AILevel = 'beginner' | 'easy' | 'medium' | 'hard' | 'expert';
export const AI_LEVELS: readonly AILevel[] = ['beginner', 'easy', 'medium', 'hard', 'expert'];
export const isAILevel = (v: unknown): v is AILevel => typeof v === 'string' && (AI_LEVELS as readonly string[]).includes(v);

type History = ReadonlyArray<RoundRecord>;
/** A predicted probability for each choice of the variant, in the order of `choicesFor(variant)`, or null when the strategy has no opinion. */
type Dist = number[];
type Strategy = (history: History, variant: Variant) => Dist | null;

const uniform = (n: number): Dist => new Array<number>(n).fill(1 / n);
const normalize = (d: number[]): Dist => { const s = d.reduce((a, b) => a + b, 0); return s > 0 ? d.map(v => v / s) : uniform(d.length); };
const idx = (variant: Variant, c: Choice): number => choicesFor(variant).indexOf(c);

/** Frequency analysis over the last `window` completed rounds (all of them when window is 0), lightly smoothed. */
const frequency = (window: number): Strategy => (h, v) => {
  if (h.length === 0) return null;
  const n = choicesFor(v).length;
  const d = new Array<number>(n).fill(0.4);
  const from = window > 0 ? Math.max(0, h.length - window) : 0;
  for (let i = from; i < h.length; i++) d[idx(v, h[i].p1)] += 1;
  return normalize(d);
};

/** If the human has just repeated the same choice at least `min` times, predict another repeat. */
const repeat = (min: number): Strategy => (h, v) => {
  if (h.length < min) return null;
  const last = h[h.length - 1].p1;
  for (let i = 1; i <= min; i++) if (h[h.length - i].p1 !== last) return null;
  const n = choicesFor(v).length;
  const d = new Array<number>(n).fill(0.12 / (n - 1));
  d[idx(v, last)] = 0.88;
  return d;
};

/** First-order Markov model: after choice X the human tends to choose Y. */
const transition: Strategy = (h, v) => {
  if (h.length < 3) return null;
  const n = choicesFor(v).length;
  const row = new Array<number>(n).fill(0.3);
  const last = h[h.length - 1].p1;
  let seen = 0;
  for (let i = 0; i + 1 < h.length; i++) if (h[i].p1 === last) { row[idx(v, h[i + 1].p1)] += 1; seen++; }
  return seen === 0 ? null : normalize(row);
};

/** Second-order Markov model: the last two human choices predict the next. */
const transition2: Strategy = (h, v) => {
  if (h.length < 4) return null;
  const n = choicesFor(v).length;
  const row = new Array<number>(n).fill(0.3);
  const a = h[h.length - 2].p1; const b = h[h.length - 1].p1;
  let seen = 0;
  for (let i = 0; i + 2 < h.length; i++) if (h[i].p1 === a && h[i + 1].p1 === b) { row[idx(v, h[i + 2].p1)] += 1; seen++; }
  return seen === 0 ? null : normalize(row);
};

/**
 * Win-stay / lose-shift detection. Learns, per previous result, how the human's next choice relates to their last one
 * (stay, or step forwards / backwards through the choice list), then applies that to the latest round.
 */
const winStayLoseShift: Strategy = (h, v) => {
  if (h.length < 4) return null;
  const list = choicesFor(v); const n = list.length;
  const table: Record<string, number[]> = { win: new Array<number>(n).fill(0.3), lose: new Array<number>(n).fill(0.3), draw: new Array<number>(n).fill(0.3) };
  for (let i = 0; i + 1 < h.length; i++) {
    const res = outcome(h[i].p1, h[i].p2);
    const step = (idx(v, h[i + 1].p1) - idx(v, h[i].p1) + n) % n;
    table[res][step] += 1;
  }
  const last = h[h.length - 1];
  const steps = normalize(table[outcome(last.p1, last.p2)]);
  const d = new Array<number>(n).fill(0);
  for (let s = 0; s < n; s++) d[(idx(v, last.p1) + s) % n] += steps[s];
  return d;
};

/** After a loss, humans often switch to whatever would have beaten the computer's last choice. */
const counterLast: Strategy = (h, v) => {
  if (h.length === 0) return null;
  const list = choicesFor(v); const n = list.length;
  const last = h[h.length - 1];
  const d = new Array<number>(n).fill(0.4 / n);
  const winners = list.filter(c => outcome(c, last.p2) === 'win');
  for (const w of winners) d[idx(v, w)] += 0.6 / winners.length;
  return d;
};

const payoff = (own: Choice, theirs: Choice): number => { const o = outcome(own, theirs); return o === 'win' ? 1 : o === 'lose' ? -1 : 0; };

/** Samples an own choice from softmax(expected payoff / temperature) against a predicted distribution. */
function bestResponse(dist: Dist, variant: Variant, rng: SeededRandom, temperature: number): Choice {
  const list = choicesFor(variant);
  const ev = list.map(own => list.reduce((acc, theirs, j) => acc + dist[j] * payoff(own, theirs), 0));
  const mx = Math.max(...ev);
  const w = ev.map(e => Math.exp((e - mx) / temperature));
  const total = w.reduce((a, b) => a + b, 0);
  let r = rng.next() * total;
  for (let i = 0; i < list.length; i++) { r -= w[i]; if (r <= 0) return list[i]; }
  return list[list.length - 1];
}

const blend = (parts: ReadonlyArray<{ d: Dist | null; w: number }>, n: number): Dist => {
  const out = new Array<number>(n).fill(0); let tw = 0;
  for (const p of parts) if (p.d) { tw += p.w; for (let i = 0; i < n; i++) out[i] += p.d[i] * p.w; }
  return tw > 0 ? out.map(v => v / tw) : uniform(n);
};

const EXPERT_STRATEGIES: readonly Strategy[] = [frequency(6), frequency(14), frequency(0), repeat(2), transition, transition2, winStayLoseShift, counterLast];
const EXPERT_VIEW = 90;
const EXPERT_EVAL = 28;

/**
 * Expert: an adaptive ensemble. Every strategy is replayed over the most recent finished rounds and scored by how
 * much probability it gave to what the human really chose (log-likelihood against a uniform guess, recency weighted).
 * The scores are turned into weights with a softmax, a little exploration noise is added, and the computer samples
 * its choice from a softmax over expected payoff. It stays unpredictable: it never plays a fixed deterministic counter.
 */
function expertDistribution(history: History, variant: Variant, rng: SeededRandom): Dist {
  const n = choicesFor(variant).length;
  const h = history.length > EXPERT_VIEW ? history.slice(history.length - EXPERT_VIEW) : history;
  if (h.length < 3) return frequency(0)(h, variant) ?? uniform(n);
  const scores = EXPERT_STRATEGIES.map(() => 0);
  const start = Math.max(2, h.length - EXPERT_EVAL);
  EXPERT_STRATEGIES.forEach((strat, k) => {
    let weight = 1; let s = 0; let wsum = 0;
    for (let t = h.length - 1; t >= start; t--) {
      const d = strat(h.slice(0, t), variant);
      const p = d ? d[idx(variant, h[t].p1)] : 1 / n;
      s += weight * Math.log(p * n);
      wsum += weight; weight *= 0.92;
    }
    scores[k] = wsum > 0 ? s / wsum : 0;
  });
  const beta = 5;
  const mx = Math.max(...scores);
  const w = scores.map(s => Math.exp(beta * (s - mx)) + 0.03 + rng.range(0, 0.05));
  const preds = EXPERT_STRATEGIES.map(strat => strat(h, variant));
  return blend(preds.map((d, k) => ({ d, w: w[k] })), n);
}

/**
 * The computer's choice for the next round.
 *
 * `history` holds COMPLETED rounds only (p1 is the human, p2 the computer). The function has no parameter that could
 * carry the human's choice for the round being decided, so the computer cannot see it, by construction.
 */
export function decide(history: ReadonlyArray<RoundRecord>, rng: SeededRandom, level: AILevel, variant: Variant): Choice {
  const list = choicesFor(variant); const n = list.length;
  const rand = () => list[rng.int(0, n)];
  switch (level) {
    case 'beginner':
      return rand();
    case 'easy': {
      if (history.length === 0 || !rng.chance(0.38)) return rand();
      const d = new Array<number>(n).fill(0); d[idx(variant, history[history.length - 1].p1)] = 1;
      return bestResponse(d, variant, rng, 0.2);
    }
    case 'medium': {
      const d = blend([{ d: frequency(7)(history, variant), w: 0.6 }, { d: frequency(0)(history, variant), w: 0.4 }], n);
      return rng.chance(0.18) ? rand() : bestResponse(d, variant, rng, 0.3);
    }
    case 'hard': {
      const d = blend([
        { d: repeat(2)(history, variant), w: 1.4 }, { d: transition(history, variant), w: 1 },
        { d: frequency(10)(history, variant), w: 0.7 }, { d: winStayLoseShift(history, variant), w: 0.6 },
      ], n);
      return rng.chance(0.1) ? rand() : bestResponse(d, variant, rng, 0.22);
    }
    default:
      return rng.chance(0.06) ? rand() : bestResponse(expertDistribution(history, variant, rng), variant, rng, 0.2);
  }
}

/** Human-readable description of how each level plays, for the setup and rules sheets. */
export const AI_LEVEL_NOTE: Record<AILevel, string> = {
  beginner: 'Picks at random.',
  easy: 'Sometimes counters your last move.',
  medium: 'Watches your recent favourites.',
  hard: 'Spots repeats and patterns after a choice.',
  expert: 'Blends several pattern readers and stays unpredictable.',
};
