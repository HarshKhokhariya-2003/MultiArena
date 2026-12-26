import { ADVANCED_CHOICES, BEATS, STANDARD_CHOICES, beatenBy, beats, defeats, matchWinner, outcome, tallyHistory, verbText, winsNeeded, type Choice } from '../RPSRules';

describe('standard outcomes (all nine combinations)', () => {
  const table: Array<[Choice, Choice, 'win' | 'lose' | 'draw']> = [
    ['rock', 'rock', 'draw'], ['rock', 'paper', 'lose'], ['rock', 'scissors', 'win'],
    ['paper', 'rock', 'win'], ['paper', 'paper', 'draw'], ['paper', 'scissors', 'lose'],
    ['scissors', 'rock', 'lose'], ['scissors', 'paper', 'win'], ['scissors', 'scissors', 'draw'],
  ];
  it.each(table)('%s vs %s is a %s', (a, b, o) => { expect(outcome(a, b)).toBe(o); });
  it('covers every standard pair', () => { expect(table).toHaveLength(9); expect(new Set(table.map(t => `${t[0]}${t[1]}`)).size).toBe(9); });
});

describe('advanced outcomes (all twenty-five combinations)', () => {
  it('has exactly one result for every ordered pair', () => {
    let n = 0;
    for (const a of ADVANCED_CHOICES) for (const b of ADVANCED_CHOICES) {
      n++;
      const results = [beats(a, b), beats(b, a), a === b];
      expect(results.filter(Boolean)).toHaveLength(1);
      expect(outcome(a, b)).toBe(a === b ? 'draw' : beats(a, b) ? 'win' : 'lose');
      if (a !== b) expect(outcome(b, a)).toBe(outcome(a, b) === 'win' ? 'lose' : 'win');
    }
    expect(n).toBe(25);
  });
  it('every choice beats exactly two and loses to exactly two', () => {
    for (const c of ADVANCED_CHOICES) {
      expect(defeats(c, 'advanced')).toHaveLength(2);
      expect(beatenBy(c, 'advanced')).toHaveLength(2);
    }
  });
  it('matches the published Lizard Spock matrix', () => {
    const expected: Record<string, string> = {
      'scissors>paper': 'cuts', 'paper>rock': 'covers', 'rock>lizard': 'crushes', 'lizard>spock': 'poisons', 'spock>scissors': 'smashes',
      'scissors>lizard': 'defeats', 'lizard>paper': 'eats', 'paper>spock': 'disproves', 'spock>rock': 'vaporizes', 'rock>scissors': 'crushes',
    };
    expect(BEATS).toHaveLength(10);
    for (const b of BEATS) expect(expected[`${b.winner}>${b.loser}`]).toBe(b.verb);
  });
  it('standard play only uses its own three hands, each beating one and losing to one', () => {
    for (const c of STANDARD_CHOICES) { expect(defeats(c, 'standard')).toHaveLength(1); expect(beatenBy(c, 'standard')).toHaveLength(1); }
    expect(BEATS.filter(b => b.std)).toHaveLength(3);
  });
});

describe('verbs', () => {
  it('names the winning pair either way round', () => {
    expect(verbText('paper', 'rock')).toBe('Paper covers Rock');
    expect(verbText('rock', 'paper')).toBe('Paper covers Rock');
    expect(verbText('spock', 'rock')).toBe('Spock vaporizes Rock');
    expect(verbText('scissors', 'lizard')).toBe('Scissors defeats Lizard');
    expect(verbText('rock', 'rock')).toBeNull();
  });
  it('has a verb for each of the 20 decisive ordered pairs', () => {
    let n = 0;
    for (const a of ADVANCED_CHOICES) for (const b of ADVANCED_CHOICES) if (a !== b) { expect(verbText(a, b)).toEqual(expect.any(String)); n++; }
    expect(n).toBe(20);
  });
});

describe('match arithmetic', () => {
  it('needs the majority of the best-of length', () => {
    expect([3, 5, 7, 11].map(winsNeeded)).toEqual([2, 3, 4, 6]);
    expect(winsNeeded(0)).toBe(Infinity);
  });
  it('declares a winner only at the target', () => {
    expect(matchWinner(1, 1, 3)).toBeNull();
    expect(matchWinner(2, 1, 3)).toBe('p1');
    expect(matchWinner(2, 3, 5)).toBe('p2');
    expect(matchWinner(50, 0, 0)).toBeNull();
  });
  it('derives scores, draws and streaks from history; draws never score', () => {
    const t = tallyHistory([
      { p1: 'rock', p2: 'scissors' }, { p1: 'rock', p2: 'rock' }, { p1: 'paper', p2: 'rock' }, { p1: 'rock', p2: 'paper' }, { p1: 'rock', p2: 'scissors' },
    ]);
    expect(t).toMatchObject({ p1: 3, p2: 1, draws: 1, decisive: 4, streak: 1, longestStreak: 2 });
  });
});
