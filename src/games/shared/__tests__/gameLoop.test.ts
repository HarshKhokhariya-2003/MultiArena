import { FixedStepLoop } from '../core/GameLoop';
import { fakeScheduler, runFrames } from '../testUtils/fakeScheduler';

function makeLoop(extra: Partial<ConstructorParameters<typeof FixedStepLoop>[0]> = {}) {
  const fake = fakeScheduler();
  let steps = 0;
  let renders = 0;
  const alphas: number[] = [];
  const loop = new FixedStepLoop({
    step: () => { steps++; },
    render: a => { renders++; alphas.push(a); },
    scheduler: fake.scheduler,
    ...extra,
  });
  return { fake, loop, get steps() { return steps; }, get renders() { return renders; }, alphas };
}

describe('FixedStepLoop', () => {
  it('falls back to requestAnimationFrame when options are passed as undefined', () => {
    const raf = jest.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(() => 1);
    const caf = jest.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(() => undefined);
    const loop = new FixedStepLoop({ step: () => undefined, render: () => undefined, scheduler: undefined, now: undefined, fixedStep: undefined, maxFrameTime: undefined, maxStepsPerFrame: undefined });
    loop.start();
    expect(raf).toHaveBeenCalledTimes(1);
    expect(loop.fixedStep).toBeCloseTo(1 / 60);
    loop.stop();
    expect(caf).toHaveBeenCalled();
    raf.mockRestore();
    caf.mockRestore();
  });

  it('simulates the same amount of time at 30, 60, 120 and 144 Hz', () => {
    const results = [30, 60, 120, 144].map(hz => {
      const t = makeLoop();
      t.loop.start();
      runFrames(t.fake, 1000, 2, hz);
      return t.steps;
    });
    // 2 seconds at 60 steps/s, within one step of rounding.
    for (const s of results) expect(Math.abs(s - 120)).toBeLessThanOrEqual(2);
  });

  it('passes a fixed dt to every step regardless of frame time', () => {
    const dts: number[] = [];
    const fake = fakeScheduler();
    const loop = new FixedStepLoop({ step: d => dts.push(d), render: () => undefined, scheduler: fake.scheduler, fixedStep: 1 / 50 });
    loop.start();
    fake.fire(0);
    fake.fire(37);
    fake.fire(91);
    fake.fire(260);
    expect(dts.length).toBeGreaterThan(5);
    expect(new Set(dts)).toEqual(new Set([1 / 50]));
  });

  it('gives render an interpolation factor in [0, 1)', () => {
    const t = makeLoop();
    t.loop.start();
    runFrames(t.fake, 0, 1, 144);
    expect(t.alphas.every(a => a >= 0 && a < 1)).toBe(true);
    expect(new Set(t.alphas.map(a => a.toFixed(3))).size).toBeGreaterThan(5);
  });

  it('clamps a huge frame gap (backgrounding, breakpoint) instead of simulating it', () => {
    const t = makeLoop({ maxFrameTime: 0.25, maxStepsPerFrame: 100 });
    t.loop.start();
    t.fake.fire(0);
    t.fake.fire(60_000); // one minute later
    expect(t.steps).toBeLessThanOrEqual(Math.ceil(0.25 * 60) + 1);
  });

  it('caps steps per frame and drops the backlog rather than spiralling', () => {
    const infos: { steps: number; dropped: boolean }[] = [];
    const t = makeLoop({ maxStepsPerFrame: 3, maxFrameTime: 1, onFrame: i => infos.push({ steps: i.steps, dropped: i.dropped }) });
    t.loop.start();
    t.fake.fire(0);
    t.fake.fire(500); // 0.5s = 30 steps wanted, 3 allowed
    expect(infos[infos.length - 1]).toEqual({ steps: 3, dropped: true });
    t.fake.fire(517); // next normal frame: no leftover debt
    expect(infos[infos.length - 1].steps).toBeLessThanOrEqual(1);
  });

  it('never starts a second loop', () => {
    const t = makeLoop();
    t.loop.start();
    t.loop.start();
    t.loop.start();
    expect(t.fake.requests).toBe(1);
    t.fake.fire(0);
    t.fake.fire(16.7);
    expect(t.fake.requests).toBe(3); // exactly one new request per frame
  });

  it('pauses without simulating and resumes without a time jump', () => {
    const t = makeLoop();
    t.loop.start();
    runFrames(t.fake, 0, 0.5);
    const before = t.steps;
    t.loop.pause();
    expect(t.fake.pending).toBe(false);
    t.fake.fire(999999); // a stray late callback must be ignored
    expect(t.steps).toBe(before);
    t.loop.resume();
    t.fake.fire(10_000_000); // first frame after resume only establishes the timebase
    expect(t.steps).toBe(before);
    t.fake.fire(10_000_016.7);
    expect(t.steps - before).toBeLessThanOrEqual(1);
  });

  it('stop cancels the pending frame and ignores late callbacks', () => {
    const t = makeLoop();
    t.loop.start();
    t.fake.fire(0);
    t.loop.stop();
    expect(t.fake.pending).toBe(false);
    expect(t.loop.isRunning).toBe(false);
    const n = t.steps;
    t.fake.fire(100);
    expect(t.steps).toBe(n);
  });

  it('can restart after stop with clean timing', () => {
    const t = makeLoop();
    t.loop.start();
    runFrames(t.fake, 0, 0.2);
    t.loop.stop();
    const n = t.steps;
    t.loop.start();
    t.fake.fire(5_000_000);
    expect(t.steps).toBe(n); // no catch-up for the time spent stopped
    expect(t.loop.isRunning).toBe(true);
  });

  it('stops immediately when a step stops the loop', () => {
    const fake = fakeScheduler();
    let n = 0;
    const loop: FixedStepLoop = new FixedStepLoop({ step: () => { n++; if (n === 2) loop.stop(); }, render: () => undefined, scheduler: fake.scheduler });
    loop.start();
    fake.fire(0);
    fake.fire(200);
    expect(n).toBe(2);
    expect(fake.pending).toBe(false);
  });

  it('survives a non-monotonic timestamp', () => {
    const t = makeLoop();
    t.loop.start();
    t.fake.fire(1000);
    t.fake.fire(900);
    expect(t.steps).toBe(0);
    t.fake.fire(1100);
    expect(t.steps).toBeGreaterThan(0);
  });
});
