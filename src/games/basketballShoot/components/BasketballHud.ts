import type { SkCanvas } from '@shopify/react-native-skia';
import type { Painter } from '../../shared/rendering/Painter';
import type { PlayerId } from '../../shared/core/GameTypes';
import { shotPower } from '../../shared/gestures/ShotPowerCalculator';
import { BB_W, POWER_CURVE, isThreePoint } from '../BasketballConfig';
import { ballScreen } from '../BasketballInput';
import type { BasketballState, Lane } from '../BasketballTypes';

const MODE = { classic: 'CLASSIC SHOOTOUT', timeAttack: 'TIME ATTACK', moving: 'MOVING HOOP' } as const;
const tmp = { x: 0, y: 0 };
const fmt = (sec: number): string => `${Math.floor(sec / 60)}:${String(Math.ceil(sec % 60) % 60).padStart(2, '0')}`;

function dots(c: SkCanvas, p: Painter, s: BasketballState, who: PlayerId, x: number, y: number, align: 'left' | 'right'): void {
  const list = s.history.filter(h => h.player === who);
  const n = Math.max(s.settings.attempts, list.length);
  const gap = n > 12 ? 7 : n > 7 ? 8.5 : 13;
  const r = n > 12 ? 2.2 : n > 7 ? 2.8 : 4.2;
  for (let i = 0; i < n; i++) {
    const cx = align === 'left' ? x + i * gap : x - (n - 1 - i) * gap;
    const h = list[i];
    if (!h) p.ring(c, cx, y, r, 1.4, '#FFFFFF', 0.5); else p.circle(c, cx, y, r + 0.6, h.made ? '#39C46B' : '#FF5A5A');
  }
}

/** Card for turn-based modes (Classic, Moving Hoop), from one player's point of view. */
export function drawTurnScoreboard(c: SkCanvas, p: Painter, s: BasketballState, me: PlayerId, y: number, compact = false): void {
  const other: PlayerId = me === 'p1' ? 'p2' : 'p1';
  const idx = (id: PlayerId): number => (id === 'p1' ? 0 : 1);
  const names = s.settings.names; const x = 10; const wd = BB_W - 20;
  if (compact) {
    // The match HUD above already shows names and score; this strip keeps the shot record and mode.
    p.roundRect(c, x, y, wd, 30, 15, '#05070C', 0.62);
    p.roundRectOutline(c, x, y, wd, 30, 15, 1, '#FFFFFF', 0.12);
    dots(c, p, s, me, x + 16, y + 15, 'left');
    dots(c, p, s, other, x + wd - 16, y + 15, 'right');
    p.text(c, s.sudden ? 'EXTRA SHOTS' : MODE[s.settings.mode], BB_W / 2, y + 13, 9, s.sudden ? '#FF8A5A' : '#C9D1E3', 'center');
    p.text(c, s.shooter === me ? 'YOUR SHOT' : 'WAIT', BB_W / 2, y + 24, 8, s.shooter === me ? '#6EE79A' : '#9FB0D0', 'center');
    if (!s.finished && s.shooter === me && s.lanes[0].streak >= 2) p.text(c, `Streak ${s.lanes[0].streak}`, x + wd - 14, y + 24, 8, '#FFD84A', 'center');
    return;
  }
  p.roundRect(c, x, y, wd, 58, 14, '#0B1020', 0.72);
  const nm = (id: PlayerId): string => (names[idx(id)] || id.toUpperCase()).slice(0, 9);
  p.text(c, nm(me), x + 14, y + 20, 12, '#FFFFFF');
  p.text(c, nm(other), x + wd - 14 - p.font(12).measureText(nm(other)).width, y + 20, 12, '#FFFFFF');
  p.text(c, `${s.stats[me].points}  :  ${s.stats[other].points}`, BB_W / 2, y + 28, 24, '#FFD84A', 'center');
  dots(c, p, s, me, x + 16, y + 40, 'left');
  dots(c, p, s, other, x + wd - 16, y + 40, 'right');
  const role = s.shooter === me ? 'YOUR SHOT' : 'WAIT';
  p.text(c, s.sudden ? 'EXTRA SHOTS' : MODE[s.settings.mode], BB_W / 2, y + 44, 9, s.sudden ? '#FF8A5A' : '#9FB0D0', 'center');
  p.text(c, role, BB_W / 2, y + 54, 8, s.shooter === me ? '#6EE79A' : '#9FB0D0', 'center');
  if (!s.finished && s.shooter === me) p.text(c, `Streak ${s.lanes[0].streak}`, x + 14, y + 53, 8, '#9FB0D0');
}

