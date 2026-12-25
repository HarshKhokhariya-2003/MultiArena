import { choosePushOut, initialState, legalTargets, needsCall, remainingFor, resolveShot, type PoolState } from '../PoolRules';
import { newRecord } from '../PoolPhysics';
import type { ShotRecord } from '../PoolTypes';

const rec = (o: Omit<Partial<ShotRecord>, 'pocketed'> & { pocketed?: number[] } = {}): ShotRecord => {
  const r = newRecord();
  r.firstContact = o.firstContact === undefined ? 1 : o.firstContact;
  r.railAfterContact = o.railAfterContact ?? true;
  r.cuePocketed = o.cuePocketed ?? false;
  r.pocketed = (o.pocketed ?? []).map(id => ({ id, pocket: 2 }));
  if (o.cuePocketed) r.pocketed.push({ id: 0, pocket: 2 });
  r.objectBallsOnRail = o.objectBallsOnRail ?? new Set<number>();
  return r;
};
const meta = { called: null as number | null, pushOut: false };
const afterBreak = (s: PoolState): PoolState => { const x = { ...s, onTable: s.onTable.slice(), groups: [...s.groups] as PoolState['groups'], fouls: [...s.fouls] as [number, number] }; x.breakPending = false; x.ballInHand = false; return x; };

