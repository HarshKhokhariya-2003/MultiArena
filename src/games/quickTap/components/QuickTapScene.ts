import { Skia, type SkCanvas } from '@shopify/react-native-skia';
import type { Painter } from '../../shared/rendering/Painter';
import { darken, lighten, type Gfx } from '../../shared/rendering/premium/Gfx';
import type { QuickTapEngine } from '../QuickTapEngine';
import { MID_BAND, CHIP_STRIP, areaFor } from '../QuickTapLayout';
import { COLOR_NAMES, SHAPE_NAMES, ColorReflex } from '../modes/ColorReflex';
import { PrecisionTap } from '../modes/PrecisionTap';
import { ReactionDuel } from '../modes/ReactionDuel';
import { SpeedTap } from '../modes/SpeedTap';
import { TargetRush, radiusAt, targetPos } from '../modes/TargetRush';
import type { LocalArea, ModeCore, Owner, QtEnv } from '../QuickTapTypes';
import { ITEM_COLORS, SIGNAL, drawPad, drawShape, drawSignal, drawTarget, label, neutralDisc, ringArc } from './QuickTapArt';
import { ENV_ACCENT, drawBackground } from './QuickTapEnvArt';
import type { QuickTapFx } from './QuickTapFx';

export type SceneCtx = {
  engine: QuickTapEngine;
  now: number;
  env: QtEnv;
  low: boolean;
  calm: boolean;
  colors: readonly [string, string];
  names: readonly [string, string];
  /** perf time of the last tap of each owner, for the pad press animation. */
  pressAt: readonly [number, number];
  held: readonly [number, number];
  fx: QuickTapFx;
  /** Text for the centre band / solo HUD (round, level). */
  headline: string;
  /** Extra line for solo challenge HUD (e.g. pass condition). */
  subline: string;
};

const PRESS_MS = 130;
/** Quantised to quarters so the cached gradients for the pad stay a small, bounded set. */
export const pressOf = (now: number, at: number, held: number): number => (held > 0 ? 1 : Math.round(Math.max(0, 1 - (now - at) / PRESS_MS) * 4) / 4);

/** Geometry of a player's main pad, shared by the renderer and the view's effect placement. */
export function padGeometry(area: LocalArea): { cx: number; cy: number; r: number } {
  const top = area.play.y + 30;
  const h = area.play.h - 30;
  return { cx: area.w / 2, cy: top + h / 2, r: Math.max(20, Math.min(area.play.w * 0.4, (h / 2) * 0.92)) };
}

function pill(c: SkCanvas, p: Painter, g: Gfx, text: string, cx: number, cy: number, color: string, size = 15, alpha = 1): void {
  const wdt = Math.max(70, text.length * size * 0.66 + 22);
  g.vGradRRect(c, cx - wdt / 2, cy - size * 0.95, wdt, size * 1.9, size * 0.95, [[0, lighten(color, 0.25)], [1, darken(color, 0.35)]], alpha);
  p.roundRectOutline(c, cx - wdt / 2, cy - size * 0.95, wdt, size * 1.9, size * 0.95, 2, '#000000', 0.5 * alpha);
  label(c, p, text, cx, cy + size * 0.35, size, '#FFFFFF', alpha);
}

function chip(c: SkCanvas, p: Painter, g: Gfx, area: LocalArea, name: string, color: string, score: string, sub: string, active: boolean): void {
  const y = area.h - CHIP_STRIP + 6;
  const w = area.w - 24;
  g.vGradRRect(c, 12, y, w, 34, 12, [[0, '#1B2030'], [1, '#0A0D16']], 0.92);
  p.roundRectOutline(c, 12, y, w, 34, 12, 2, active ? color : '#2B3246', active ? 1 : 0.9);
  p.circle(c, 30, y + 17, 8, color);
  p.circle(c, 28, y + 15, 3, '#FFFFFF', 0.5);
  p.text(c, name.length > 14 ? `${name.slice(0, 13)}.` : name, 46, y + 15, 14, '#FFFFFF');
  if (sub) p.text(c, sub, 46, y + 29, 10.5, '#9AA6C4');
  p.text(c, score, 12 + w - 14 - score.length * 7.8, y + 24, 20, '#FFFFFF');
}

