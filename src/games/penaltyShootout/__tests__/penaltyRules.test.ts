import { decideShootout } from '../PenaltyShootoutRules';
import { shooterForKick } from '../PenaltyShootoutRules';
import { resolvePenaltySettings, validatePenaltyOptions } from '../PenaltyShootoutConfig';
import { config } from '../testkit/harness';

const r = (mode: 'classic' | 'quick' | 'target', attempts: number, t1: number, t2: number, s1: number, s2: number) =>
  decideShootout({ mode, attempts, taken: { p1: t1, p2: t2 }, score: { p1: s1, p2: s2 } });

describe('penalty shoot-out rules', () => {
  it('player 1 kicks first and kicks alternate', () => {
    expect([0, 1, 2, 3].map(shooterForKick)).toEqual(['p1', 'p2', 'p1', 'p2']);
  });
  it('is not decided early while the trailing side can still draw level', () => {
    expect(r('classic', 5, 3, 3, 2, 1).done).toBe(false);
  });
  it('finishes early when the trailing side can no longer catch up', () => {
    const d = r('classic', 5, 4, 3, 4, 0);
    expect(d.done && d.winner).toBe('p1');
  });
  it('quick penalty uses three kicks', () => {
    expect(resolvePenaltySettings(config({ mode: 'quick' })).attempts).toBe(3);
    const d = r('quick', 3, 3, 3, 2, 1);
    expect(d.done && d.winner).toBe('p1');
  });
  it('a tie after the regular kicks goes to sudden death', () => {
    const d = r('classic', 5, 5, 5, 3, 3);
    expect(d.done).toBe(false);
    expect(d.sudden).toBe(true);
  });
  it('sudden death ends when one side leads after both have kicked', () => {
    const d = r('classic', 5, 6, 6, 4, 3);
    expect(d.done && d.winner).toBe('p1');
    expect(r('classic', 5, 6, 5, 4, 3).done).toBe(false);
  });
  it('validates options', () => {
    expect(validatePenaltyOptions({ mode: 'classic', attempts: 5 })).toBeNull();
    expect(validatePenaltyOptions({ mode: 'bogus' })).not.toBeNull();
  });
});
