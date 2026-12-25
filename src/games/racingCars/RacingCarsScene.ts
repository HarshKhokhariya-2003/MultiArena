import type { SkCanvas } from '@shopify/react-native-skia';
import type { GameRenderer, RenderContext } from '../shared/core/GameTypes';
import { Painter } from '../shared/rendering/Painter';
import { drawParticles } from '../shared/rendering/ParticleRenderer';
import { Gfx } from '../shared/rendering/premium/Gfx';
import { sampleGhost } from '../shared/replay/GhostRecorder';
import { drawCar, drawCarTag } from './components/CarRenderer';
import { drawDriverHud, fmtTime } from './components/RacingHud';
import { drawMinimap } from './components/TrackMinimap';
import { viewFor } from './RacingCarsCamera';
import type { RacingState } from './RacingCarsTypes';
import { drawDecor, decorFor, trackPicture } from './track/TrackRenderer';

const GHOST = { x: 0, y: 0, heading: 0 };
const P1_COLOR = '#4DA3FF';
const P2_COLOR = '#FF6B6B';

export function createRacingRenderer(): GameRenderer<RacingState> {
  const p = new Painter();
  const g = new Gfx();
  return {
    draw(canvas: SkCanvas, s: Readonly<RacingState>, rc: RenderContext) {
      const q = rc.quality;
      const st = s as RacingState;
      const cam = st.camera;
      const VIEW = viewFor(st.settings.local);
      st.particles.setLimit(q.maxParticles);
      p.rect(canvas, 0, 0, rc.width, rc.height, st.settings.track.theme.ground);

      // ---- world, clipped to the window between the control bands ----
      canvas.save();
      canvas.clipRect({ x: VIEW.x, y: VIEW.y, width: VIEW.w, height: VIEW.h }, 1, false);
      canvas.translate(VIEW.x + VIEW.w / 2, VIEW.y + VIEW.h / 2);
      canvas.scale(cam.zoom, cam.zoom);
      canvas.translate(-cam.x, -cam.y);
      const hw = VIEW.w / 2 / cam.zoom;
      const hh = VIEW.h / 2 / cam.zoom;
      canvas.drawPicture(trackPicture(p, st.track));
      // Tyre marks.
      if (q.decorations) for (const m of st.marks) { const a = Math.max(0, 0.5 - m.age * 0.03); if (a > 0.02) p.line(canvas, m.x1, m.y1, m.x2, m.y2, 2.2, '#1B1B22', a); }
      // Ghost of the personal best lap (time trial only).
      if (st.ghost && st.settings.effectiveMode === 'trial' && sampleGhost(st.ghost, st.clock + st.cars.p1.penalty - st.lapStartClock, GHOST)) {
        canvas.save(); canvas.translate(GHOST.x, GHOST.y); canvas.rotate((GHOST.heading * 180) / Math.PI, 0, 0);
        p.roundRect(canvas, -15, -8, 30, 16, 5, '#FFFFFF', 0.28);
        canvas.restore();
      }
      const c1 = st.cars.p1; const c2 = st.cars.p2;
      for (const car of [c1, c2]) if (car.active) drawCar(canvas, p, g, car, rc.time, q.decorations, car.flash > 0 && car.penalty > 0 && car.flash > 0.5);
      drawParticles(canvas, p, st.particles);
      if (st.settings.camera === 'shared' || !st.settings.local) { drawCarTag(canvas, p, c1, P1_COLOR, st.settings.local ? 'P1' : 'YOU'); }
      if (c2.active && (st.settings.camera === 'shared')) drawCarTag(canvas, p, c2, P2_COLOR, st.settings.local ? 'P2' : 'CPU');
      if (q.decorations) drawDecor(canvas, p, decorFor(st.track), cam.x - hw, cam.y - hh, cam.x + hw, cam.y + hh, rc.time, st.settings.track.theme);
      canvas.restore();

      // ---- HUD ----
      const local = st.settings.local;
      const showPos = st.settings.effectiveMode !== 'trial';
      drawDriverHud(canvas, p, g, st, c1, rc.height - 154, P1_COLOR, showPos, rc.time, q.gradients);
      if (c2.active && local) {
        canvas.save(); canvas.translate(rc.width / 2, rc.height / 2); canvas.rotate(180, 0, 0); canvas.translate(-rc.width / 2, -rc.height / 2);
        drawDriverHud(canvas, p, g, st, c2, rc.height - 154, P2_COLOR, true, rc.time, q.gradients);
        canvas.restore();
      } else if (c2.active) {
        p.text(canvas, `CPU ${c2.position === 1 ? '1st' : '2nd'} · Lap ${Math.min(st.settings.laps, c2.laps.laps + 1)}/${st.settings.laps}`, 16, VIEW.y + 18, 11, '#FFFFFF', 'left', 0.9);
      }
      // Minimap sits at the right of the view; in local play it is mirrored copy-free in the middle strip.
      drawMinimap(canvas, p, st, rc.width - 78, VIEW.y + 6, 72, 72, P1_COLOR, P2_COLOR);
      if (st.recordBest !== null && st.settings.effectiveMode === 'trial') p.text(canvas, `Record ${fmtTime(st.recordBest / 1000)}`, 16, VIEW.y + 18, 11, '#FFD84A', 'left', 0.95);

      // ---- banners ----
      if (st.banner) {
        const a = Math.min(1, st.banner.t * 2);
        p.text(canvas, st.banner.text, rc.width / 2, VIEW.y + VIEW.h / 2 - 90, 20, st.banner.color, 'center', a);
      }
      if (st.resolution && st.winner) p.text(canvas, st.winner === 'p1' ? 'Player 1 wins' : st.settings.local ? 'Player 2 wins' : 'CPU wins', rc.width / 2, VIEW.y + VIEW.h / 2, 24, '#FFD84A', 'center');
    },
    dispose() { p.dispose(); g.dispose(); },
  };
}
