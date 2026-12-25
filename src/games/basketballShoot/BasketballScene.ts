import type { SkCanvas } from '@shopify/react-native-skia';
import type { GameRenderer, RenderContext } from '../shared/core/GameTypes';
import { Painter } from '../shared/rendering/Painter';
import { drawParticles } from '../shared/rendering/ParticleRenderer';
import { BB_H, BB_W, COURT, POSITION_SETS } from './BasketballConfig';
import { courtTheme } from './BasketballCourts';
import { updatePreview } from './BasketballInput';
import type { BasketballState, Lane } from './BasketballTypes';
import { courtPicture } from './components/CourtBackdrop';
import { drawBasketball } from './components/BallArt';
import { drawHoopBack, drawRimFront } from './components/HoopRenderer';
import { drawBannerBB, drawLaneGuide, drawLaneHeader, drawTimer, drawTurnScoreboard } from './components/BasketballHud';

const TRAIL_LEN = 16;
const a = { x: 0, y: 0, scale: 0, depth: 0 };
const b = { x: 0, y: 0, scale: 0, depth: 0 };
void POSITION_SETS;

function drawFloorLines(c: SkCanvas, p: Painter, lane: Lane, color: string): void {
  const v = lane.view; const hx = lane.hoopX; const hz = COURT.hoopZ;
  const seg = (x1: number, z1: number, x2: number, z2: number, w: number): void => {
    v.project(x1, 0, z1, a); v.project(x2, 0, z2, b);
    if (a.depth < 0.6 || b.depth < 0.6) return;
    p.line(c, a.x, a.y, b.x, b.y, w, color, 0.85);
  };
  const base = hz + 1.2;
  seg(-8, base, 8, base, 2.5);
  seg(hx - 2.45, base, hx - 2.45, hz - 4.6, 2); seg(hx + 2.45, base, hx + 2.45, hz - 4.6, 2); seg(hx - 2.45, hz - 4.6, hx + 2.45, hz - 4.6, 2);
  // Three-point line: straight to the baseline, then an arc around the hoop.
  seg(hx - 6.6, base, hx - 6.6, hz - 1.6, 2); seg(hx + 6.6, base, hx + 6.6, hz - 1.6, 2);
  const R = COURT.threePt;
  let px = hx - 6.6; let pz = hz - 1.6;
  for (let i = 1; i <= 22; i++) {
    const ang = Math.PI * (1 - i / 22);
    const x = hx + Math.cos(ang) * R; const z = hz - Math.sin(ang) * R;
    if (Math.abs(x - hx) <= 6.6 + 1e-6) { seg(px, pz, x, z, 2); px = x; pz = z; }
  }
}

function drawLane(c: SkCanvas, p: Painter, s: BasketballState, lane: Lane, rc: RenderContext): void {
  const q = rc.quality; const th = courtTheme(s.settings.court);
  const floorY = lane.view.proj.p.cy + (COURT.cameraY * lane.view.proj.p.focal) / 13;
  c.save();
  c.clipRect({ x: 0, y: 0, width: lane.width, height: BB_H }, 1, false);
  c.drawPicture(courtPicture(p, s.settings.court, lane.width, floorY, q.decorations));
  drawFloorLines(c, p, lane, th.line);
  drawHoopBack(c, p, lane, s.settings.court);
  // Trajectory preview: dots along the exact path the physics will fly (updated only when the swipe changes).
  updatePreview(s, lane);
  if (lane.previewN > 0) for (let i = 1; i < lane.previewN; i++) {
    lane.view.project(lane.preview[i * 3], lane.preview[i * 3 + 1], lane.preview[i * 3 + 2], a);
    p.circle(c, a.x, a.y, Math.max(1.6, 3.2 - i * 0.04), '#FFFFFF', 0.85 - i * 0.015);
  }
  const design = lane.owner === 'p1' ? s.settings.ballP1 : s.settings.ballP2;
  if (q.decorations && lane.trailN > 2 && lane.life.phase === 'flight') {
    let px = 0; let py = 0;
    for (let i = 0; i < lane.trailN; i++) {
      const k = (lane.trailHead - lane.trailN + i + TRAIL_LEN * 2) % TRAIL_LEN;
      lane.view.project(lane.trail[k * 3], lane.trail[k * 3 + 1], lane.trail[k * 3 + 2], a);
      if (i > 0) p.line(c, px, py, a.x, a.y, 1.5 + (i / lane.trailN) * 2.5, '#FFFFFF', (i / lane.trailN) * 0.35);
      px = a.x; py = a.y;
    }
  }
  drawBasketball(c, p, lane.view, lane.ball, design, q.shadows, q.decorations);
  drawRimFront(c, p, lane, s.settings.court);
  drawLaneGuide(c, p, s, lane, rc.time);
  c.restore();
}

export function createBasketballRenderer(): GameRenderer<BasketballState> {
  const p = new Painter();
  return {
    draw(canvas: SkCanvas, s: Readonly<BasketballState>, rc: RenderContext) {
      const st = s as BasketballState;
      st.particles.setLimit(rc.quality.maxParticles);
      canvas.save();
      if (st.flip) { canvas.translate(BB_W / 2, BB_H / 2); canvas.rotate(180, 0, 0); canvas.translate(-BB_W / 2, -BB_H / 2); }
      for (const lane of st.lanes) {
        canvas.save(); canvas.translate(lane.x0, 0);
        drawLane(canvas, p, st, lane, rc);
        canvas.restore();
      }
      drawParticles(canvas, p, st.particles);
      canvas.restore();
      if (st.settings.lanes === 2) {
        for (const lane of st.lanes) {
          canvas.save(); canvas.translate(lane.x0, 0);
          drawLaneHeader(canvas, p, st, lane);
          drawBannerBB(canvas, p, lane, lane.width / 2, 250, 24);
          canvas.restore();
        }
        p.rect(canvas, BB_W / 2 - 1, 0, 2, BB_H, '#000000', 0.5);
        drawTimer(canvas, p, st);
      } else if (st.settings.local) {
        const lane = st.lanes[0];
        drawTurnScoreboard(canvas, p, st, 'p1', BB_H - 70);
        drawBannerBB(canvas, p, lane, BB_W / 2, BB_H * 0.35, 34);
        canvas.save(); canvas.translate(BB_W / 2, BB_H / 2); canvas.rotate(180, 0, 0); canvas.translate(-BB_W / 2, -BB_H / 2);
        drawTurnScoreboard(canvas, p, st, 'p2', BB_H - 70);
        drawBannerBB(canvas, p, lane, BB_W / 2, BB_H * 0.35, 34);
        canvas.restore();
      } else {
        drawTurnScoreboard(canvas, p, st, 'p1', 8, true);
        drawBannerBB(canvas, p, st.lanes[0], BB_W / 2, 250, 34);
      }
    },
    dispose() { p.dispose(); },
  };
}