const ms = (v: number | null | undefined): string => (v === null || v === undefined ? '--' : `${Math.round(v)}`);

function discContent(c: SkCanvas, p: Painter, cx: number, cy: number, r: number, big: string, small: string, color: string): void {
  label(c, p, big, cx, cy + r * 0.14, r * (big.length > 3 ? 0.4 : 0.5), color);
  if (small) label(c, p, small, cx, cy + r * 0.56, r * 0.2, '#9AA6C4');
}

function duelHalf(c: SkCanvas, p: Painter, g: Gfx, ctx: SceneCtx, m: ReactionDuel, o: Owner, area: LocalArea): void {
  const { cx, cy, r } = padGeometry(area);
  const accent = ctx.colors[o];
  const press = pressOf(ctx.now, ctx.pressAt[o], ctx.held[o]);
  const inGo = m.phase === 'go';
  const own = m.taps[o];
  const winnerNow = m.phase === 'between' && m.lastWinner === o;
  const glow = inGo && !own ? 1 : winnerNow ? 0.9 : 0;
  drawPad(c, p, g, cx, cy, r, accent, press, glow, winnerNow ? SIGNAL.gold : SIGNAL.go, ctx.low);
  const dr = r * 0.66;
  const dy = cy - r * 0.1 * (1 - press);
  if (m.phase === 'countdown') {
    neutralDisc(c, p, g, cx, dy, dr, ctx.low);
    const n = Math.max(1, 3 - Math.floor((ctx.now - m.phaseAt) / 700));
    label(c, p, `${n}`, cx, dy + dr * 0.3, dr * 0.95, '#FFFFFF');
  } else if (m.phase === 'wait') drawSignal(c, p, g, cx, dy, dr, 'wait', ctx.now, ctx.low, ctx.calm);
  else if (m.phase === 'go' && !own) drawSignal(c, p, g, cx, dy, dr, 'go', ctx.now, ctx.low, ctx.calm);
  else if (m.phase === 'go' || m.phase === 'between') {
    neutralDisc(c, p, g, cx, dy, dr, ctx.low);
    const v = own ? own.ms : m.shown[o];
    const lost = m.phase === 'between' && m.lastWinner !== null && m.lastWinner !== o;
    discContent(c, p, cx, dy, dr, ms(v), 'ms', lost ? SIGNAL.bad : winnerNow ? SIGNAL.good : '#FFFFFF');
  } else drawSignal(c, p, g, cx, dy, dr, 'off', ctx.now, ctx.low, ctx.calm);
  // banner row
  const by = area.play.y + 12;
  if (m.phase === 'between' || m.phase === 'over') {
    if (m.lastReason === 'falseStart') pill(c, p, g, m.lastFalseStarter === o ? 'FALSE START' : 'FASTER!', cx, by, m.lastFalseStarter === o ? SIGNAL.bad : '#1FAF5A');
    else if (m.lastReason === 'tie') pill(c, p, g, 'TIE - REPLAY', cx, by, '#7A6AF0');
    else if (m.lastReason === 'timeout') pill(c, p, g, 'TOO SLOW', cx, by, '#7A6AF0');
    else if (m.lastWinner === o) pill(c, p, g, 'FASTER!', cx, by, '#1FAF5A');
    else pill(c, p, g, 'SLOWER', cx, by, '#B8404A');
  } else if (m.phase === 'wait') label(c, p, 'Do not tap yet', cx, by + 6, 14, '#FFD27A', 0.9);
  else if (m.phase === 'go' && !own) label(c, p, 'TAP!', cx, by + 7, 18, SIGNAL.go);
  if (m.penalty[o] > 0 && (m.phase === 'wait' || m.phase === 'go')) label(c, p, `+${m.penalty[o]} ms penalty`, cx, area.play.y + area.play.h + 6, 12, SIGNAL.bad);
}

