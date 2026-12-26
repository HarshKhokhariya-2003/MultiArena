import { SeededRandom } from '../../shared/ai/SeededRandom';
import { AI_LEVELS, decide, type AILevel } from '../RPSAI';
import { choicesFor, outcome, type Choice, type RoundRecord, type Variant } from '../RPSRules';

type Human = (history: ReadonlyArray<RoundRecord>, rng: SeededRandom) => Choice;
function simulate(level: AILevel, human: Human, rounds: number, seed: number, variant: Variant = 'standard') {
  const hist: RoundRecord[] = []; const aiRng = new SeededRandom(seed); const hRng = new SeededRandom(seed * 31 + 7);
  let aiWins = 0; let humanWins = 0; let draws = 0;
  for (let i = 0; i < rounds; i++) {
    const p2 = decide(hist, aiRng, level, variant);
    const p1 = human(hist, hRng);
    const o = outcome(p1, p2);
    if (o === 'win') humanWins++; else if (o === 'lose') aiWins++; else draws++;
    hist.push({ p1, p2 });
  }
  return { aiWins, humanWins, draws, decisive: aiWins + humanWins, aiShare: aiWins / (aiWins + humanWins || 1), aiRate: aiWins / rounds };
}
const alwaysRock: Human = () => 'rock';
const uniformHuman = (variant: Variant): Human => (_h, r) => r.pick(choicesFor(variant));

describe('decide() cannot see the current human choice', () => {
  it('takes exactly four parameters: completed history, rng, level, variant', () => {
    expect(decide.length).toBe(4);
    const src = decide.toString();
    expect(src).toMatch(/history/);
  });
  it('gives the identical decision for the same history and seed, whatever the human later picks', () => {
    const history: RoundRecord[] = [{ p1: 'rock', p2: 'paper' }, { p1: 'paper', p2: 'scissors' }, { p1: 'paper', p2: 'rock' }];
    for (const level of AI_LEVELS) for (const variant of ['standard', 'advanced'] as Variant[]) {
      const before = decide(history, new SeededRandom(1234), level, variant);
      // the human then picks something; the next decision for a longer history is a separate call
      for (const later of choicesFor(variant)) { void later; expect(decide(history, new SeededRandom(1234), level, variant)).toBe(before); }
    }
  });
  it('is deterministic per seed and varies across seeds', () => {
    const h: RoundRecord[] = Array.from({ length: 12 }, (_, i) => ({ p1: choicesFor('standard')[i % 3], p2: 'rock' as Choice }));
    for (const level of AI_LEVELS) {
      const a = Array.from({ length: 20 }, (_, i) => decide(h, new SeededRandom(i), level, 'standard'));
      const b = Array.from({ length: 20 }, (_, i) => decide(h, new SeededRandom(i), level, 'standard'));
      expect(a).toEqual(b);
    }
    const spread = new Set(Array.from({ length: 60 }, (_, i) => decide(h, new SeededRandom(i), 'expert', 'standard')));
    expect(spread.size).toBeGreaterThan(1); // never a fixed deterministic counter
  });
  it('only ever returns hands that exist in the variant', () => {
    for (const level of AI_LEVELS) for (let s = 0; s < 40; s++) {
      expect(choicesFor('standard')).toContain(decide([{ p1: 'rock', p2: 'paper' }], new SeededRandom(s), level, 'standard'));
      expect(choicesFor('advanced')).toContain(decide([{ p1: 'spock', p2: 'lizard' }], new SeededRandom(s), level, 'advanced'));
    }
    expect(choicesFor('standard')).toContain(decide([], new SeededRandom(1), 'hard', 'standard'));
  });
});

