import { createPicture, Skia, type SkCanvas, type SkPicture } from '@shopify/react-native-skia';
import type { Painter } from '../rendering/Painter';
import type { BoardGameState } from '../turnBased/BoardGameTypes';
import type { BoardGameResult } from '../turnBased/BoardTypes';
import type { BoardTheme } from './BoardTheme';
import { lighten, mix } from './PieceArt';

/** Logical screen the three board games are authored in (portrait). Board squares sit between the status strip and the buttons. */
export const BOARD_W = 720;
export const BOARD_H = 1000;
export const BOARD_BOX = { x: 40, y: 168, size: 640 };

const bgCache = new Map<string, SkPicture>();

/** Vertical gradient built from bands and recorded once per theme. */
export function backdrop(p: Painter, th: BoardTheme): SkPicture {
  const hit = bgCache.get(th.id);
  if (hit) return hit;
  const pic = createPicture(c => {
    const bands = 28;
    for (let i = 0; i < bands; i++) p.rect(c, 0, (i * BOARD_H) / bands, BOARD_W, BOARD_H / bands + 1, mix(th.bgTop, th.bgBottom, i / (bands - 1)));
  }, Skia.XYWHRect(0, 0, BOARD_W, BOARD_H));
  bgCache.set(th.id, pic);
  return pic;
}
export const clearBoardCaches = (): void => { bgCache.clear(); };

export type IconFn = (c: SkCanvas, x: number, y: number, r: number, player: 1 | 2) => void;

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Who is to move, the clock, and the move number. The active player is marked by an outline *and* a label, never by colour alone. */
export function drawStatus(c: SkCanvas, p: Painter, s: BoardGameState, th: BoardTheme, icon: IconFn): void {
  const y = 22; const h = 112;
  const dark = th.bgBottom;
  const over = s.result !== null;
  const names = s.settings.names;
  for (const pl of [1, 2] as const) {
    const x = pl === 1 ? 24 : BOARD_W - 24 - 250;
    const active = !over && s.turn === pl && s.restorePrompt === null;
    p.roundRect(c, x, y, 250, h, 22, mix(dark, '#FFFFFF', active ? 0.16 : 0.07), 0.92);
    if (active) p.roundRectOutline(c, x, y, 250, h, 22, 4, th.accent, 1);
    else p.roundRectOutline(c, x, y, 250, h, 22, 2, '#FFFFFF', 0.12);
    icon(c, x + 52, y + h / 2 - 6, 26, pl);
    p.text(c, names[pl - 1].slice(0, 11), x + 96, y + 52, 26, th.text, 'left');
    const label = over ? (s.result?.winner === pl ? 'WINNER' : s.result?.winner === 0 ? 'DRAW' : '') : active ? (s.settings.mode === 'ai' && pl === 2 ? 'THINKING' : 'YOUR TURN') : '';
    if (label) p.text(c, label, x + 96, y + 88, 20, active || s.result?.winner === pl ? th.accent : th.text, 'left', 0.95);
  }
  // Centre: move number and clock.
  const cx = BOARD_W / 2;
  p.text(c, `${s.history.length}`, cx, y + 56, 44, th.text, 'center');
  p.text(c, 'MOVES', cx, y + 86, 17, th.text, 'center', 0.6);
  if (s.timer.enabled && !over && s.restorePrompt === null && (s.settings.mode === 'local' || s.turn === 1)) {
    const left = s.timer.remaining(s.now);
    const f = s.timer.fraction(s.now);
    const low = s.timer.low(s.now);
    const col = low ? '#FF5A5A' : th.accent;
    c.drawArc({ x: cx - 30, y: y + h + 10, width: 60, height: 60 }, -90, 360, false, p.strokePaint('#FFFFFF', 7, 0.14));
    c.drawArc({ x: cx - 30, y: y + h + 10, width: 60, height: 60 }, -90, 360 * clamp01(f), false, p.strokePaint(col, 7, 1));
    p.text(c, `${Math.ceil(left)}`, cx, y + h + 49, 24, low ? '#FF8A8A' : th.text, 'center');
  }
}

/** A fading message under the status strip (restored match, threat warnings, time reminders…). */
export function drawBanner(c: SkCanvas, p: Painter, s: BoardGameState, th: BoardTheme): void {
  if (!s.bannerText) return;
  const age = s.now - s.bannerAt;
  if (age < 0 || age > 2.6) return;
  const a = age < 0.2 ? age / 0.2 : age > 2.1 ? (2.6 - age) / 0.5 : 1;
  const w = Math.min(560, 40 + s.bannerText.length * 15);
  p.roundRect(c, (BOARD_W - w) / 2, BOARD_BOX.y - 22, w, 40, 20, '#000000', 0.55 * a);
  p.text(c, s.bannerText, BOARD_W / 2, BOARD_BOX.y + 7, 22, th.accent, 'center', a);
}

/** The winning sequence: a line that draws itself, then pulses, with a ring on each piece. */
export function drawWinLine(c: SkCanvas, p: Painter, result: BoardGameResult | null, cellXY: (cell: number) => { x: number; y: number }, sinceWin: number, th: BoardTheme, thickness: number, ringR: number): void {
  if (!result || result.combos.length === 0) return;
  const draw = clamp01(sinceWin / 0.45);
  const pulse = 0.65 + 0.35 * Math.sin(sinceWin * 7);
  for (const combo of result.combos) {
    const a = cellXY(combo.cells[0]); const b = cellXY(combo.cells[combo.cells.length - 1]);
    const ex = a.x + (b.x - a.x) * draw; const ey = a.y + (b.y - a.y) * draw;
    p.line(c, a.x, a.y, ex, ey, thickness * 2.2, '#000000', 0.25);
    p.line(c, a.x, a.y, ex, ey, thickness * 1.5, lighten(th.accent, 0.25), 0.55 + 0.35 * pulse);
    p.line(c, a.x, a.y, ex, ey, thickness * 0.6, '#FFFFFF', 0.9);
    if (draw >= 1) for (const cell of combo.cells) { const q = cellXY(cell); p.ring(c, q.x, q.y, ringR + 3 * pulse, 4, th.accent, 0.9); }
  }
}

/** "Match restored" / pending states render nothing extra; this dims the board while the restore question is shown. */
export function drawDim(c: SkCanvas, p: Painter): void { p.rect(c, 0, 0, BOARD_W, BOARD_H, '#000000', 0.35); }

export const easeOutBack = (t: number): number => { const k = 1.70158; const x = clamp01(t) - 1; return 1 + (k + 1) * x * x * x + k * x * x; };
export const easeOutCubic = (t: number): number => 1 - Math.pow(1 - clamp01(t), 3);
export { clamp01 };