function colorHalf(c: SkCanvas, p: Painter, g: Gfx, ctx: SceneCtx, m: ColorReflex, o: Owner, area: LocalArea): void {
  const b = m.board;
  const play = area.play;
  g.vGradRRect(c, play.x, play.y, play.w, play.h, 16, [[0, '#151A2A'], [1, '#090C16']], 0.9);
  p.roundRectOutline(c, play.x, play.y, play.w, play.h, 16, 2, ctx.colors[o], 0.8);
  const cx = area.w / 2;
  if (m.phase === 'countdown') {
    const n = Math.max(1, 3 - Math.floor((ctx.now - m.phaseAt) / 700));
    label(c, p, `${n}`, cx, play.y + play.h / 2 + 30, 96, '#FFFFFF');
    return;
  }
  if (!b) return;
  const showItems = m.phase === 'go' || m.phase === 'between' || m.phase === 'over';
  // prompt row with the signal badge
  const sig = m.phase === 'wait' ? 'wait' : m.phase === 'go' ? 'go' : 'off';
  drawSignal(c, p, g, play.x + 34, b.promptY, 26, sig, ctx.now, ctx.low, true);
  label(c, p, 'FIND', cx - 10, b.promptY - 4, 13, '#9AA6C4');
  drawShape(c, p, g, b.target.shape, cx + 38, b.promptY, 40, ITEM_COLORS[b.target.color]);
  label(c, p, `${COLOR_NAMES[b.target.color]} ${SHAPE_NAMES[b.target.shape]}`, cx - 10, b.promptY + 16, 12, '#FFFFFF');
  b.items.forEach((it, i) => {
    g.vGradRRect(c, it.x - it.size * 0.58, it.y - it.size * 0.58, it.size * 1.16, it.size * 1.16, it.size * 0.2, [[0, '#262E48'], [1, '#10142A']]);
    if (!showItems) { label(c, p, '?', it.x, it.y + it.size * 0.2, it.size * 0.55, '#3C4668'); return; }
    drawShape(c, p, g, it.shape, it.x, it.y, it.size * 0.84, ITEM_COLORS[it.color]);
    if (m.phase !== 'go' && i === b.targetIndex) c.drawRRect(Skia.RRectXY(Skia.XYWHRect(it.x - it.size * 0.6, it.y - it.size * 0.6, it.size * 1.2, it.size * 1.2), it.size * 0.22, it.size * 0.22), p.strokePaint(SIGNAL.go, 4));
  });
  if (m.phase === 'go' && ctx.now < m.lockUntil[o]) {
    p.roundRect(c, play.x, play.y + 62, play.w, play.h - 62, 14, '#FF2D3D', 0.22);
    label(c, p, 'WRONG - WAIT', cx, play.y + play.h * 0.55, 20, '#FFFFFF');
  }
  const by = play.y + play.h + 4;
  if (m.phase === 'between' || m.phase === 'over') {
    if (m.lastReason === 'falseStart') pill(c, p, g, m.lastFalseStarter === o ? 'FALSE START' : 'FASTER!', cx, by, m.lastFalseStarter === o ? SIGNAL.bad : '#1FAF5A', 13);
    else if (m.lastReason === 'tie') pill(c, p, g, 'TIE - REPLAY', cx, by, '#7A6AF0', 13);
    else if (m.lastReason === 'timeout') pill(c, p, g, 'TOO SLOW', cx, by, '#7A6AF0', 13);
    else pill(c, p, g, m.lastWinner === o ? `FASTER ${ms(m.shown[o])} ms` : `SLOWER ${ms(m.shown[o])} ms`, cx, by, m.lastWinner === o ? '#1FAF5A' : '#B8404A', 13);
  } else if (m.phase === 'go' && m.taps[o]) label(c, p, `${ms(m.taps[o]?.ms)} ms`, cx, by + 5, 14, SIGNAL.good);
}

