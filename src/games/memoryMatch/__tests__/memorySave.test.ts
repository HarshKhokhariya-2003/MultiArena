import { MemoryEngine, parseSave } from '../MemoryEngine';
import type { EngineConfig, MemorySaveData } from '../MemoryTypes';

const cfg: EngineConfig = { rows: 4, cols: 4, players: 2, turnRule: 'again', previewMs: 0, timeLimitMs: null, moveLimit: null, seed: 11 };
const partner = (e: MemoryEngine, i: number) => e.cards.findIndex((c, j) => j !== i && c.identity === e.cards[i].identity);
const other = (e: MemoryEngine, i: number) => e.cards.findIndex((c, j) => j !== i && c.identity !== e.cards[i].identity && c.state === 'down');

function midGame(): { e: MemoryEngine; save: MemorySaveData } {
  const e = new MemoryEngine(cfg);
  e.select(0); e.select(partner(e, 0)); e.resolve();
  const a = e.cards.findIndex(c => c.state === 'down'); e.select(a); e.select(other(e, a)); e.resolve();
  const save = e.save('sig', { ai: { turn: 2, entries: [{ index: a, identity: e.cards[a].identity, seen: 1 }] }, challenge: 0, now: 5 })!;
  return { e, save };
}

describe('save and restore', () => {
  it('round-trips through JSON and keeps playing identically', () => {
    const { e, save } = midGame();
    const back = MemoryEngine.restore(JSON.parse(JSON.stringify(save)))!;
    expect(back).not.toBeNull();
    expect(back.cards.map(c => [c.identity, c.state, c.owner])).toEqual(e.cards.map(c => [c.identity, c.state, c.owner]));
    expect(back.scores).toEqual(e.scores); expect(back.current).toBe(e.current); expect(back.attempts).toBe(e.attempts);
    expect(back.longest).toEqual(e.longest); expect(back.phase).toBe('playing');
    const a = back.cards.findIndex(c => c.state === 'down');
    back.select(a); back.select(partner(back, a)); expect(back.resolve()?.match).toBe(true);
  });
  it('is only produced at stable boundaries', () => {
    const e = new MemoryEngine(cfg);
    e.select(0);
    expect(e.save('s', { ai: null, challenge: 0, now: 1 })).toBeNull();
    e.select(other(e, 0));
    expect(e.save('s', { ai: null, challenge: 0, now: 1 })).toBeNull();
    e.resolve();
    expect(e.save('s', { ai: null, challenge: 0, now: 1 })).not.toBeNull();
    expect(new MemoryEngine({ ...cfg, previewMs: 2000 }).save('s', { ai: null, challenge: 0, now: 1 })).toBeNull();
  });
  const mutate = (fn: (d: any) => void): unknown => { const { save } = midGame(); const d = JSON.parse(JSON.stringify(save)); fn(d); return d; };
  it('rejects malformed and inconsistent saves', () => {
    expect(MemoryEngine.restore(null)).toBeNull();
    expect(MemoryEngine.restore('x')).toBeNull();
    expect(MemoryEngine.restore({})).toBeNull();
    const bad: Array<[string, (d: any) => void]> = [
      ['version', d => { d.v = 2; }],
      ['odd card count', d => { d.cards.pop(); }],
      ['odd grid', d => { d.config.rows = 3; d.config.cols = 3; }],
      ['identity out of range', d => { d.cards[0].identity = 99; }],
      ['identity count', d => { d.cards[0].identity = d.cards[1].identity === d.cards[0].identity ? 3 : d.cards[1].identity; }],
      ['bad state', d => { d.cards[2].state = 'up'; }],
      ['face down with owner', d => { const c = d.cards.find((x: any) => x.state === 'down'); c.owner = 0; }],
      ['half-matched pair', d => { const c = d.cards.find((x: any) => x.state === 'matched'); c.state = 'down'; c.owner = -1; }],
      ['score mismatch', d => { d.scores = [5, 0]; }],
      ['attempts mismatch', d => { d.attempts = 9; }],
      ['negative clock', d => { d.clockMs = -1; }],
      ['bad current', d => { d.current = 2; }],
      ['bad streak', d => { d.streak = [9, 0]; }],
      ['ai entry bad index', d => { d.ai.entries[0].index = 99; }],
      ['ai entry wrong identity', d => { d.ai.entries[0].identity = (d.ai.entries[0].identity + 1) % 8; }],
      ['move limit below pairs', d => { d.config.moveLimit = 3; }],
      ['non-finite', d => { d.scores = [NaN, 0]; }],
    ];
    for (const [name, fn] of bad) { expect({ name, ok: MemoryEngine.restore(mutate(fn)) === null }).toEqual({ name, ok: true }); }
  });
  it('rejects a finished game and solo saves that name a second seat', () => {
    const { save } = midGame();
    const done = JSON.parse(JSON.stringify(save));
    done.cards.forEach((c: any) => { c.state = 'matched'; c.owner = 0; });
    done.scores = [8, 0]; done.attempts = 20; done.attemptsBy = [20, 0]; done.streak = [0, 0]; done.longest = [8, 0];
    expect(parseSave(done)).toBeNull();
    const solo = new MemoryEngine({ ...cfg, players: 1 });
    solo.select(0); solo.select(partner(solo, 0)); solo.resolve();
    const s = JSON.parse(JSON.stringify(solo.save('s', { ai: null, challenge: 0, now: 1 })));
    expect(parseSave(s)).not.toBeNull();
    s.cards.find((c: any) => c.state === 'matched').owner = 1;
    expect(parseSave(s)).toBeNull();
  });
  it('rejects a save whose time limit has already passed', () => {
    const e = new MemoryEngine({ ...cfg, timeLimitMs: 1000 });
    e.tick(500);
    const s = e.save('s', { ai: null, challenge: 0, now: 1 })!;
    expect(MemoryEngine.restore(s)).not.toBeNull();
    expect(MemoryEngine.restore({ ...s, clockMs: 1000 })).toBeNull();
  });
});

