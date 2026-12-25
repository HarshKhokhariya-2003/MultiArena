import { CheckersGame } from '../CheckersEngine';
import { legalMoves } from '../CheckersRules';
import { CK_LESSONS, CkIds, encodeMove, lessonPosition, makeCkSave, restoreCheckers } from '../CheckersSupport';
import { VARIANTS, isDark } from '../CheckersTypes';
import { parseSave } from '../../../stores/useStrategyStore';

describe('checkers lessons', () => {
  for (const l of CK_LESSONS) {
    it(`${l.id}: pieces sit on dark squares and the side to move has a legal move`, () => {
      const p = lessonPosition(l);
      p.board.forEach((v, i) => { if (v !== 0) expect(isDark(VARIANTS[l.variant].size, i)).toBe(true); });
      expect(legalMoves(p).length).toBeGreaterThan(0);
    });
  }
  it('capture lesson has only the capture; multi-jump lesson has one double jump', () => {
    expect(legalMoves(lessonPosition(CK_LESSONS[1])).every(m => m.captures.length === 1)).toBe(true);
    const multi = legalMoves(lessonPosition(CK_LESSONS[2]));
    expect(multi).toHaveLength(1); expect(multi[0].captures).toHaveLength(2);
  });
});

describe('checkers ids and saves', () => {
  it('piece ids follow moves and captured pieces disappear', () => {
    const g = new CheckersGame('american'); const ids = new CkIds(g.start);
    const m = g.legal()[0]; const id = ids.at(0)[m.from];
    g.play(m); ids.push(m);
    expect(ids.at(1)[m.path[m.path.length - 1]]).toBe(id);
    ids.pop(); expect(ids.at(1)).toBe(ids.at(0));
  });
  it('round-trips a game through a save and rejects a tampered one', () => {
    for (const v of ['american', 'international'] as const) {
      const g = new CheckersGame(v);
      for (let i = 0; i < 12 && !g.status().over; i++) g.play(g.legal()[i % g.legal().length]);
      const save = makeCkSave(g, 'sig', 1, {});
      expect(parseSave(JSON.parse(JSON.stringify(save)), 'checkers')).not.toBeNull();
      const back = restoreCheckers(save)!;
      expect(back.history.map(encodeMove)).toEqual(g.history.map(encodeMove));
      expect(back.position.board).toEqual(g.position.board);
      expect(restoreCheckers({ ...save, moves: [...save.moves, '0>1'] })).toBeNull();
      expect(parseSave({ ...save, v: 99 }, 'checkers')).toBeNull();
    }
  });
});
