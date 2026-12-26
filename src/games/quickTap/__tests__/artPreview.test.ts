/**
 * Renders the Quick Tap scenes to SVG so the art can be checked without a device. Writes files only when
 * QT_PREVIEW_DIR is set (QT_PREVIEW_DIR=/some/dir npx jest quickTap/__tests__/artPreview); otherwise it only
 * verifies that every scene draws without throwing.
 */
jest.mock('@shopify/react-native-skia', () => require('../svgSkiaMock').skiaModule);
import { Painter } from '../../shared/rendering/Painter';
import { Gfx } from '../../shared/rendering/premium/Gfx';
import { QT_ENVS } from '../QuickTapConfig';
import { SvgCanvas } from '../svgSkiaMock';
import { drawScene } from '../components/QuickTapScene';
import { QuickTapFx } from '../components/QuickTapFx';
import { PrecisionTap, nextCrossing } from '../modes/PrecisionTap';
import { ReactionDuel } from '../modes/ReactionDuel';
import { TargetRush } from '../modes/TargetRush';
import { makeEngine, startAndSkipCountdown, stepUntil } from '../testKit';
import type { StageSetup } from '../QuickTapEngine';
import type { QtEnv } from '../QuickTapTypes';

declare const process: { env: Record<string, string | undefined> };
type Fs = { mkdirSync(p: string, o: { recursive: boolean }): void; writeFileSync(p: string, d: string): void };
const dir = process.env.QT_PREVIEW_DIR;
const fs = dir ? (require('fs') as Fs) : null;
const W = 360; const H = 640;

function frame(setup: Partial<StageSetup>, env: QtEnv, prep: (e: ReturnType<typeof makeEngine>) => void, name: string, low = false, solo = false): void {
  const m = makeEngine({ ...setup, opponent: solo ? 'ghost' : (setup.opponent ?? 'human') }, W, H);
  prep(m);
  const fx = new QuickTapFx();
  const c = new SvgCanvas();
  const painter = new Painter(); const gfx = new Gfx();
  const colors = ['#3BA3FF', '#FF6B5E'] as const;
  drawScene(c as never, painter, gfx, { engine: m.eng, now: m.clock.t, env, low, calm: false, colors, names: ['Ana', setup.opponent === 'ai' ? 'Computer' : 'Bo'], pressAt: [-1e9, -1e9], held: [0, 0], fx, headline: 'Round 2 / 5', subline: solo ? 'Level 7: win 3 rounds' : '' });
  expect(c.draws).toBeGreaterThan(20);
  if (dir && fs) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(`${dir}/${name}.svg`, c.toSvg(W, H)); }
}

const toGo = ({ eng, clock }: ReturnType<typeof makeEngine>) => { startAndSkipCountdown(eng, clock); stepUntil(eng, clock, () => eng.mode.phase === 'go'); };
const toWait = ({ eng, clock }: ReturnType<typeof makeEngine>) => { startAndSkipCountdown(eng, clock); clock.advance(300); eng.tick(clock.t); };

describe('Quick Tap scenes draw in every environment', () => {
  it.each(QT_ENVS)('duel WAIT and GO in %s', env => {
    frame({ mode: 'duel' }, env, toWait, `duel-wait-${env}`);
    frame({ mode: 'duel' }, env, toGo, `duel-go-${env}`);
  });
  it('duel result, low quality', () => {
    frame({ mode: 'duel', opponent: 'ai' }, 'circuit', m => { toGo(m); m.clock.advance(250); m.eng.touchDown(1, 180, 500, undefined, m.clock.t); stepUntil(m.eng, m.clock, () => m.eng.mode.phase === 'between', 2, 800); }, 'duel-result', true);
  });
  it('countdown, speed, target, color, precision and solo', () => {
    frame({ mode: 'duel' }, 'sports', ({ eng, clock }) => { eng.start(clock.t); clock.advance(800); eng.tick(clock.t); }, 'countdown');
    frame({ mode: 'speed', durationSec: 10, opponent: 'ai' }, 'space', ({ eng, clock }) => { startAndSkipCountdown(eng, clock); for (let i = 0; i < 12; i++) { clock.advance(120); eng.tick(clock.t); eng.touchDown(i, 180, 520, undefined, clock.t); eng.touchUp(i); } }, 'speed');
    frame({ mode: 'target', durationSec: 30, opponent: 'human' }, 'factory', ({ eng, clock }) => { startAndSkipCountdown(eng, clock); stepUntil(eng, clock, () => (eng.mode as TargetRush).elapsed(clock.t) > 9000, 16); }, 'target');
    frame({ mode: 'color', opponent: 'human' }, 'stage', m => { toGo(m); }, 'color-go');
    frame({ mode: 'color', opponent: 'human' }, 'stage', m => { toWait(m); }, 'color-wait');
    frame({ mode: 'precision', opponent: 'human' }, 'arcade', ({ eng, clock }) => { startAndSkipCountdown(eng, clock); stepUntil(eng, clock, () => eng.mode.phase === 'playing'); clock.advance(500); eng.tick(clock.t); const p = eng.mode as PrecisionTap; eng.touchDown(1, 180, 500, undefined, p.sweepAt + nextCrossing(p.config!, 300)); }, 'precision');
    const stage = { mode: 'duel' as const, label: 'x', rounds: 3, ghostMs: 500, pass: [], stars: [[], []] as [never[], never[]] };
    frame({ mode: 'duel', stage }, 'circuit', toGo, 'solo-duel', false, true);
    frame({ mode: 'target', durationSec: 30 }, 'space', ({ eng, clock }) => { startAndSkipCountdown(eng, clock); stepUntil(eng, clock, () => (eng.mode as TargetRush).elapsed(clock.t) > 7000, 16); }, 'solo-target', false, true);
    expect(ReactionDuel).toBeDefined();
  });
});

import { drawShape, drawTarget, ITEM_COLORS } from '../components/QuickTapArt';
it('draws the target sprites and colour shapes', () => {
  const c = new SvgCanvas(); const p = new Painter(); const g = new Gfx();
  (['static', 'moving', 'shrinking', 'bonus', 'distractor'] as const).forEach((k, i) => drawTarget(c as never, p, g, k, 60 + i * 60, 60, 26, 26, 0.7, 120, 40, 1, false, 500));
  for (let sh = 0; sh < 6; sh++) drawShape(c as never, p, g, sh, 40 + sh * 55, 150, 44, ITEM_COLORS[sh]);
  expect(c.draws).toBeGreaterThan(30);
  if (dir && fs) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(`${dir}/sprites.svg`, c.toSvg(360, 640, '#1a2030')); }
});
