import { GameSession } from '../core/GameSession';
import { canTransition, InvalidTransitionError, assertTransition, type GameStatus } from '../core/GameLifecycle';
import type { AIController } from '../ai/AIController';
import type { GameConfiguration, GameInput, GameModule } from '../core/GameTypes';
import { GameFeedback } from '../audio/GameAudioEvents';
import { fakeScheduler, runFrames } from '../testUtils/fakeScheduler';

type S = { x: number; inputs: GameInput[]; updates: number; resets: number; disposed: boolean };

const config = (over: Partial<GameConfiguration> = {}): GameConfiguration => ({
  gameId: 'enginePlayground', mode: 'local', difficulty: 'medium', options: {}, seed: 7,
  players: [
    { id: 'p1', name: 'A', avatar: 'fox', colorId: 'coral', color: '#f00', isAI: false },
    { id: 'p2', name: 'B', avatar: 'owl', colorId: 'blue', color: '#00f', isAI: false },
  ],
  format: { bestOf: 1, suddenDeath: false }, countdownSec: 1, roundOverSec: 0.5,
  ...over,
});

type Ctrl = { endOn?: { score: number } };
function testModule(ctrl: Ctrl = {}, ai?: AIController<S>): GameModule<S> {
  return {
    id: 'enginePlayground', timing: 'real-time', logicalSize: { width: 100, height: 100 },
    validateConfig: c => (c.options.bad ? 'bad options' : null),
    createInitialState: () => ({ x: 0, inputs: [], updates: 0, resets: 0, disposed: false }),
    handleInput: (s, i) => { s.inputs.push(i); },
    update: s => { s.updates++; },
    resetRound: s => { s.resets++; },
    dispose: s => { s.disposed = true; },
    rules: { evaluate: (_s, c) => (ctrl.endOn && c.scores[0] >= ctrl.endOn.score ? { winner: 'p1' } : null) },
    renderer: { draw: () => undefined },
    createAI: () => ai ?? null,
  };
}

function setup(cfg = config(), ctrl: Ctrl = {}, ai?: AIController<S>) {
  const fake = fakeScheduler();
  let clock = 0;
  const session = new GameSession<S>({ module: testModule(ctrl, ai), config: cfg, scheduler: fake.scheduler, now: () => clock });
  const statuses: GameStatus[] = [];
  session.events.on('status', e => statuses.push(e.status));
  let t = 0;
  const advance = (sec: number) => { t = runFrames(fake, t, sec); clock = t; };
  fake.fire(0);
  return { session, fake, statuses, advance, finished: jest.fn(), tick: () => t };
}

function ready(cfg?: GameConfiguration, ctrl?: Ctrl, ai?: AIController<S>) {
  const h = setup(cfg, ctrl, ai);
  expect(h.session.load()).toBe(true);
  return h;
}

function playing(cfg?: GameConfiguration, ctrl?: Ctrl, ai?: AIController<S>) {
  const h = ready(cfg, ctrl, ai);
  h.session.start();
  h.advance(1.2);
  expect(h.session.status).toBe('playing');
  return h;
}

describe('lifecycle table', () => {
  it('allows the documented transitions', () => {
    const ok: [GameStatus, GameStatus][] = [
      ['idle', 'loading'], ['loading', 'ready'], ['ready', 'countdown'], ['countdown', 'playing'], ['playing', 'roundOver'],
      ['roundOver', 'finished'], ['playing', 'paused'], ['paused', 'playing'], ['playing', 'countdown'], ['playing', 'disposed'],
    ];
    for (const [a, b] of ok) expect(canTransition(a, b)).toBe(true);
  });

  it('rejects invalid transitions', () => {
    const bad: [GameStatus, GameStatus][] = [
      ['idle', 'playing'], ['ready', 'playing'], ['finished', 'playing'], ['disposed', 'playing'], ['disposed', 'loading'],
      ['countdown', 'roundOver'], ['paused', 'finished'], ['finished', 'paused'], ['roundOver', 'playing'],
    ];
    for (const [a, b] of bad) expect(canTransition(a, b)).toBe(false);
    expect(() => assertTransition('disposed', 'ready')).toThrow(InvalidTransitionError);
  });
});

