import type { SkCanvas } from '@shopify/react-native-skia';
import type { Painter } from '../../shared/rendering/Painter';
import type { PlayerId } from '../../shared/core/GameTypes';
import { shotPower } from '../../shared/gestures/ShotPowerCalculator';
import { PEN_H, PEN_W, POWER_CURVE, SHOT, WORLD } from '../PenaltyShootoutConfig';
import { PROJECTION } from '../PenaltyShootoutPhysics';
import { ballScreen } from '../PenaltyShootoutInput';
import type { PenaltyState } from '../PenaltyShootoutTypes';

const MODE_LABEL = { classic: 'CLASSIC SHOOTOUT', quick: 'QUICK PENALTY', target: 'TARGET CHALLENGE' } as const;
const tmp = { x: 0, y: 0 };
const w = { x: 0, y: 0, scale: 0, depth: 0 };

function dots(c: SkCanvas, p: Painter, s: PenaltyState, who: PlayerId, x: number, y: number, align: 'left' | 'right'): void {
  const n = Math.max(s.settings.attempts, s.attempts.taken[who]);
  const list = s.history.filter(h => h.player === who);
  const gap = 15;
  for (let i = 0; i < n; i++) {
    const cx = align === 'left' ? x + i * gap : x - (n - 1 - i) * gap;
    const r = list[i];
    if (!r) { p.ring(c, cx, y, 4.5, 1.6, '#FFFFFF', 0.5); continue; }
    const ok = r.outcome === 'goal' || r.outcome === 'target';
    p.circle(c, cx, y, 5, ok ? '#39C46B' : '#FF5A5A');
    if (!ok) { p.line(c, cx - 2.4, y - 2.4, cx + 2.4, y + 2.4, 1.4, '#FFFFFF'); p.line(c, cx + 2.4, y - 2.4, cx - 2.4, y + 2.4, 1.4, '#FFFFFF'); }
  }
}

function roleText(s: PenaltyState, who: PlayerId): string {
  if (s.finished) return '';
  if (s.shooter === who) return 'SHOOTING';
  return s.keeper.active ? 'KEEPING' : 'WAITING';
}

/** Scoreboard card for one player's point of view (left = that player). `y` is the top edge. */
export function drawScoreboard(c: SkCanvas, p: Painter, s: PenaltyState, me: PlayerId, y: number, compact = false): void {
  const other: PlayerId = me === 'p1' ? 'p2' : 'p1';
  const names = s.settings.names; const idx = (id: PlayerId): number => (id === 'p1' ? 0 : 1);
  const x = 10; const wd = PEN_W - 20; const h = compact ? 30 : 58;
  if (compact) {
    // The match HUD above already shows names and score; this strip only carries the kick record and the mode.
    p.roundRect(c, x, y, wd, h, 15, '#05070C', 0.62);
    p.roundRectOutline(c, x, y, wd, h, 15, 1, '#FFFFFF', 0.12);
    dots(c, p, s, me, x + 16, y + 15, 'left');
    dots(c, p, s, other, x + wd - 16, y + 15, 'right');
    const sub0 = s.sudden ? 'SUDDEN DEATH' : MODE_LABEL[s.settings.mode];
    p.text(c, sub0, PEN_W / 2, y + 13, 9, s.sudden ? '#FF8A5A' : '#C9D1E3', 'center');
    const role0 = roleText(s, me);
    if (role0) p.text(c, role0, PEN_W / 2, y + 24, 8, role0 === 'SHOOTING' ? '#6EE79A' : '#6EC6FF', 'center');
    return;
  }
  p.roundRect(c, x, y, wd, h, 14, '#0B1020', 0.72);
  p.roundRect(c, x, y, wd, h, 14, '#FFFFFF', 0.04);
  const nm = (id: PlayerId): string => (names[idx(id)] || id.toUpperCase()).slice(0, 9);
  p.text(c, nm(me), x + 14, y + 20, 12, '#FFFFFF');
  p.text(c, nm(other), x + wd - 14 - p.font(12).measureText(nm(other)).width, y + 20, 12, '#FFFFFF');
  const score = (id: PlayerId): number => s.attempts.points[id];
  p.text(c, `${score(me)}  :  ${score(other)}`, PEN_W / 2, y + 28, 24, '#FFD84A', 'center');
  dots(c, p, s, me, x + 16, y + 38, 'left');
  dots(c, p, s, other, x + wd - 16, y + 38, 'right');
  const role = roleText(s, me);
  const sub = s.sudden ? 'SUDDEN DEATH' : MODE_LABEL[s.settings.mode];
  p.text(c, sub, PEN_W / 2, y + 44, 9, s.sudden ? '#FF8A5A' : '#9FB0D0', 'center');
  if (role) p.text(c, role, PEN_W / 2, y + 54, 8, role === 'SHOOTING' ? '#6EE79A' : '#6EC6FF', 'center');
  const left = s.settings.mode === 'target' ? Math.max(0, s.settings.attempts - s.attempts.taken[me]) : s.attempts.remaining(me);
  p.text(c, s.sudden ? '' : `${left} left`, x + 14, y + 52, 8, '#9FB0D0');
}

