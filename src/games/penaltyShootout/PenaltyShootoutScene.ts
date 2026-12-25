import type { SkCanvas } from '@shopify/react-native-skia';
import type { GameRenderer, RenderContext } from '../shared/core/GameTypes';
import { Painter } from '../shared/rendering/Painter';
import { drawParticles } from '../shared/rendering/ParticleRenderer';
import { PEN_H, PEN_W, WORLD } from './PenaltyShootoutConfig';
import { PROJECTION } from './PenaltyShootoutPhysics';
import { themeOf } from './PenaltyShootoutStadiums';
import type { PenaltyState } from './PenaltyShootoutTypes';
import { stadiumPicture } from './components/StadiumBackdrop';
import { drawBall } from './components/BallRenderer';
import { drawKeeper } from './components/KeeperRenderer';
import { drawGoalBack, drawGoalFrame, drawTargets } from './components/GoalRenderer';
import { drawBanner, drawHint, drawScoreboard, drawShooterGuide } from './components/PenaltyHud';

const TRAIL_LEN = 24;
const a = { x: 0, y: 0, scale: 0, depth: 0 };
const b = { x: 0, y: 0, scale: 0, depth: 0 };

function rotated(c: SkCanvas, fn: () => void): void {
  c.save(); c.translate(PEN_W / 2, PEN_H / 2); c.rotate(180, 0, 0); c.translate(-PEN_W / 2, -PEN_H / 2);
  fn();
  c.restore();
}

export function createPenaltyRenderer(): GameRenderer<PenaltyState> {
  const p = new Painter();
  return {
    draw(canvas: SkCanvas, s: Readonly<PenaltyState>, rc: RenderContext) {
      const st = s as PenaltyState;
      const q = rc.quality;
      st.particles.setLimit(q.maxParticles);
      const th = themeOf(st.settings.stadium);
      canvas.save();
      if (st.flip) { canvas.translate(PEN_W / 2, PEN_H / 2); canvas.rotate(180, 0, 0); canvas.translate(-PEN_W / 2, -PEN_H / 2); }
      if (st.shake > 0.01) canvas.translate(Math.sin(rc.time * 71) * st.shake * 3, Math.cos(rc.time * 63) * st.shake * 2);
      canvas.drawPicture(stadiumPicture(p, st.settings.stadium, q.decorations));
      if (th.snow && q.decorations) {
        for (let i = 0; i < 34; i++) p.circle(canvas, (i * 53 + Math.sin(rc.time * 0.8 + i) * 12) % PEN_W, ((i * 97 + rc.time * (22 + (i % 5) * 7)) % PEN_H), 1 + (i % 3) * 0.7, '#FFFFFF', 0.8);
      }
      drawGoalBack(canvas, p, th, st.bumps, q.decorations);
      if (st.targets.length) drawTargets(canvas, p, st.targets, rc.time);
      const ball = st.ball;
      const insideNet = ball.z > WORLD.goalZ - 0.05;
      const ballDesign = st.shooter === 'p1' ? st.settings.ball : st.settings.ballP2;
      if (insideNet) drawBall(canvas, p, ball, ballDesign, q.shadows, q.decorations);
      drawGoalFrame(canvas, p, th);
      drawKeeper(canvas, p, st.keeper, st.settings.keeper, q.shadows);
      // Trail.
      if (q.decorations && st.trailN > 2 && st.life.phase === 'flight') {
        let px = 0; let py = 0;
        for (let i = 0; i < st.trailN; i++) {
          const k = (st.trailHead - st.trailN + i + TRAIL_LEN * 2) % TRAIL_LEN;
          PROJECTION.project(st.trail[k * 3], st.trail[k * 3 + 1], st.trail[k * 3 + 2], a);
          if (i > 0) { const f = i / st.trailN; p.line(canvas, px, py, a.x, a.y, 1.5 + f * 3.5, '#FFFFFF', f * 0.4); }
          px = a.x; py = a.y;
        }
      }
      if (!insideNet) drawBall(canvas, p, ball, ballDesign, q.shadows, q.decorations);
      if (st.keeper.caught) { PROJECTION.project(ball.x, ball.y, ball.z, b); }
      drawParticles(canvas, p, st.particles);
      if (st.life.phase === 'prepare') drawShooterGuide(canvas, p, st, rc.time);
      canvas.restore();

      // ---- HUD (never rotated with the scene; each player gets an upright copy) ----
      if (st.settings.local) {
        drawScoreboard(canvas, p, st, 'p1', PEN_H - 70);
        drawHint(canvas, p, st, 'p1', PEN_H - 84);
        drawBanner(canvas, p, st, PEN_H * 0.7, 0.9);
        rotated(canvas, () => {
          drawScoreboard(canvas, p, st, 'p2', PEN_H - 70);
          drawHint(canvas, p, st, 'p2', PEN_H - 84);
          drawBanner(canvas, p, st, PEN_H * 0.7, 0.9);
        });
      } else {
        drawScoreboard(canvas, p, st, 'p1', 8, true);
        drawHint(canvas, p, st, 'p1', PEN_H - 40);
        drawBanner(canvas, p, st, PEN_H * 0.52);
      }
    },
    dispose() { p.dispose(); },
  };
}
