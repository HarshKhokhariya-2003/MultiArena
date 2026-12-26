/** Pure rules for Rock Paper Scissors, including the Lizard Spock extension. No UI and no randomness here. */
export type Choice = 'rock' | 'paper' | 'scissors' | 'lizard' | 'spock';
export type Variant = 'standard' | 'advanced';
export type Outcome = 'win' | 'lose' | 'draw';

export const STANDARD_CHOICES: readonly Choice[] = ['rock', 'paper', 'scissors'];
export const ADVANCED_CHOICES: readonly Choice[] = ['rock', 'paper', 'scissors', 'lizard', 'spock'];
export const ALL_CHOICES = ADVANCED_CHOICES;
export const CHOICE_LABEL: Record<Choice, string> = { rock: 'Rock', paper: 'Paper', scissors: 'Scissors', lizard: 'Lizard', spock: 'Spock' };

export const isChoice = (v: unknown): v is Choice => typeof v === 'string' && (ADVANCED_CHOICES as readonly string[]).includes(v);
export const choicesFor = (variant: Variant): readonly Choice[] => (variant === 'advanced' ? ADVANCED_CHOICES : STANDARD_CHOICES);
export const isAllowed = (variant: Variant, c: Choice): boolean => choicesFor(variant).includes(c);

/** Winner -> loser pairs with the verb that explains the win. The standard game uses the three marked `std`. */
export const BEATS: ReadonlyArray<{ winner: Choice; loser: Choice; verb: string; std: boolean }> = [
  { winner: 'scissors', loser: 'paper', verb: 'cuts', std: true },
  { winner: 'paper', loser: 'rock', verb: 'covers', std: true },
  { winner: 'rock', loser: 'lizard', verb: 'crushes', std: false },
  { winner: 'lizard', loser: 'spock', verb: 'poisons', std: false },
  { winner: 'spock', loser: 'scissors', verb: 'smashes', std: false },
  { winner: 'scissors', loser: 'lizard', verb: 'defeats', std: false },
  { winner: 'lizard', loser: 'paper', verb: 'eats', std: false },
  { winner: 'paper', loser: 'spock', verb: 'disproves', std: false },
  { winner: 'spock', loser: 'rock', verb: 'vaporizes', std: false },
  { winner: 'rock', loser: 'scissors', verb: 'crushes', std: true },
];

/** Does `a` beat `b`? */
export function beats(a: Choice, b: Choice): boolean {
  return BEATS.some(p => p.winner === a && p.loser === b);
}

/** Outcome from the first player's point of view. */
export function outcome(a: Choice, b: Choice): Outcome {
  if (a === b) return 'draw';
  return beats(a, b) ? 'win' : 'lose';
}

/** Text for the winning pair, for example 'Paper covers Rock'. Null for a draw. */
export function verbText(a: Choice, b: Choice): string | null {
  const w = BEATS.find(p => (p.winner === a && p.loser === b) || (p.winner === b && p.loser === a));
  return w ? `${CHOICE_LABEL[w.winner]} ${w.verb} ${CHOICE_LABEL[w.loser]}` : null;
}

/** The choices (within the variant) that beat `c`. */
export const beatenBy = (c: Choice, variant: Variant): Choice[] => choicesFor(variant).filter(x => beats(x, c));
/** The choices (within the variant) that `c` beats. */
export const defeats = (c: Choice, variant: Variant): Choice[] => choicesFor(variant).filter(x => beats(c, x));

/** Rounds needed to win a best-of-n match. Endless (0) has no target. */
export const winsNeeded = (bestOf: number): number => (bestOf > 0 ? Math.ceil(bestOf / 2) : Infinity);

export type RoundRecord = { p1: Choice; p2: Choice };

export type Tally = { p1: number; p2: number; draws: number; streak: number; longestStreak: number; decisive: number };

/** Re-derives scores and streaks from the completed-round history. The history is the single source of truth. */
export function tallyHistory(history: ReadonlyArray<RoundRecord>): Tally {
  const t: Tally = { p1: 0, p2: 0, draws: 0, streak: 0, longestStreak: 0, decisive: 0 };
  for (const r of history) {
    const o = outcome(r.p1, r.p2);
    if (o === 'draw') { t.draws++; continue; }
    t.decisive++;
    if (o === 'win') { t.p1++; t.streak++; t.longestStreak = Math.max(t.longestStreak, t.streak); } else { t.p2++; t.streak = 0; }
  }
  return t;
}

/** Winner once somebody has reached the target, else null. */
export function matchWinner(p1: number, p2: number, bestOf: number): 'p1' | 'p2' | null {
  const need = winsNeeded(bestOf);
  if (p1 >= need) return 'p1';
  if (p2 >= need) return 'p2';
  return null;
}
