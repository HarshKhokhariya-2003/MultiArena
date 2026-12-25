import type { SkCanvas } from '@shopify/react-native-skia';
import type { GameRenderer, PlayerId, RenderContext } from '../shared/core/GameTypes';
import { drawParticles } from '../shared/rendering/ParticleRenderer';
import { Painter } from '../shared/rendering/Painter';
import { Gfx } from '../shared/rendering/premium/Gfx';
import { drawBall, drawTrail } from './components/Ball';
import { drawPingPongArena } from './components/PingPongArena';
import { drawPaddle } from './components/Paddle';
import { ARENA } from './PingPongGeometry';
import { getPingPongTheme } from './PingPongThemes';
import type { PingPongState } from './PingPongTypes';

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export function createPingPongRenderer(): GameRenderer<PingPongState> {
  const p = new Painter();
  const g = new Gfx();
  return {
    draw(canvas: SkCanvas, s: Readonly<PingPongState>, rc: RenderContext) {
      const q = rc.quality;
      const theme = getPingPongTheme(s.settings.theme);
      s.particles.setLimit(q.maxParticles);
      drawPingPongArena(canvas, p, g, theme, rc, theme.p1, theme.p2);

      const params = s.settings.physics;
      const ball = s.ball;
      const bx = lerp(ball.prevPosition.x, ball.position.x, rc.alpha);
      const by = lerp(ball.prevPosition.y, ball.position.y, rc.alpha);

      if (s.phase !== 'scored') {
        const speed01 = Math.min(1, Math.hypot(ball.position.x - ball.prevPosition.x, ball.position.y - ball.prevPosition.y) / 9);
        if (q.decorations && s.phase === 'live') drawTrail(canvas, p, s.trail, s.trailHead, params.ballRadius, theme.ball, speed01);
        drawBall(canvas, p, g, bx, by, params.ballRadius, s.ballAngle, theme.ball, theme.ballOutline, q);
      }

      for (const id of ['p1', 'p2'] as readonly PlayerId[]) {
        const pad = s.paddles[id].body;
        drawPaddle(canvas, p, g, lerp(pad.prevPosition.x, pad.position.x, rc.alpha), pad.position.y, params, id === 'p1' ? theme.p1 : theme.p2, theme.glow, s.paddles[id].touching ? 1 : 0, q, id === 'p2');
      }

      for (const r of s.rings) {
        const t = r.age / 0.35;
        p.ring(canvas, r.x, r.y, 10 + t * 26 * r.strength, 4 * (1 - t) + 0.5, '#FFFFFF', 0.9 * (1 - t));
      }
      drawParticles(canvas, p, s.particles);

      // Serve countdown over the centre while the ball waits.
      if (s.phase === 'serve') {
        const n = Math.ceil(s.phaseTimer / 0.5);
        if (n >= 1 && n <= 2) p.text(canvas, String(n), ARENA.x + ARENA.width / 2, ARENA.y + ARENA.height / 2 - 40, 58, theme.ink, 'center', 0.85);
      }
      // Scoring flash: a coloured bar across the scorer's opponent end.
      if (s.flash.player && s.flash.t > 0) {
        const a = Math.min(1, s.flash.t / 0.9);
        const atTop = s.flash.player === 'p1';
        p.roundRect(canvas, ARENA.x + 4, atTop ? ARENA.y + 4 : ARENA.y + ARENA.height - 38, ARENA.width - 8, 34, 14, s.flash.player === 'p1' ? theme.p1 : theme.p2, 0.5 * a);
        p.text(canvas, '+1', ARENA.x + ARENA.width / 2, ARENA.y + ARENA.height / 2 + (atTop ? -90 : 110), 40, s.flash.player === 'p1' ? theme.p1 : theme.p2, 'center', a);
      }
    },
    dispose() { p.dispose(); g.dispose(); },
  };
}