function speedHalf(c: SkCanvas, p: Painter, g: Gfx, ctx: SceneCtx, m: SpeedTap, o: Owner, area: LocalArea): void {
  const { cx, cy, r } = padGeometry(area);
  const press = pressOf(ctx.now, ctx.pressAt[o], ctx.held[o]);
  const playing = m.phase === 'playing';
  const frac = m.remainingMs(ctx.now) / m.durationMs;
  drawPad(c, p, g, cx, cy, r, ctx.colors[o], press, playing ? 0.5 : 0, SIGNAL.go, ctx.low);
  if (playing) ringArc(c, p, cx, cy - r * 0.1 * (1 - press), r * 1.06, frac, 5, '#FFFFFF', 0.9);
  const dr = r * 0.66;
  const dy = cy - r * 0.1 * (1 - press);
  neutralDisc(c, p, g, cx, dy, dr, ctx.low);
  if (m.phase === 'countdown') label(c, p, `${Math.max(1, 3 - Math.floor((ctx.now - m.phaseAt) / 700))}`, cx, dy + dr * 0.3, dr * 0.95, '#FFFFFF');
  else {
    discContent(c, p, cx, dy, dr, `${m.counts[o]}`, 'TAPS', m.phase === 'over' && m.result().winner === (o === 0 ? 'p1' : 'p2') ? SIGNAL.gold : '#FFFFFF');
    const rate = m.phase === 'playing' ? m.stats[o].peakRate : m.peak(o);
    if (rate > 0) label(c, p, `peak ${rate}/s`, cx, area.play.y + 14, 13, '#FFD27A', 0.9);
  }
  if (m.phase === 'playing' && ctx.now - m.startAt < 700) label(c, p, 'TAP FAST!', cx, area.play.y + 14, 15, SIGNAL.go);
}

function targetHalf(c: SkCanvas, p: Painter, g: Gfx, ctx: SceneCtx, m: TargetRush, o: Owner, area: LocalArea): void {
  const play = area.play;
  p.roundRectOutline(c, play.x, play.y, play.w, play.h, 14, 2, ctx.colors[o], 0.45);
  c.drawRRect(Skia.RRectXY(Skia.XYWHRect(play.x, play.y, play.w, play.h), 14, 14), p.fillPaint('#000000', 0.18));
  if (m.phase === 'countdown') { label(c, p, `${Math.max(1, 3 - Math.floor((ctx.now - m.phaseAt) / 700))}`, area.w / 2, play.y + play.h / 2 + 32, 96, '#FFFFFF'); return; }
  const f = m.fields[o];
  const el = m.elapsed(ctx.now);
  for (const sp of f.live) {
    if (f.consumed.has(sp.id)) continue;
    const since = el - sp.at;
    if (since < 0 || since > sp.life + 40) continue;
    const pos = targetPos(sp, since, m.playRect);
    const appear = ctx.calm ? 1 : Math.min(1, 0.55 + since / 220);
    drawTarget(c, p, g, sp.kind, pos.x, pos.y, radiusAt(sp, since), sp.radius, 1 - since / sp.life, sp.vx, sp.vy, appear, ctx.low, ctx.now);
  }
  if (f.combo >= 3) pill(c, p, g, `x${Math.min(4, 1 + Math.floor(f.combo / 5))}  COMBO ${f.combo}`, area.w / 2, play.y + 16, '#E8821A', 12);
}