describe('GameSession lifecycle', () => {
  it('walks idle -> loading -> ready -> countdown -> playing', () => {
    const h = ready();
    h.session.start();
    h.advance(1.2);
    expect(h.statuses).toEqual(['loading', 'ready', 'countdown', 'playing']);
  });

  it('gives every session a unique id', () => {
    const ids = new Set(Array.from({ length: 20 }, () => setup().session.id));
    expect(ids.size).toBe(20);
  });

  it('refuses to load twice or start before ready', () => {
    const h = setup();
    expect(h.session.start()).toBe(false);
    expect(h.session.load()).toBe(true);
    expect(h.session.load()).toBe(false);
  });

  it('goes to the error state for an invalid configuration', () => {
    const h = setup(config({ options: { bad: 1 } }));
    expect(h.session.load()).toBe(false);
    expect(h.session.status).toBe('error');
    expect(h.session.error).toBe('bad options');
    expect(h.session.start()).toBe(false);
  });

  it('counts down in simulation time and publishes the number', () => {
    const h = ready(config({ countdownSec: 3 }));
    h.session.start();
    expect(h.session.getSnapshot().countdown).toBe(3);
    h.advance(1.1);
    expect(h.session.getSnapshot().countdown).toBe(2);
    h.advance(2);
    expect(h.session.status).toBe('playing');
    expect(h.session.getSnapshot().countdown).toBeNull();
  });

  it('only runs engine updates while playing', () => {
    const h = ready();
    h.session.start();
    h.advance(0.5);
    expect(h.session.state?.updates).toBe(0); // still counting down
    h.advance(1);
    expect(h.session.state?.updates).toBeGreaterThan(0);
  });

  it('runs one loop only', () => {
    const h = playing();
    h.session.start();
    h.session.restart();
    h.session.restart();
    const before = h.fake.requests;
    h.fake.fire(h.tick() + 16);
    expect(h.fake.requests - before).toBe(1);
  });
});

describe('pause and resume', () => {
  it('stops simulating, clears input and ignores input while paused', () => {
    const h = playing();
    h.session.input.setVirtualButton('p1', 'a', true);
    expect(h.session.pause()).toBe(true);
    expect(h.session.status).toBe('paused');
    expect(h.session.input.isPressed('p1', 'a')).toBe(false);
    const u = h.session.state!.updates;
    h.advance(1);
    expect(h.session.state!.updates).toBe(u);
    const received = h.session.state!.inputs.length;
    h.session.dispatchInput({ type: 'tap', player: 'p1', x: 1, y: 1 });
    expect(h.session.state!.inputs).toHaveLength(received);
    h.session.input.setVirtualButton('p1', 'a', true);
    expect(h.session.input.isPressed('p1', 'a')).toBe(false);
  });

  it('resume goes through a short countdown, then plays without a time jump', () => {
    const h = playing();
    h.session.pause();
    h.advance(30); // a long pause
    expect(h.session.resume()).toBe(true);
    expect(h.session.status).toBe('countdown');
    const u = h.session.state!.updates;
    h.advance(0.1);
    expect(h.session.state!.updates).toBe(u);
    h.advance(2.2);
    expect(h.session.status).toBe('playing');
    expect(h.session.sim.elapsed).toBeLessThan(5); // the 30 s pause never entered match time
  });

  it('can pause during the countdown and resume it', () => {
    const h = ready(config({ countdownSec: 3 }));
    h.session.start();
    h.advance(0.5);
    expect(h.session.pause()).toBe(true);
    expect(h.session.resume()).toBe(true);
    h.advance(3.5);
    expect(h.session.status).toBe('playing');
  });

  it('rejects pause/resume in states where they make no sense', () => {
    const h = ready();
    expect(h.session.pause()).toBe(false);
    expect(h.session.resume()).toBe(false);
    h.session.start();
    h.advance(1.2);
    expect(h.session.resume()).toBe(false); // not paused
    h.session.pause();
    expect(h.session.pause()).toBe(false); // already paused
  });

  it('suspends the AI while paused and resumes it afterwards', () => {
    const ai: AIController<S> = { update: jest.fn(() => []), suspend: jest.fn(), resume: jest.fn(), dispose: jest.fn() };
    const h = playing(config({ mode: 'ai' }), undefined, ai);
    h.session.pause();
    expect(ai.suspend).toHaveBeenCalledTimes(1);
    const calls = (ai.update as jest.Mock).mock.calls.length;
    h.advance(1);
    expect((ai.update as jest.Mock).mock.calls.length).toBe(calls);
    h.session.resume();
    h.advance(2.5);
    expect(ai.resume).toHaveBeenCalled();
    expect((ai.update as jest.Mock).mock.calls.length).toBeGreaterThan(calls);
  });
});

