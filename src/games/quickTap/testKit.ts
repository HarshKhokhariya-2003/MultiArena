import { makeLayout } from './QuickTapLayout';
import { QuickTapEngine, type StageSetup } from './QuickTapEngine';
import type { ModeCore } from './QuickTapTypes';
import { SeededRandom } from '../shared/ai/SeededRandom';
import type { StageMetrics, StageSpec } from './QuickTapChallenges';
import { stageMetrics, buildMode } from './QuickTapEngine';
import { ColorReflex } from './modes/ColorReflex';
import { PrecisionTap, nextCrossing } from './modes/PrecisionTap';
import { ReactionDuel } from './modes/ReactionDuel';
import { SpeedTap } from './modes/SpeedTap';
import { TargetRush } from './modes/TargetRush';
import { targetPos } from './modes/TargetRush';

/** Test-only helpers: a fake clock and stepping utilities. Not imported by the app. */
export class FakeClock {
  t = 10_000;
  now = (): number => this.t;
  advance(ms: number): number { this.t += ms; return this.t; }
}

export const setup = (over: Partial<StageSetup> = {}): StageSetup => ({ mode: 'duel', opponent: 'human', level: 'medium', rounds: 5, durationSec: 10, falseStart: 'lose', seed: 42, ...over });

export function makeEngine(over: Partial<StageSetup> = {}, w = 360, h = 640): { eng: QuickTapEngine; clock: FakeClock } {
  const clock = new FakeClock();
  const eng = new QuickTapEngine(setup(over), w, h, clock.now);
  return { eng, clock };
}

/** Steps the engine in `stepMs` increments until `pred` is true (or `maxMs` passes). Returns the elapsed ms. */
export function stepUntil(eng: QuickTapEngine, clock: FakeClock, pred: () => boolean, stepMs = 4, maxMs = 60_000): number {
  let el = 0;
  while (!pred() && el < maxMs) { clock.advance(stepMs); el += stepMs; eng.tick(clock.t); }
  return el;
}

export const startAndSkipCountdown = (eng: QuickTapEngine, clock: FakeClock): void => {
  eng.start(clock.t);
  stepUntil(eng, clock, () => eng.mode.phase !== 'countdown');
};

/** Field points: bottom half belongs to P1, top half to P2 in a two-player layout. */
export const P1_POINT = (layoutH = 640): [number, number] => [180, layoutH * 0.75];
export const P2_POINT = (layoutH = 640): [number, number] => [180, layoutH * 0.25];

export const layoutOf = (w = 360, h = 640, solo = false) => makeLayout(w, h, solo);
export type { ModeCore };

// ---- challenge simulation bots ----

export type Bot = { reaction: number; tapsPerSec: number; targetDelay: number; targetMiss: number; sloppy: number; precisionSd: number };
export const EXCELLENT: Bot = { reaction: 235, tapsPerSec: 8.2, targetDelay: 230, targetMiss: 0.02, sloppy: 0.01, precisionSd: 10 };
export const GOOD: Bot = { reaction: 300, tapsPerSec: 6.4, targetDelay: 420, targetMiss: 0.12, sloppy: 0.07, precisionSd: 34 };
export const WEAK: Bot = { reaction: 480, tapsPerSec: 3.4, targetDelay: 700, targetMiss: 0.3, sloppy: 0.15, precisionSd: 70 };

/** Plays one challenge stage with a scripted human and returns the metrics the pass check sees. */
export function simulateStage(stage: StageSpec, bot: Bot, seed = 5): StageMetrics {
  const layout = makeLayout(360, 640, true);
  const mode = buildMode({ mode: stage.mode, opponent: 'ghost', level: 'medium', rounds: stage.rounds ?? 5, durationSec: stage.durationSec ?? 10, falseStart: 'lose', seed, stage }, layout);
  const rng = new SeededRandom(seed + 1);
  let t = 1000;
  mode.start(t);
  const done = new Set<string>();
  let guard = 0;
  while (!mode.isOver() && guard++ < 400000) {
    t += 8;
    mode.tick(t);
    if (mode instanceof ColorReflex || mode instanceof ReactionDuel) {
      if (mode.phase === 'go' && !mode.taps[0] && t >= mode.signalAt + bot.reaction + (mode instanceof ColorReflex && mode.board ? mode.board.items.length * 40 : 0) + rng.noise(25) && !done.has(`d${mode.signalAt}`)) {
        done.add(`d${mode.signalAt}`);
        const b = mode instanceof ColorReflex ? mode.board : null;
        const it = b ? b.items[b.targetIndex] : null;
        mode.tap(0, it ? it.x : 0, it ? it.y : 0, t, t);
      }
    } else if (mode instanceof SpeedTap) {
      if (mode.phase === 'playing') {
        const want = Math.floor((t - mode.startAt) / 1000 * bot.tapsPerSec);
        while (mode.counts[0] < want) mode.tap(0, 0, 0, t, t);
      }
    } else if (mode instanceof TargetRush) {
      if (mode.phase === 'playing') {
        const f = mode.fields[0];
        for (const sp of f.live) {
          const key = `t${sp.id}`;
          if (done.has(key) || t - mode.startAt < sp.at + bot.targetDelay + rng.noise(60)) continue;
          done.add(key);
          if (sp.kind === 'distractor' || rng.chance(bot.targetMiss)) continue;
          const since = t - mode.startAt - sp.at;
          if (since > sp.life * 0.9) continue;
          const p = targetPosAt(mode, sp, since);
          const off = rng.chance(bot.sloppy) ? 90 : 0;
          mode.tap(0, p.x + off, p.y, t, t);
        }
      }
    } else if (mode instanceof PrecisionTap) {
      if (mode.phase === 'playing' && mode.config && !mode.tapped[0] && !done.has(`p${mode.round}`)) {
        const cross = nextCrossing(mode.config, 250);
        const target = mode.sweepAt + cross + rng.noise(bot.precisionSd * 1.7);
        if (t >= target) { done.add(`p${mode.round}`); mode.tap(0, 0, 0, target, t); }
      }
    }
  }
  return stageMetrics(mode);
}

function targetPosAt(mode: TargetRush, sp: Parameters<typeof targetPos>[0], since: number) { return targetPos(sp, since, mode.playRect); }
