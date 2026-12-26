jest.mock('@shopify/react-native-skia', () => require('../testing/skiaMock').skiaModule);
import { Painter } from '../../shared/rendering/Painter';
import { Gfx } from '../../shared/rendering/premium/Gfx';
import { ADVANCED_CHOICES } from '../RPSRules';
import { ENVIRONMENTS, HAND_SETS } from '../RPSSupport';
import { BattleAnimator, confettiAt, type AnimEvent } from '../components/BattleAnimator';
import { battleLayout, drawBattle } from '../components/BattleRender';
import { drawEnvironment } from '../components/EnvArt';
import { HAND_STYLES, POSES, drawHand, lerpPose, type PoseName } from '../components/HandArt';
import { chartPairs, nodePositions } from '../components/RulesChart';
import { SvgCanvas } from '../testing/skiaMock';

const POSE_NAMES: PoseName[] = ['fist', ...ADVANCED_CHOICES];

describe('hand model', () => {
  it('draws every pose in every collection for both teams without throwing', () => {
    const p = new Painter(); const g = new Gfx();
    for (const set of HAND_SETS) for (const pose of POSE_NAMES) for (const team of [0, 1] as const) for (const low of [false, true]) {
      const c = new SvgCanvas();
      expect(() => drawHand(c, p, g, { pose: POSES[pose], set, team, x: 100, y: 100, scale: 0.8, rot: team * 180, mirror: team === 1, low })).not.toThrow();
      expect(c.stat.draws).toBeGreaterThan(20);
    }
  });
  it('has a style for every collection and distinct looks', () => {
    expect(Object.keys(HAND_STYLES).sort()).toEqual([...HAND_SETS].sort());
    const p = new Painter(); const g = new Gfx(); const svgs = new Set<string>();
    for (const set of HAND_SETS) { const c = new SvgCanvas(); drawHand(c, p, g, { pose: POSES.paper, set, team: 0, x: 0, y: 0, scale: 1, rot: 0 }); svgs.add(c.toSvg(10, 10).replace(/id="[^"]+"|url\(#[^)]+\)/g, '')); }
    expect(svgs.size).toBe(6);
  });
  it('poses differ and encode the right fingers', () => {
    expect(POSES.paper.ext).toEqual([1, 1, 1, 1]);
    expect(POSES.rock.ext).toEqual([0, 0, 0, 0]);
    expect(POSES.scissors.ext.slice(0, 2)).toEqual([1, 1]);
    expect(POSES.scissors.ext.slice(2)).toEqual([0, 0]);
    expect(POSES.scissors.ang[1] - POSES.scissors.ang[0]).toBeGreaterThan(0.3);                // index and middle split into a V
    expect(POSES.spock.ang[2] - POSES.spock.ang[1]).toBeGreaterThan(0.18);                     // gap between middle and ring
    expect(POSES.spock.ang[1] - POSES.spock.ang[0]).toBeLessThan(0.12);
    expect(POSES.lizard.ext[0]).toBeGreaterThan(0.2); expect(POSES.lizard.ext[0]).toBeLessThan(0.8);
    expect(POSES.lizard.thumb).toBeGreaterThan(0.5);
  });
  it('interpolates smoothly between poses rather than swapping', () => {
    const half = lerpPose(POSES.rock, POSES.paper, 0.5);
    expect(half.ext).toEqual([0.5, 0.5, 0.5, 0.5]);
    expect(half.thumb).toBeCloseTo(0.45);
    let prev = lerpPose(POSES.rock, POSES.scissors, 0).ext[0];
    for (let t = 0.1; t <= 1.0001; t += 0.1) { const e = lerpPose(POSES.rock, POSES.scissors, t).ext[0]; expect(e).toBeGreaterThanOrEqual(prev); expect(e - prev).toBeLessThan(0.15); prev = e; }
    expect(lerpPose(POSES.rock, POSES.paper, -3)).toEqual(POSES.rock);
    expect(lerpPose(POSES.rock, POSES.paper, 4).ext).toEqual(POSES.paper.ext);
  });
  it('different poses render different geometry', () => {
    const p = new Painter(); const g = new Gfx();
    const svg = (pose: PoseName) => { const c = new SvgCanvas(); drawHand(c, p, g, { pose: POSES[pose], set: 'classic', team: 0, x: 0, y: 0, scale: 1, rot: 0 }); return c.toSvg(1, 1).replace(/id="[^"]+"|url\(#[^)]+\)/g, ''); };
    const all = new Set(['fist', 'paper', 'scissors', 'lizard', 'spock'].map(n => svg(n as PoseName)));
    expect(all.size).toBe(5);
  });
});

describe('environments', () => {
  it('draws all six arenas in both quality tiers', () => {
    expect(ENVIRONMENTS).toHaveLength(6);
    for (const env of ENVIRONMENTS) for (const low of [false, true]) {
      const c = new SvgCanvas(); const p = new Painter(); const g = new Gfx();
      expect(() => drawEnvironment(c, p, g, env, 320, 480, low)).not.toThrow();
      expect(c.stat.draws).toBeGreaterThan(5);
    }
  });
  it('arenas look different and low quality is simpler', () => {
    const out = new Set<string>(); const p = new Painter();
    for (const env of ENVIRONMENTS) { const g = new Gfx(); const c = new SvgCanvas(); drawEnvironment(c, p, g, env, 320, 480, false); out.add(c.toSvg(1, 1)); }
    expect(out.size).toBe(6);
    const hi = new SvgCanvas(); const lo = new SvgCanvas();
    drawEnvironment(hi, p, new Gfx(), 'space', 320, 480, false); drawEnvironment(lo, p, new Gfx(), 'space', 320, 480, true);
    expect(lo.stat.draws).toBeLessThan(hi.stat.draws);
  });
  it('caches the arena picture per size and quality', () => {
    const g = new Gfx(); const p = new Painter(); const c = new SvgCanvas();
    drawEnvironment(c, p, g, 'neon', 300, 400, false);
    const before = c.out.length;
    drawEnvironment(c, p, g, 'neon', 300, 400, false);
    expect(c.out.length).toBe(before * 2);
  });
});

describe('battle animator', () => {
  const run = (a: BattleAnimator, ms: number, onEvent?: (e: AnimEvent) => void, dt = 16) => { const out: AnimEvent[] = []; for (let t = 0; t < ms; t += dt) { const r = a.step(dt); out.push(...r.events); r.events.forEach(e => onEvent?.(e)); } return out; };

  it('counts down with three beats, waits at shoot, then reveals, impacts and finishes', () => {
    const a = new BattleAnimator('full'); a.startCountdown();
    const seen: AnimEvent[] = [];
    run(a, 4000, e => { seen.push(e); if (e === 'shoot') a.reveal({ p1: 'rock', p2: 'scissors', outcome: 'win' }); });
    expect(seen).toEqual(['beat1', 'beat2', 'beat3', 'shoot', 'reveal', 'outcome', 'impact', 'done']);
  });
  it('does not reveal before shoot and holds at the shoot beat until told', () => {
    const a = new BattleAnimator('full'); a.startCountdown();
    expect(a.reveal({ p1: 'rock', p2: 'rock', outcome: 'draw' })).toBe(false);
    const ev = run(a, 6000);
    expect(ev).toEqual(['beat1', 'beat2', 'beat3', 'shoot']);
    expect(a.state).toBe('shoot');
    expect(a.reveal({ p1: 'rock', p2: 'rock', outcome: 'draw' })).toBe(true);
    expect(a.reveal({ p1: 'rock', p2: 'rock', outcome: 'draw' })).toBe(false);
  });
  it('shows fists until the reveal and never a chosen pose before it', () => {
    const a = new BattleAnimator('full'); a.startCountdown();
    for (let t = 0; t < 2300; t += 16) { const f = a.step(16).frame; expect(f.p1.pose).toEqual(POSES.fist); expect(f.p2.pose).toEqual(POSES.fist); }
  });
  it('snaps into the revealed poses', () => {
    const a = new BattleAnimator('full'); a.startCountdown();
    run(a, 2200, e => { if (e === 'shoot') a.reveal({ p1: 'paper', p2: 'scissors', outcome: 'lose' }); });
    run(a, 600);
    const f = a.step(16).frame;
    expect(f.p1.pose.ext).toEqual(POSES.paper.ext);
    expect(f.p2.pose.ext.slice(0, 2)).toEqual([1, 1]);
  });
  it('quick motion is much shorter and uses a single beat, with identical results', () => {
    const quick = new BattleAnimator('quick'); quick.startCountdown();
    let t = 0; const seen: AnimEvent[] = [];
    while (t < 3000 && !seen.includes('done')) { const r = quick.step(16); t += 16; for (const e of r.events) { seen.push(e); if (e === 'shoot') quick.reveal({ p1: 'rock', p2: 'scissors', outcome: 'win' }); } }
    expect(seen).toEqual(['beat1', 'shoot', 'reveal', 'outcome', 'impact', 'done']);
    expect(t).toBeLessThan(1500);
    const full = new BattleAnimator('full'); full.startCountdown(); let tf = 0; let doneF = false;
    while (tf < 6000 && !doneF) { const r = full.step(16); tf += 16; for (const e of r.events) { if (e === 'shoot') full.reveal({ p1: 'rock', p2: 'scissors', outcome: 'win' }); if (e === 'done') doneF = true; } }
    expect(tf).toBeGreaterThan(t * 2);
  });
  it.each(['rock', 'paper', 'scissors', 'lizard', 'spock'] as const)('plays a %s win with an impact and a moving winner', winner => {
    const loser = { rock: 'scissors', paper: 'rock', scissors: 'paper', lizard: 'spock', spock: 'scissors' }[winner] as 'rock';
    const a = new BattleAnimator('full'); a.startCountdown();
    let maxDy = 0; let impact = false;
    for (let t = 0; t < 5000; t += 16) {
      const r = a.step(16);
      if (r.events.includes('shoot')) a.reveal({ p1: winner, p2: loser, outcome: 'win' });
      maxDy = Math.max(maxDy, r.frame.p1.dy); if (r.frame.impact) { impact = true; expect(r.frame.impact.kind).toBe(winner); }
    }
    expect(impact).toBe(true); expect(maxDy).toBeGreaterThan(45);
  });
  it('plays a draw as a bump', () => {
    const a = new BattleAnimator('full'); a.startCountdown(); let kind: string | null = null;
    for (let t = 0; t < 5000; t += 16) { const r = a.step(16); if (r.events.includes('shoot')) a.reveal({ p1: 'rock', p2: 'rock', outcome: 'draw' }); if (r.frame.impact) kind = r.frame.impact.kind; }
    expect(kind).toBe('draw');
  });
  it('victory shows confetti for a winner and none for a draw', () => {
    const a = new BattleAnimator('full'); a.victory(1); expect(a.step(500).frame.confetti).toBeGreaterThan(0);
    const b = new BattleAnimator('full'); b.victory(0); expect(b.step(500).frame.confetti).toBeNull();
  });
  it('confetti is bounded and deterministic', () => {
    const a = confettiAt(40, 1.2, 300, 400); const b = confettiAt(40, 1.2, 300, 400);
    expect(a).toEqual(b); expect(a.length).toBeLessThanOrEqual(40);
    expect(confettiAt(40, 0, 300, 400)).toHaveLength(0);
  });
  it('draws a battle frame through the renderer', () => {
    const a = new BattleAnimator('full'); a.startCountdown(); let frame = a.step(0).frame;
    for (let t = 0; t < 3300; t += 16) { const r = a.step(16); frame = r.frame; if (r.events.includes('shoot')) a.reveal({ p1: 'spock', p2: 'lizard', outcome: 'lose' }); if (r.frame.impact) break; }
    const c = new SvgCanvas();
    expect(() => drawBattle(c, new Painter(), new Gfx(), { env: 'space', set: 'cyber', low: false, particles: 12 }, battleLayout(320, 480), frame)).not.toThrow();
    expect(c.stat.draws).toBeGreaterThan(50);
  });
});

describe('rules chart', () => {
  it('draws exactly the real winning pairs: 3 for standard, 10 for advanced', () => {
    expect(chartPairs('standard')).toHaveLength(3);
    expect(chartPairs('advanced')).toHaveLength(10);
    expect(Object.keys(nodePositions('standard', 300))).toHaveLength(3);
    expect(Object.keys(nodePositions('advanced', 300))).toHaveLength(5);
  });
});