describe('scoring rules', () => {
  it('only accepts scores while playing', () => {
    const h = ready();
    expect(h.session.score('p1')).toBe(false); // ready
    h.session.start();
    expect(h.session.score('p1')).toBe(false); // countdown
    h.advance(1.2);
    expect(h.session.score('p1')).toBe(true);
    h.session.pause();
    expect(h.session.score('p1')).toBe(false);
    expect(h.session.getSnapshot().scores).toEqual([1, 0]);
  });

  it('processes a repeated event id exactly once', () => {
    const h = playing();
    expect(h.session.score('p2', 1, 'goal-1')).toBe(true);
    expect(h.session.score('p2', 1, 'goal-1')).toBe(false);
    expect(h.session.score('p2', 1, 'goal-2')).toBe(true);
    expect(h.session.getSnapshot().scores).toEqual([0, 2]);
  });

  it('rejects zero and non-finite points', () => {
    const h = playing();
    expect(h.session.score('p1', 0)).toBe(false);
    expect(h.session.score('p1', NaN)).toBe(false);
    expect(h.session.getSnapshot().scores).toEqual([0, 0]);
  });

  it('does not score after the round ended', () => {
    const h = playing();
    h.session.endRound({ winner: 'p1' });
    expect(h.session.score('p1')).toBe(false);
  });

  it('notifies subscribers only when the snapshot actually changes', () => {
    const h = playing();
    const listener = jest.fn();
    h.session.subscribe(listener);
    h.advance(0.5);
    const idle = listener.mock.calls.length;
    h.session.score('p1');
    expect(listener.mock.calls.length).toBe(idle + 1);
    const snap = h.session.getSnapshot();
    expect(h.session.getSnapshot()).toBe(snap); // referentially stable between changes
  });
});

describe('rounds and results', () => {
  it('a rules outcome ends the round, then the match, and emits the result exactly once', () => {
    const h = playing(config(), { endOn: { score: 2 } });
    const results: unknown[] = [];
    h.session.events.on('finished', r => results.push(r));
    h.session.score('p1');
    h.session.score('p1');
    h.advance(0.1);
    expect(h.session.status).toBe('roundOver');
    expect(h.session.endRound({ winner: 'p2' })).toBe(false); // a second end for the same round is ignored
    h.advance(1);
    h.advance(3);
    expect(h.session.status).toBe('finished');
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ winner: 'p1', totalScores: [2, 0] });
    expect(h.session.isRunning).toBe(false);
  });

  it('best of three: plays a new round after a non-deciding win', () => {
    const h = playing(config({ format: { bestOf: 3, suddenDeath: false } }));
    h.session.score('p1');
    h.session.endRound({ winner: 'p1' });
    h.advance(1);
    expect(h.session.status).toBe('countdown');
    expect(h.session.getSnapshot().round).toBe(2);
    expect(h.session.getSnapshot().roundsWon).toEqual([1, 0]);
    expect(h.session.state?.resets).toBe(1);
    h.advance(1.5);
    expect(h.session.status).toBe('playing');
    h.session.endRound({ winner: 'p1' });
    h.advance(1);
    expect(h.session.status).toBe('finished');
  });

  it('ends a round on the time limit using the current leader', () => {
    const h = playing(config({ timeLimitSec: 2 }));
    h.session.score('p2');
    h.advance(2.2);
    expect(h.session.status).toBe('roundOver');
    h.advance(1);
    expect(h.session.status).toBe('finished');
  });

  it('declares a draw when time runs out level', () => {
    const h = playing(config({ timeLimitSec: 1 }));
    const results: { winner: string }[] = [];
    h.session.events.on('finished', r => results.push(r));
    h.advance(3);
    expect(results[0].winner).toBe('draw');
  });

  it('has a countdown value and time left in the snapshot', () => {
    const h = playing(config({ timeLimitSec: 30 }));
    expect(h.session.getSnapshot().timeLeft).toBeLessThanOrEqual(30);
    expect(h.session.getSnapshot().timeLeft).toBeGreaterThan(27);
  });
});