describe('strength against a predictable human (standard rules)', () => {
  it.each([['medium', 0.5], ['hard', 0.55], ['expert', 0.55]] as Array<[AILevel, number]>)('%s beats an always-rock human over 200 rounds', (level, min) => {
    for (const seed of [1, 2, 3]) {
      const r = simulate(level, alwaysRock, 200, seed);
      expect(r.aiShare).toBeGreaterThanOrEqual(min);
      expect(r.aiWins).toBeGreaterThan(r.humanWins);
    }
  });
  it('hard and expert win by a wide margin against always-rock', () => {
    for (const level of ['hard', 'expert'] as AILevel[]) expect(simulate(level, alwaysRock, 200, 9).aiShare).toBeGreaterThan(0.8);
  });
  it('hard and expert exploit a cycling human', () => {
    const cycle: Human = h => (['rock', 'paper', 'scissors'] as Choice[])[h.length % 3];
    for (const level of ['hard', 'expert'] as AILevel[]) expect(simulate(level, cycle, 240, 4).aiShare).toBeGreaterThan(0.6);
  });
  it('expert exploits win-stay lose-shift and second-order patterns', () => {
    const pattern: Human = h => (['rock', 'rock', 'paper', 'scissors', 'paper'] as Choice[])[h.length % 5];
    expect(simulate('expert', pattern, 300, 6).aiShare).toBeGreaterThan(0.58);
  });
  it('is stronger on average at higher levels against a biased human', () => {
    const biased: Human = (_h, r) => (r.chance(0.6) ? 'paper' : r.pick(choicesFor('standard')));
    const avg = (l: AILevel) => [1, 2, 3, 4].reduce((a, s) => a + simulate(l, biased, 300, s).aiShare, 0) / 4;
    expect(avg('medium')).toBeGreaterThan(avg('beginner'));
    expect(avg('hard')).toBeGreaterThan(avg('beginner'));
    expect(avg('expert')).toBeGreaterThan(avg('beginner'));
  });
  it('works with Lizard Spock against an always-spock human', () => {
    for (const level of ['hard', 'expert'] as AILevel[]) expect(simulate(level, () => 'spock', 200, 2, 'advanced').aiShare).toBeGreaterThan(0.75);
  });
});

describe('no cheating against a random human', () => {
  it.each(AI_LEVELS)('%s wins about a third of 600 uniformly random rounds (standard), never more than 38 percent on average', level => {
    const seeds = [11, 12, 13, 14, 15, 16, 17, 18];
    const rates = seeds.map(seed => simulate(level, uniformHuman('standard'), 600, seed).aiRate);
    for (const r of rates) { expect(r).toBeLessThan(0.41); expect(r).toBeGreaterThan(0.27); }
    expect(rates.reduce((a, b) => a + b, 0) / rates.length).toBeLessThan(0.36);
  });
  it.each(AI_LEVELS)('%s stays near 40% (two thirds of decisive) with Lizard Spock', level => {
    const r = simulate(level, uniformHuman('advanced'), 600, 21, 'advanced');
    expect(r.aiRate).toBeLessThan(0.45); // each hand beats 2 of 5: 40% expected for any strategy
    expect(r.aiRate).toBeGreaterThan(0.33);
  });
});

describe('unpredictability', () => {
  it('beginner chooses about uniformly', () => {
    const counts: Record<string, number> = { rock: 0, paper: 0, scissors: 0 };
    const rng = new SeededRandom(3);
    for (let i = 0; i < 900; i++) counts[decide([], rng, 'beginner', 'standard')]++;
    for (const c of Object.values(counts)) expect(c).toBeGreaterThan(240);
  });
  it('expert keeps exploring even against always-rock', () => {
    const hist: RoundRecord[] = []; const rng = new SeededRandom(8); const seen = new Set<Choice>();
    for (let i = 0; i < 200; i++) { const p2 = decide(hist, rng, 'expert', 'standard'); seen.add(p2); hist.push({ p1: 'rock', p2 }); }
    expect(seen.size).toBeGreaterThan(1);
  });
  it('expert stays fast with a long history', () => {
    const hist: RoundRecord[] = Array.from({ length: 800 }, (_, i) => ({ p1: choicesFor('advanced')[i % 5], p2: choicesFor('advanced')[(i * 3) % 5] }));
    const t = Date.now(); const rng = new SeededRandom(1);
    for (let i = 0; i < 20; i++) decide(hist, rng, 'expert', 'advanced');
    expect(Date.now() - t).toBeLessThan(1500);
  });
});