export function drawBanner(c: SkCanvas, p: Painter, s: PenaltyState, cy: number, scale = 1): void {
  const b = s.banner;
  if (!b) return;
  const k = Math.min(1, b.t * 4);
  const pop = 1 + Math.sin(Math.min(1, b.t * 5) * Math.PI) * 0.16;
  const fade = b.t > 1.2 ? Math.max(0, 1 - (b.t - 1.2) / 0.3) : 1;
  c.save(); c.translate(PEN_W / 2, cy); c.scale(pop * scale, pop * scale);
  p.text(c, b.text, 2, 3, 38, '#000000', 'center', 0.4 * k * fade);
  p.text(c, b.text, 0, 0, 38, b.color, 'center', k * fade);
  c.restore();
}

export function drawHint(c: SkCanvas, p: Painter, s: PenaltyState, who: PlayerId, y: number): void {
  if (s.life.phase !== 'prepare' || s.kick > 3 || s.finished) return;
  const alpha = 0.55 + Math.sin(s.time * 4) * 0.2;
  if (s.shooter === who) p.text(c, 'SWIPE UP FROM THE BALL TO SHOOT', PEN_W / 2, y, 11, '#FFFFFF', 'center', alpha);
  else if (s.keeper.active) p.text(c, 'DRAG TO MOVE · FLICK TO DIVE · TAP TO JUMP', PEN_W / 2, y, 10, '#FFFFFF', 'center', alpha);
}

/** Finger trail, power bar and (with aiming help) the aim reticle, drawn in world space while the shooter swipes. */
export function drawShooterGuide(c: SkCanvas, p: Painter, s: PenaltyState, time: number): void {
  if (s.life.phase !== 'prepare') return;
  ballScreen(tmp);
  const bx = tmp.x; const by = tmp.y;
  const pulse = 1 + Math.sin(time * 5) * 0.12;
  PROJECTION.project(0, WORLD.ballR, WORLD.spotZ, w);
  const g = s.gestures[s.shooter];
  if (!g.active) { p.ring(c, bx, by, w.scale * 0.45 * pulse, 2, '#FFFFFF', 0.45); return; }
  const rec = g.recorder;
  for (let i = 1; i < rec.n; i++) p.line(c, rec.x(i - 1), rec.y(i - 1), rec.x(i), rec.y(i), 3.2, '#FFFFFF', 0.25 + 0.6 * (i / rec.n));
  const r = g.peek();
  const power = shotPower(r.length, r.releaseSpeed, POWER_CURVE, s.settings.sensitivity);
  // Power bar to the left of the ball.
  const x = 24; const y0 = by - 150; const hgt = 140;
  p.roundRect(c, x, y0, 12, hgt, 6, '#000000', 0.45);
  const col = power < 0.5 ? '#6EE79A' : power < 0.8 ? '#FFD84A' : '#FF6B4A';
  p.roundRect(c, x + 1.5, y0 + hgt - (hgt - 3) * power - 1.5, 9, Math.max(3, (hgt - 3) * power), 4.5, col);
  p.text(c, 'POWER', x + 6, y0 - 6, 8, '#FFFFFF', 'center', 0.8);
  if (s.settings.guide && r.length > 12) {
    const tx = bx + r.dx * SHOT.reach; const ty = by + r.dy * SHOT.reach;
    p.line(c, bx, by, tx, ty, 1.5, '#FFFFFF', 0.35);
    p.ring(c, tx, ty, 11, 2, '#FFD84A', 0.9); p.circle(c, tx, ty, 2.5, '#FFD84A', 0.9);
    if (Math.abs(r.curvature) > 0.04) p.text(c, r.curvature > 0 ? 'CURVE →' : '← CURVE', tx, ty - 16, 9, '#FFD84A', 'center', 0.9);
  }
}

export { PEN_H };