describe('restart', () => {
  it('resets scores, rebuilds state, and counts down again', () => {
    const h = playing();
    h.session.score('p1');
    h.session.score('p2');
    const oldState = h.session.state;
    expect(h.session.restart()).toBe(true);
    expect(h.session.status).toBe('countdown');
    expect(h.session.getSnapshot().scores).toEqual([0, 0]);
    expect(h.session.state).not.toBe(oldState);
    expect(oldState?.disposed).toBe(true);
    h.advance(1.5);
    expect(h.session.status).toBe('playing');
  });

  it('can restart a finished match', () => {
    const h = playing(config(), { endOn: { score: 1 } });
    h.session.score('p1');
    h.advance(4);
    expect(h.session.status).toBe('finished');
    expect(h.session.restart()).toBe(true);
    h.advance(1.5);
    expect(h.session.status).toBe('playing');
    expect(h.session.getSnapshot().scores).toEqual([0, 0]);
  });

  it('can restart from the pause menu', () => {
    const h = playing();
    h.session.pause();
    expect(h.session.restart()).toBe(true);
    expect(h.session.status).toBe('countdown');
    h.advance(1.5);
    expect(h.session.status).toBe('playing');
  });

  it('cannot restart before the first start', () => {
    const h = ready();
    expect(h.session.restart()).toBe(false);
  });
});

describe('dispose', () => {
  it('stops the loop, releases the state and ignores everything afterwards', () => {
    const h = playing();
    const state = h.session.state;
    h.session.input.setVirtualButton('p1', 'a', true);
    h.session.exit();
    expect(h.session.status).toBe('disposed');
    expect(state?.disposed).toBe(true);
    expect(h.session.state).toBeNull();
    expect(h.session.isRunning).toBe(false);
    expect(h.fake.pending).toBe(false);
    expect(h.session.input.activePointerCount).toBe(0);
    expect(h.session.resume()).toBe(false);
    expect(h.session.pause()).toBe(false);
    expect(h.session.restart()).toBe(false);
    expect(h.session.start()).toBe(false);
    expect(h.session.score('p1')).toBe(false);
    expect(h.session.endRound({ winner: 'p1' })).toBe(false);
  });

  it('is idempotent and notifies once', () => {
    const h = playing();
    const onStatus = jest.fn();
    h.session.events.on('status', onStatus);
    h.session.dispose();
    h.session.dispose();
    h.session.dispose();
    expect(onStatus).toHaveBeenCalledTimes(1);
  });

  it('disposes the AI and does not call the render target afterwards', () => {
    const ai: AIController<S> = { update: () => [], suspend: jest.fn(), resume: jest.fn(), dispose: jest.fn() };
    const h = playing(config({ mode: 'ai' }), undefined, ai);
    const render = jest.fn();
    h.session.setRenderTarget(render);
    h.advance(0.2);
    expect(render).toHaveBeenCalled();
    h.session.dispose();
    const calls = render.mock.calls.length;
    h.fake.fire(h.tick() + 16);
    expect(ai.dispose).toHaveBeenCalledTimes(1);
    expect(render.mock.calls.length).toBe(calls);
  });

  it('can be created and disposed repeatedly without leaving loops running', () => {
    const fakes = Array.from({ length: 25 }, () => {
      const h = playing();
      h.session.dispose();
      return h.fake;
    });
    expect(fakes.every(f => !f.pending)).toBe(true);
  });

  it('disposes the feedback service', () => {
    const feedback = new GameFeedback(() => ({ sound: true, haptics: true }), { play: jest.fn() }, { play: jest.fn() }, () => 0);
    const spy = jest.spyOn(feedback, 'dispose');
    const fake = fakeScheduler();
    const s = new GameSession<S>({ module: testModule(), config: config(), scheduler: fake.scheduler, feedback, now: () => 0 });
    s.load();
    s.dispose();
    expect(spy).toHaveBeenCalledTimes(1);
  });
});

describe('input routing', () => {
  it('delivers input to the module and AI inputs through the same channel', () => {
    const ai: AIController<S> = { update: () => [{ type: 'axis', player: 'p2', x: 1, y: 0 }], suspend: () => undefined, resume: () => undefined, dispose: () => undefined };
    const h = playing(config({ mode: 'ai' }), undefined, ai);
    h.session.dispatchInput({ type: 'tap', player: 'p1', x: 5, y: 5 });
    h.advance(0.1);
    const kinds = h.session.state!.inputs.map(i => i.player + ':' + i.type);
    expect(kinds).toContain('p1:tap');
    expect(kinds).toContain('p2:axis');
  });

  it('only creates the AI in AI mode', () => {
    const ai: AIController<S> = { update: jest.fn(() => []), suspend: jest.fn(), resume: jest.fn(), dispose: jest.fn() };
    const h = playing(config({ mode: 'local' }), undefined, ai);
    h.advance(0.2);
    expect(ai.update).not.toHaveBeenCalled();
  });
});