describe('8-ball rules', () => {
  const start = () => initialState('eight');
  it('legal break: four balls to a cushion, turn passes, table stays open', () => {
    const r = resolveShot(start(), rec({ objectBallsOnRail: new Set([3, 4, 9, 12]) }), meta);
    expect(r.foul).toBeNull(); expect(r.breakLegal).toBe(true);
    expect(r.state.current).toBe(1); expect(r.state.open).toBe(true); expect(r.state.ballInHand).toBe(false);
  });
  it('legal break with a pocketed ball keeps the turn and leaves the table open', () => {
    const r = resolveShot(start(), rec({ pocketed: [4], objectBallsOnRail: new Set([3]) }), meta);
    expect(r.continues).toBe(true); expect(r.state.open).toBe(true); expect(r.state.current).toBe(0);
  });
  it('illegal break is a foul with the cue ball in hand behind the head string', () => {
    const r = resolveShot(start(), rec({ objectBallsOnRail: new Set([3, 4]) }), meta);
    expect(r.foul).toMatch(/Illegal break/); expect(r.state.current).toBe(1); expect(r.state.ballInHand).toBe(true); expect(r.state.handZone).toBe('head');
  });
  it('8-ball on the break is re-spotted and play continues', () => {
    const r = resolveShot(start(), rec({ pocketed: [8], objectBallsOnRail: new Set([3, 4, 5, 6]) }), meta);
    expect(r.state.winner).toBeNull(); expect(r.respotted).toEqual([8]); expect(r.state.onTable[8]).toBe(true); expect(r.state.current).toBe(0);
  });
  it('scratch on the break gives the opponent the cue ball in hand', () => {
    const r = resolveShot(start(), rec({ cuePocketed: true, objectBallsOnRail: new Set([3, 4, 5, 6]) }), meta);
    expect(r.foul).toMatch(/Scratch/); expect(r.state.current).toBe(1); expect(r.state.ballInHand).toBe(true);
  });
  it('first legally pocketed ball assigns the groups on an open table', () => {
    const r = resolveShot(afterBreak(start()), rec({ firstContact: 2, pocketed: [2] }), meta);
    expect(r.assigned).toBe('solids'); expect(r.state.groups).toEqual(['solids', 'stripes']); expect(r.continues).toBe(true);
    const r2 = resolveShot(afterBreak(start()), rec({ firstContact: 10, pocketed: [10] }), meta);
    expect(r2.state.groups).toEqual(['stripes', 'solids']);
  });
  it('does not treat every pocketed ball as a point: pocketing only the opponent ball ends the turn', () => {
    const s = afterBreak(start()); s.open = false; s.groups = ['solids', 'stripes'];
    const r = resolveShot(s, rec({ firstContact: 3, pocketed: [10] }), meta);
    expect(r.continues).toBe(false); expect(r.state.current).toBe(1); expect(r.foul).toBeNull();
  });
  it('legal first contact: hitting the opponent group first is a foul', () => {
    const s = afterBreak(start()); s.open = false; s.groups = ['solids', 'stripes'];
    const r = resolveShot(s, rec({ firstContact: 11, pocketed: [3] }), meta);
    expect(r.foul).toMatch(/opponent/); expect(r.state.ballInHand).toBe(true); expect(r.state.current).toBe(1); expect(r.state.handZone).toBe('any');
  });
  it('no contact and no cushion are fouls', () => {
    const s = afterBreak(start());
    expect(resolveShot(s, rec({ firstContact: null }), meta).foul).toMatch(/No ball was hit/);
    expect(resolveShot(s, rec({ firstContact: 2, railAfterContact: false }), meta).foul).toMatch(/cushion/);
    expect(resolveShot(s, rec({ firstContact: 8 }), meta).foul).toMatch(/8-ball first/);
  });
  it('a pocketed ball excuses the cushion requirement', () => {
    expect(resolveShot(afterBreak(start()), rec({ firstContact: 2, railAfterContact: false, pocketed: [2] }), meta).foul).toBeNull();
  });
  it('a scratch loses the turn and the opponent gets ball in hand anywhere', () => {
    const r = resolveShot(afterBreak(start()), rec({ firstContact: 2, cuePocketed: true }), meta);
    expect(r.foul).toMatch(/Scratch/); expect(r.state.ballInHand).toBe(true); expect(r.state.handZone).toBe('any');
  });
  describe('the 8-ball', () => {
    const cleared = (): PoolState => {
      const s = afterBreak(start()); s.open = false; s.groups = ['solids', 'stripes'];
      for (let i = 1; i <= 7; i++) s.onTable[i] = false;
      return s;
    };
    it('needs a called pocket once the group is gone', () => {
      expect(needsCall(cleared())).toBe(true);
      expect(needsCall(start())).toBe(false);
      expect(legalTargets(cleared())).toEqual([8]);
    });
    it('wins in the called pocket', () => {
      const r = resolveShot(cleared(), rec({ firstContact: 8, pocketed: [8] }), { called: 2, pushOut: false });
      expect(r.state.winner).toBe(0);
    });
    it('loses in the wrong pocket, uncalled, or with a scratch', () => {
      expect(resolveShot(cleared(), rec({ firstContact: 8, pocketed: [8] }), { called: 4, pushOut: false }).state.winner).toBe(1);
      expect(resolveShot(cleared(), rec({ firstContact: 8, pocketed: [8] }), meta).state.winner).toBe(1);
      expect(resolveShot(cleared(), rec({ firstContact: 8, pocketed: [8], cuePocketed: true }), { called: 2, pushOut: false }).state.winner).toBe(1);
    });
    it('pocketing the 8 early loses the game', () => {
      const s = afterBreak(start()); s.open = false; s.groups = ['solids', 'stripes'];
      expect(resolveShot(s, rec({ firstContact: 3, pocketed: [8] }), { called: 2, pushOut: false }).state.winner).toBe(1);
    });
    it('a clean miss on the 8 just passes the turn', () => {
      const r = resolveShot(cleared(), rec({ firstContact: 8 }), meta);
      expect(r.state.winner).toBeNull(); expect(r.state.current).toBe(1);
    });
  });
  it('remaining balls per group', () => {
    const s = afterBreak(start()); s.groups = ['solids', 'stripes']; s.onTable[3] = false;
    expect(remainingFor(s, 0)).toHaveLength(6); expect(remainingFor(s, 1)).toHaveLength(7);
  });
});