function precisionHalf(c: SkCanvas, p: Painter, g: Gfx, ctx: SceneCtx, m: PrecisionTap, o: Owner, area: LocalArea): void {
  const play = area.play;
  const cfg = m.config;
  const cx = area.w / 2;
  if (m.phase === 'countdown' || !cfg) { label(c, p, m.phase === 'countdown' ? `${Math.max(1, 3 - Math.floor((ctx.now - m.phaseAt) / 700))}` : '', cx, play.y + play.h / 2 + 30, 90, '#FFFFFF'); return; }
  const bx = play.x + 6;
  const bw = play.w - 12;
  const by = play.y + 22;
  const bh = 30;
  g.vGradRRect(c, bx - 4, by - 4, bw + 8, bh + 8, 14, [[0, '#2B3246'], [1, '#0A0D16']]);
  g.vGradRRect(c, bx, by, bw, bh, 10, [[0, '#06080F'], [1, '#161C2E']]);
  for (let i = 1; i < 10; i++) p.rect(c, bx + (bw * i) / 10, by + bh - 7, 1.5, 7, '#58627F', 0.8);
  const zx = bx + bw * (cfg.zoneCenter - cfg.zoneHalf);
  const zw = bw * cfg.zoneHalf * 2;
  c.drawRRect(Skia.RRectXY(Skia.XYWHRect(zx, by, zw, bh), 6, 6), g.linearPaint(0, by, 0, by + bh, [[0, '#FFF0A0'], [0.5, SIGNAL.gold], [1, '#C98A00']]));
  p.rect(c, bx + bw * cfg.zoneCenter - 1, by, 2, bh, '#FFFFFF', 0.85);
  if (!ctx.low) c.drawRect(Skia.XYWHRect(zx - 8, by - 8, zw + 16, bh + 16), g.linearPaint(0, by - 8, 0, by + bh + 8, [[0, '#FFD23F00'], [0.5, '#FFD23F33'], [1, '#FFD23F00']]));
  const tap = m.tapped[o];
  const markerPos = tap ? tap.marker : m.phase === 'playing' ? m.markerNow(ctx.now) : m.phase === 'between' || m.phase === 'over' ? 0.5 : 0;
  const mx = bx + bw * markerPos;
  p.roundRect(c, mx - 3.5, by - 9, 7, bh + 18, 3, tap ? (tap.j === 'miss' ? SIGNAL.bad : SIGNAL.good) : '#FFFFFF');
  const tri = Skia.PathBuilder.Make();
  tri.moveTo(mx - 9, by - 17); tri.lineTo(mx + 9, by - 17); tri.lineTo(mx, by - 5); tri.close();
  c.drawPath(tri.build(), p.fillPaint(tap ? (tap.j === 'miss' ? SIGNAL.bad : SIGNAL.good) : '#FFFFFF'));
  const names = { linear: 'Linear sweep', pingpong: 'Ping-pong', accelerating: 'Accelerating' } as const;
  label(c, p, names[cfg.pattern], cx, by + bh + 22, 12, '#9AA6C4');
  // result text
  if (tap) {
    const col = tap.j === 'perfect' ? SIGNAL.gold : tap.j === 'miss' ? SIGNAL.bad : tap.j === 'great' ? SIGNAL.good : '#FFFFFF';
    label(c, p, `${tap.j.toUpperCase()}  +${tap.points}`, cx, by + bh + 50, 22, col);
  } else if (m.phase === 'wait') label(c, p, 'READY', cx, by + bh + 50, 22, SIGNAL.wait);
  else if (m.phase === 'playing') label(c, p, 'TAP IN THE GOLD', cx, by + bh + 50, 16, '#FFFFFF', 0.85);
  // tap pad
  const py = by + bh + 70;
  const rr = Math.max(18, Math.min(play.w * 0.28, (play.y + play.h - py) / 2 - 2));
  const press = pressOf(ctx.now, ctx.pressAt[o], ctx.held[o]);
  drawPad(c, p, g, cx, py + rr + 2, rr, ctx.colors[o], press, m.phase === 'playing' && !tap ? 0.45 : 0, SIGNAL.go, ctx.low);
  label(c, p, 'TAP', cx, py + rr + 2 + rr * 0.2 - rr * 0.1 * (1 - press), rr * 0.5, '#FFFFFF', 0.95);
}

