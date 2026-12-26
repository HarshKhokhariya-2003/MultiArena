import { MemoryEngine, generateLayout, seededOrder } from '../MemoryEngine';
import type { EngineConfig } from '../MemoryTypes';

const cfg = (o: Partial<EngineConfig> = {}): EngineConfig => ({ rows: 2, cols: 3, players: 2, turnRule: 'again', previewMs: 0, timeLimitMs: null, moveLimit: null, seed: 1, ...o });
/** Finds indices of the two cards of one identity and one card each of two others. */
const partner = (e: MemoryEngine, i: number) => e.cards.findIndex((c, j) => j !== i && c.identity === e.cards[i].identity);
const firstOther = (e: MemoryEngine, i: number) => e.cards.findIndex((c, j) => j !== i && c.identity !== e.cards[i].identity && c.state === 'down');

describe('layout generation', () => {
  it('has exactly two cards per identity for every board size and is reproducible', () => {
    for (const n of [6, 12, 16, 24, 36]) {
      const l = generateLayout(n, 42);
      expect(l).toHaveLength(n);
      for (let id = 0; id < n / 2; id++) expect(l.filter(x => x === id)).toHaveLength(2);
      expect(generateLayout(n, 42)).toEqual(l);
    }
    expect(generateLayout(16, 1)).not.toEqual(generateLayout(16, 2));
    expect(seededOrder(10, 3).slice().sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
  it('is actually shuffled (not left in pair order) and rejects odd boards', () => {
    expect(generateLayout(36, 9).some((v, i) => i % 2 === 0 && generateLayout(36, 9)[i + 1] !== v)).toBe(true);
    expect(() => generateLayout(5, 1)).toThrow();
    expect(() => new MemoryEngine(cfg({ rows: 3, cols: 3 }))).toThrow();
  });
});

describe('selection rules', () => {
  it('flips one then two cards, locks while resolving, and refuses illegal selections', () => {
    const e = new MemoryEngine(cfg());
    const r1 = e.select(0);
    expect(r1).toMatchObject({ ok: true, stage: 'first', index: 0 });
    expect(e.select(0)).toEqual({ ok: false, reason: 'alreadyUp' });
    expect(e.select(99)).toEqual({ ok: false, reason: 'badIndex' });
    expect(e.select(-1)).toEqual({ ok: false, reason: 'badIndex' });
    const bIdx = firstOther(e, 0);
    const r2 = e.select(bIdx);
    expect(r2).toMatchObject({ ok: true, stage: 'second' });
    expect(e.resolving).toBe(true);
    const third = e.cards.findIndex(c => c.state === 'down');
    expect(e.select(third)).toEqual({ ok: false, reason: 'resolving' });
    expect(e.canSelect(third)).toBe(false);
    expect(e.attempts).toBe(1);
    e.resolve();
    expect(e.resolving).toBe(false);
    expect(e.canSelect(third)).toBe(true);
  });
  it('resolve does nothing when nothing is pending', () => { expect(new MemoryEngine(cfg()).resolve()).toBeNull(); });
  it('never lets matched cards be selected again', () => {
    const e = new MemoryEngine(cfg());
    const p = partner(e, 0);
    e.select(0); e.select(p); e.resolve();
    expect(e.select(0)).toEqual({ ok: false, reason: 'matched' });
    expect(e.select(p)).toEqual({ ok: false, reason: 'matched' });
    expect(e.faceDownIndices()).not.toContain(0);
  });
});

describe('turn rules and scoring', () => {
  it('a match scores one point and keeps the turn (again); a mismatch passes it', () => {
    const e = new MemoryEngine(cfg({ rows: 4, cols: 4 }));
    const p = partner(e, 0);
    e.select(0); e.select(p);
    const r = e.resolve()!;
    expect(r).toMatchObject({ match: true, seat: 0, next: 0, streak: 1 });
    expect(e.scores).toEqual([1, 0]); expect(e.current).toBe(0);
    const a = e.cards.findIndex(c => c.state === 'down');
    e.select(a); e.select(firstOther(e, a));
    const m = e.resolve()!;
    expect(m).toMatchObject({ match: false, seat: 0, next: 1, streak: 0 });
    expect(e.current).toBe(1); expect(e.scores).toEqual([1, 0]);
    expect(e.cards.filter(c => c.state === 'up')).toHaveLength(0);
  });
  it('alternate always passes the turn', () => {
    const e = new MemoryEngine(cfg({ turnRule: 'alternate' }));
    e.select(0); e.select(partner(e, 0));
    expect(e.resolve()).toMatchObject({ match: true, next: 1 });
    expect(e.current).toBe(1);
  });
  it('tracks attempts, streaks and the longest streak', () => {
    const e = new MemoryEngine(cfg({ rows: 4, cols: 4, players: 1 }));
    for (let k = 0; k < 3; k++) { const a = e.cards.findIndex(c => c.state === 'down'); e.select(a); e.select(partner(e, a)); e.resolve(); }
    expect(e.streak[0]).toBe(3); expect(e.longest[0]).toBe(3); expect(e.attempts).toBe(3);
    const a = e.cards.findIndex(c => c.state === 'down'); e.select(a); e.select(firstOther(e, a)); e.resolve();
    expect(e.streak[0]).toBe(0); expect(e.longest[0]).toBe(3); expect(e.attempts).toBe(4); expect(e.attemptsBy).toEqual([4, 0]);
    expect(e.current).toBe(0); // solo never hands the turn over
  });
});

describe('completion and winner', () => {
  const playAll = (e: MemoryEngine, who: (pairNo: number) => boolean) => {
    // Plays every pair as a match; `who` is unused in solo
    let n = 0;
    while (!e.over) { const a = e.cards.findIndex(c => c.state === 'down'); e.select(a); e.select(partner(e, a)); e.resolve(); n++; if (!who(n)) break; }
  };
  it('completes with the winner decided by pairs, draws on equal pairs', () => {
    const e = new MemoryEngine(cfg({ turnRule: 'alternate' })); // 3 pairs alternate: seat0 gets 2, seat1 gets 1
    playAll(e, () => true);
    expect(e.outcome()).toEqual({ winner: 0, reason: 'complete', completed: true });
    expect(e.scores).toEqual([2, 1]);
    const d = new MemoryEngine(cfg({ rows: 2, cols: 4, turnRule: 'alternate' })); // 4 pairs: 2-2
    playAll(d, () => true);
    expect(d.outcome()).toMatchObject({ winner: 'draw', completed: true });
    const w = new MemoryEngine(cfg()); // seat 1 wins when seat 0 mismatches first
    w.select(0); w.select(firstOther(w, 0)); w.resolve();
    playAll(w, () => true);
    expect(w.outcome()).toMatchObject({ winner: 1 });
  });
  it('refuses selection after the game is over', () => {
    const e = new MemoryEngine(cfg({ players: 1 }));
    playAll(e, () => true);
    expect(e.select(0)).toEqual({ ok: false, reason: 'notPlaying' });
  });
});

describe('Limited Moves', () => {
  it('fails when the attempt cap is exceeded but succeeds when the last attempt completes the board', () => {
    const e = new MemoryEngine(cfg({ players: 1, moveLimit: 4 }));
    for (let k = 0; k < 4; k++) {
      const a = e.cards.findIndex(c => c.state === 'down'); e.select(a); e.select(firstOther(e, a));
      const r = e.resolve()!;
      expect(r.ended).toBe(k === 3 ? 'moves' : null);
    }
    expect(e.outcome()).toEqual({ winner: 'none', reason: 'moves', completed: false });
    expect(e.movesLeft).toBe(0);
    const ok = new MemoryEngine(cfg({ players: 1, moveLimit: 3 }));
    for (let k = 0; k < 3; k++) { const a = ok.cards.findIndex(c => c.state === 'down'); ok.select(a); ok.select(partner(ok, a)); ok.resolve(); }
    expect(ok.outcome()).toMatchObject({ completed: true, reason: 'complete' });
  });
  it('rejects a move limit below the pair count', () => { expect(() => new MemoryEngine(cfg({ moveLimit: 2 }))).toThrow(); });
});

describe('Time Attack and the clock', () => {
  it('only advances through tick, ends at the limit and scores the pairs collected', () => {
    const e = new MemoryEngine(cfg({ rows: 4, cols: 4, players: 1, timeLimitMs: 5000 }));
    e.select(0); e.select(partner(e, 0)); e.resolve();
    expect(e.clockMs).toBe(0);
    e.tick(2000); expect(e.timeLeftMs).toBe(3000);
    e.tick(0); e.tick(-5); expect(e.clockMs).toBe(2000);
    const t = e.tick(4000);
    expect(t.ended).toBe('timeout');
    expect(e.over).toBe(true); expect(e.clockMs).toBe(5000);
    expect(e.outcome()).toEqual({ winner: 'none', reason: 'timeout', completed: false });
    expect(e.scores[0]).toBe(1);
    expect(e.tick(1000).ended).toBeNull(); expect(e.clockMs).toBe(5000);
  });
  it('auto-resolves a pair that is in flight when time runs out', () => {
    const e = new MemoryEngine(cfg({ players: 1, timeLimitMs: 1000 }));
    e.select(0); e.select(partner(e, 0));
    const t = e.tick(1500);
    expect(t.autoResolved).toMatchObject({ match: true });
    expect(e.scores[0]).toBe(1); expect(e.resolving).toBe(false); expect(e.outcome()?.reason).toBe('timeout');
  });
  it('a board cleared before the clock expires is a completed game', () => {
    const e = new MemoryEngine(cfg({ players: 1, timeLimitMs: 60000 }));
    while (!e.over) { const a = e.cards.findIndex(c => c.state === 'down'); e.select(a); e.select(partner(e, a)); e.resolve(); e.tick(1000); }
    expect(e.outcome()).toMatchObject({ completed: true });
  });
});

describe('Preview', () => {
  it('shows every card, blocks selection until the countdown ends, then turns them face down', () => {
    const e = new MemoryEngine(cfg({ previewMs: 3000, players: 1 }));
    expect(e.phase).toBe('preview');
    expect(e.cards.every(c => c.state === 'up')).toBe(true);
    expect(e.select(0)).toEqual({ ok: false, reason: 'notPlaying' });
    expect(e.tick(1000).previewEnded).toBe(false);
    expect(e.clockMs).toBe(0); // the game clock does not run during the preview
    expect(e.previewLeftMs).toBe(2000);
    expect(e.tick(2500).previewEnded).toBe(true);
    expect(e.phase).toBe('playing');
    expect(e.cards.every(c => c.state === 'down')).toBe(true);
    expect(e.select(0).ok).toBe(true);
    const skip = new MemoryEngine(cfg({ previewMs: 3000 })); skip.endPreview(); expect(skip.phase).toBe('playing');
  });
});

describe('pause and resume', () => {
  it('the clock does not move unless the screen ticks', () => {
    const e = new MemoryEngine(cfg({ players: 1, timeLimitMs: 10000 }));
    e.tick(1000);
    // "paused": no ticks for a long time
    expect(e.clockMs).toBe(1000);
    e.tick(1000);
    expect(e.clockMs).toBe(2000);
  });
});