/** Header over a Time Attack lane: owner, score, combo. */
export function drawLaneHeader(c: SkCanvas, p: Painter, s: BasketballState, lane: Lane): void {
  const w = lane.width;
  p.roundRect(c, 6, 8, w - 12, 44, 12, '#0B1020', 0.72);
  p.text(c, (s.settings.names[lane.index] || lane.owner).slice(0, 8), 14, 26, 11, '#FFFFFF');
  p.text(c, String(s.stats[lane.owner].points), w - 14 - p.font(20).measureText(String(s.stats[lane.owner].points)).width, 32, 20, '#FFD84A');
  p.text(c, lane.combo >= 2 ? `COMBO x${lane.combo}` : `Best ${s.stats[lane.owner].bestCombo}`, 14, 44, 9, lane.combo >= 2 ? '#FF8A5A' : '#9FB0D0');
}

export function drawTimer(c: SkCanvas, p: Painter, s: BasketballState): void {
  const warn = s.clock <= 10 && s.clock > 0;
  p.roundRect(c, BB_W / 2 - 38, 56, 76, 26, 13, warn ? '#8E1B2B' : '#0B1020', 0.85);
  p.text(c, s.sudden ? 'GOLDEN SHOT' : fmt(s.clock), BB_W / 2, 74, s.sudden ? 9 : 15, warn ? '#FFD84A' : '#FFFFFF', 'center');
}

export function drawBannerBB(c: SkCanvas, p: Painter, lane: Lane, cx: number, cy: number, size: number): void {
  const b = lane.banner;
  if (!b) return;
  const k = Math.min(1, b.t * 5); const pop = 1 + Math.sin(Math.min(1, b.t * 5) * Math.PI) * 0.15;
  const fade = b.t > 0.9 ? Math.max(0, 1 - (b.t - 0.9) / 0.3) : 1;
  c.save(); c.translate(cx, cy); c.scale(pop, pop);
  p.text(c, b.text, 2, 3, size, '#000000', 'center', 0.4 * k * fade);
  p.text(c, b.text, 0, 0, size, b.color, 'center', k * fade);
  c.restore();
}

/** Power bar and a point-value tag for the ball position. */
export function drawLaneGuide(c: SkCanvas, p: Painter, s: BasketballState, lane: Lane, time: number): void {
  if (lane.life.phase !== 'prepare') return;
  ballScreen(lane, tmp);
  const bx = tmp.x; const by = tmp.y;
  const three = isThreePoint(lane.pos, lane.hoopX);
  p.text(c, `${lane.pos.label.toUpperCase()} · ${three ? '3' : '2'} PTS`, lane.width / 2, by + 80, 9, three ? '#FFD84A' : '#FFFFFF', 'center', 0.85);
  const g = lane.gesture;
  if (!g.active) { p.ring(c, bx, by, lane.width < 300 ? 30 : 38 + Math.sin(time * 5) * 3, 2, '#FFFFFF', 0.5); return; }
  const rec = g.recorder;
  for (let i = 1; i < rec.n; i++) p.line(c, rec.x(i - 1), rec.y(i - 1), rec.x(i), rec.y(i), 3, '#FFFFFF', 0.25 + 0.6 * (i / rec.n));
  const r = g.peek();
  const power = shotPower(r.length, r.releaseSpeed, POWER_CURVE, s.settings.sensitivity);
  const x = 14; const y0 = by - 130; const hgt = 120;
  p.roundRect(c, x, y0, 10, hgt, 5, '#000000', 0.45);
  p.roundRect(c, x + 1.5, y0 + hgt - (hgt - 3) * power - 1.5, 7, Math.max(3, (hgt - 3) * power), 3.5, power < 0.5 ? '#6EE79A' : power < 0.8 ? '#FFD84A' : '#FF6B4A');
}