describe('9-ball rules', () => {
  const start = () => initialState('nine');
  it('legal first contact is the lowest ball', () => {
    const s = afterBreak(start()); s.onTable[1] = false;
    expect(legalTargets(s)).toEqual([2]);
    expect(resolveShot(s, rec({ firstContact: 3 }), meta).foul).toMatch(/must be hit first/);
    expect(resolveShot(s, rec({ firstContact: 2 }), meta).foul).toBeNull();
  });
  it('a combination that pockets the 9 wins', () => {
    const r = resolveShot(afterBreak(start()), rec({ firstContact: 1, pocketed: [9] }), meta);
    expect(r.state.winner).toBe(0);
  });
  it('9 on a legal break wins; 9 on a foul is re-spotted', () => {
    expect(resolveShot(start(), rec({ firstContact: 1, pocketed: [9] }), meta).state.winner).toBe(0);
    const r = resolveShot(afterBreak(start()), rec({ firstContact: 2, pocketed: [9] }), meta);
    expect(r.state.winner).toBeNull(); expect(r.respotted).toEqual([9]); expect(r.state.onTable[9]).toBe(true); expect(r.state.ballInHand).toBe(true);
  });
  it('continues after pocketing, switches otherwise', () => {
    expect(resolveShot(afterBreak(start()), rec({ firstContact: 1, pocketed: [4] }), meta).continues).toBe(true);
    const r = resolveShot(afterBreak(start()), rec({ firstContact: 1 }), meta);
    expect(r.continues).toBe(false); expect(r.state.current).toBe(1);
  });
  it('three consecutive fouls lose, with a warning after two', () => {
    let s = afterBreak(start());
    const foul = (st: PoolState) => resolveShot(st, rec({ firstContact: 5 }), meta);
    let r = foul(s); expect(r.state.fouls[0]).toBe(1); expect(r.warning).toBeNull();
    s = { ...afterBreak(r.state), current: 0 }; r = foul(s); expect(r.warning).toMatch(/Warning/); expect(r.state.fouls[0]).toBe(2);
    s = { ...afterBreak(r.state), current: 0 }; r = foul(s);
    expect(r.state.winner).toBe(1); expect(r.state.reason).toMatch(/Three consecutive/);
  });
  it('a legal shot resets the foul count', () => {
    const s = afterBreak(start()); s.fouls = [2, 0];
    expect(resolveShot(s, rec({ firstContact: 1, pocketed: [1] }), meta).state.fouls[0]).toBe(0);
  });
  it('break fouls: no balls to a rail', () => {
    const r = resolveShot(start(), rec({ firstContact: 1, objectBallsOnRail: new Set([2]) }), meta);
    expect(r.foul).toMatch(/Illegal break/); expect(r.state.ballInHand).toBe(true);
  });
  it('push-out: offered after a legal break that ended the turn, respots pocketed balls, opponent chooses', () => {
    const br = resolveShot(start(), rec({ firstContact: 1, objectBallsOnRail: new Set([2, 3, 4, 5]) }), meta);
    expect(br.state.pushOutAvailable).toBe(true); expect(br.state.current).toBe(1);
    const po = resolveShot(br.state, rec({ firstContact: 6, railAfterContact: false, pocketed: [5] }), { called: null, pushOut: true });
    expect(po.foul).toBeNull(); expect(po.respotted).toEqual([5]); expect(po.state.onTable[5]).toBe(true);
    expect(po.state.pushOutChoicePending).toBe(true); expect(po.state.current).toBe(0);
    expect(choosePushOut(po.state, true).current).toBe(0);
    expect(choosePushOut(po.state, false).current).toBe(1);
  });
  it('push-out is not available after the first shot', () => {
    const s = afterBreak(start());
    expect(resolveShot(s, rec({ firstContact: 4 }), { called: null, pushOut: true }).foul).toMatch(/must be hit first/);
  });
});
