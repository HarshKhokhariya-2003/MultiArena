import type { SkCanvas } from '@shopify/react-native-skia';
import type { GameRenderer, PlayerId, RenderContext } from '../shared/core/GameTypes';
import { drawSparks } from '../shared/rendering/ParticleRenderer';
import { Gfx } from '../shared/rendering/premium/Gfx';
import { Painter } from '../shared/rendering/Painter';
import { drawAirHockeyArena } from './components/AirHockeyArena';
import { drawGoal } from './components/Goal';
import { drawPuck, drawPuckTrail } from './components/Puck';
import { drawStriker } from './components/Striker';
import { CENTER_X, MID_Y } from './AirHockeyGeometry';
import { getAirHockeyTheme } from './AirHockeyThemes';
import type { AirHockeyState } from './AirHockeyTypes';

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export function createAirHockeyRenderer(): GameRenderer<AirHockeyState> {
  const p = new Painter();
  const g = new Gfx();
  return {
    draw(canvas: SkCanvas, s: Readonly<AirHockeyState>, rc: RenderContext) {
      const q = rc.quality;
      const theme = getAirHockeyTheme(s.settings.theme);
      const params = s.settings.physics;
      s.particles.setLimit(q.maxParticles);
      drawAirHockeyArena(canvas, p, g, theme, params, rc);

      const topLit = s.goalLight.player === 'p1' ? Math.min(1, s.goalLight.t) : 0;
      const bottomLit = s.goalLight.player === 'p2' ? Math.min(1, s.goalLight.t) : 0;
      drawGoal(canvas, p, g, theme, params, true, topLit, theme.p2, q);
      drawGoal(canvas, p, g, theme, params, false, bottomLit, theme.p1, q);

      const puck = s.puck;
      const px = lerp(puck.prevPosition.x, puck.position.x, rc.alpha);
      const py = lerp(puck.prevPosition.y, puck.position.y, rc.alpha);
      if (s.phase !== 'scored') {
        const speed01 = Math.min(1, Math.hypot(puck.position.x - puck.prevPosition.x, puck.position.y - puck.prevPosition.y) / 11);
        if (q.decorations && s.phase === 'live') drawPuckTrail(canvas, p, s.trail, s.trailHead, params.puckRadius, theme.puckRim, speed01);
        drawPuck(canvas, p, g, px, py, params.puckRadius, theme.puck, theme.puckRim, theme.glow, q);
      }
      for (const id of ['p1', 'p2'] as readonly PlayerId[]) {
        const st = s.strikers[id];
        const b = st.body;
        drawStriker(canvas, p, g, lerp(b.prevPosition.x, b.position.x, rc.alpha), lerp(b.prevPosition.y, b.position.y, rc.alpha), params.strikerRadius, id === 'p1' ? theme.p1 : theme.p2, theme.glow, st.touching, q);
      }
      for (const r of s.rings) {
        const t = r.age / 0.35;
        if (q.gradients) g.glow(canvas, r.x, r.y, 12 + 22 * r.strength, theme.puckRim, 0.6 * (1 - t) * (1 - t));
        p.ring(canvas, r.x, r.y, 8 + t * 28 * r.strength, 3 * (1 - t) + 0.5, theme.puckRim, 0.85 * (1 - t));
      }
      drawSparks(canvas, p, s.particles);

      if (s.phase === 'serve' && s.pointIndex > 0) {
        const n = Math.ceil(s.phaseTimer / 0.5);
        if (n >= 1 && n <= 2) p.text(canvas, String(n), CENTER_X, MID_Y + 20, 60, theme.line, 'center', 0.9);
      }
      if (s.goalLight.player && s.goalLight.t > 0) {
        const a = Math.min(1, s.goalLight.t);
        const gc = s.goalLight.player === 'p1' ? theme.p1 : theme.p2;
        if (q.gradients) g.glow(canvas, CENTER_X, MID_Y, 120, gc, 0.35 * a);
        p.text(canvas, 'GOAL!', CENTER_X + 2, MID_Y + 22, 50, '#000000', 'center', 0.5 * a);
        p.text(canvas, 'GOAL!', CENTER_X, MID_Y + 18, 50, gc, 'center', a);
      }
    },
    dispose() { p.dispose(); g.dispose(); },
  };
}