function statusLines(m: ModeCore, o: Owner): { score: string; sub: string } {
  const st = m.stats[o];
  switch (m.kind) {
    case 'duel': case 'color': return { score: `${m.roundsWon[o]}`, sub: st.reactions.length ? `Best ${Math.round(Math.min(...st.reactions))} ms` : st.falseStarts ? `${st.falseStarts} false start` : '' };
    case 'speed': return { score: `${m.scores[o]}`, sub: st.peakRate ? `Peak ${st.peakRate}/s` : '' };
    case 'target': return { score: `${m.scores[o]}`, sub: m instanceof TargetRush ? `Acc ${Math.round(m.accuracy(o) * 100)}%  Combo ${m.fields[o].best}` : '' };
    case 'precision': return { score: `${m.scores[o]}`, sub: m instanceof PrecisionTap ? `Perfect ${st.judgements.perfect}  Good+ ${Math.round(m.accuracy(o) * 100)}%` : '' };
  }
}

/** Draws one whole frame. Static art is cached; everything else is a handful of draw calls per player. */
export function drawScene(c: SkCanvas, p: Painter, g: Gfx, ctx: SceneCtx): void {
  const { engine } = ctx;
  const L = engine.layout;
  const m = engine.mode;
  g.cached(c, `qt-bg|${ctx.env}|${Math.round(L.w)}x${Math.round(L.h)}|${L.solo}|${ctx.low}`, L.w, L.h, cc => drawBackground(cc, p, g, ctx.env, L.w, L.h, L.solo, ctx.low));
  const owners: Owner[] = L.solo ? [0] : [0, 1];
  for (const o of owners) {
    const area = areaFor(L, o);
    c.save();
    if (L.solo) { /* identity */ } else if (o === 0) c.translate(0, L.mid); else { c.translate(L.w, L.mid); c.rotate(180, 0, 0); }
    if (m instanceof ColorReflex) colorHalf(c, p, g, ctx, m, o, area);
    else if (m instanceof ReactionDuel) duelHalf(c, p, g, ctx, m, o, area);
    else if (m instanceof SpeedTap) speedHalf(c, p, g, ctx, m, o, area);
    else if (m instanceof TargetRush) targetHalf(c, p, g, ctx, m, o, area);
    else if (m instanceof PrecisionTap) precisionHalf(c, p, g, ctx, m, o, area);
    const st = statusLines(m, o);
    const label2 = L.solo && engine.opponent === 'ghost' ? st.sub : st.sub;
    chip(c, p, g, area, ctx.names[o], ctx.colors[o], st.score, label2, m.phase !== 'over');
    ctx.fx.draw(c, p, o, ctx.now);
    c.restore();
  }
  // centre band / solo hud text
  const acc = ENV_ACCENT[ctx.env];
  const timed = m instanceof SpeedTap || m instanceof TargetRush;
  const head = timed && m.phase === 'playing' ? `${(m.remainingMs(ctx.now) / 1000).toFixed(1)}s` : ctx.headline;
  if (L.solo) {
    label(c, p, head, L.w / 2, 26, 18, '#FFFFFF');
    if (ctx.subline) label(c, p, ctx.subline, L.w / 2, 46, 11, '#BFC8E4', 0.9);
    if (timed && m.phase === 'playing') {
      const f = m.remainingMs(ctx.now) / (m as SpeedTap | TargetRush).durationMs;
      p.roundRect(c, 60, 52, L.w - 120, 5, 2.5, '#FFFFFF', 0.18);
      p.roundRect(c, 60, 52, (L.w - 120) * f, 5, 2.5, acc, 0.95);
    }
  } else {
    const y = L.mid;
    label(c, p, head, L.w / 2, y + 16, 15, '#FFFFFF');
    c.save(); c.translate(L.w, L.mid); c.rotate(180, 0, 0);
    label(c, p, head, L.w / 2, 16, 15, '#FFFFFF');
    c.restore();
    if (timed && m.phase === 'playing') {
      const f = m.remainingMs(ctx.now) / (m as SpeedTap | TargetRush).durationMs;
      p.rect(c, 0, y - MID_BAND / 2 - 3, L.w * f, 3, acc, 0.95);
    }
  }
}
