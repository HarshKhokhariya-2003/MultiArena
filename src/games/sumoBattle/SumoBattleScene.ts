import type { SkCanvas } from '@shopify/react-native-skia';
import type { GameRenderer, PlayerId, RenderContext } from '../shared/core/GameTypes';
import { Gfx } from '../shared/rendering/premium/Gfx';
import { drawMeter } from '../spinnerBattle/components/Meters';
import { Painter } from '../shared/rendering/Painter';
import { drawSparks } from '../shared/rendering/ParticleRenderer';
import { drawSumoRing } from './components/SumoRing';
import { drawWrestler } from './components/Wrestler';
import { SUMO_CHARACTERS } from './SumoBattleCharacters';
import { SUMO_BALANCE as B } from './SumoBattleConfig';
import type { SumoState } from './SumoBattleTypes';

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const lookOf = (id: string, player: PlayerId) => {
  const c = SUMO_CHARACTERS.find(x => x.id === id) ?? SUMO_CHARACTERS[0];
  return { skin: c.primary, mawashi: c.secondary, ring: player === 'p1' ? '#FF4D5E' : '#3D8BFF' };
};

export function createSumoRenderer(): GameRenderer<SumoState> {
  const p = new Painter();
  const g = new Gfx();
  return {
    draw(canvas: SkCanvas, s: Readonly<SumoState>, rc: RenderContext) {
      const q = rc.quality;
      s.particles.setLimit(q.maxParticles);
      let shake = 0;
      for (const im of s.impacts) shake = Math.max(shake, im.strength * Math.max(0, 1 - im.age / 0.16));
      canvas.save();
      if (shake > 0.02) canvas.translate(Math.sin(rc.time * 95) * shake * 3.4, Math.cos(rc.time * 83) * shake * 3.4);
      drawSumoRing(canvas, p, g, s.settings.arena, s.radius, B.ringRadius, rc);
      for (const id of ['p1', 'p2'] as readonly PlayerId[]) {
        const u = s.units[id]; const b = u.body;
        const x = lerp(b.prevPosition.x, b.position.x, rc.alpha);
        const y = lerp(b.prevPosition.y, b.position.y, rc.alpha);
        const fall = u.falling ? Math.max(0, 1 - u.fallT / 0.8) : 1;
        const win = s.winner === id;
        const bob = win ? Math.abs(Math.sin(rc.time * 7)) * 5 : 0;
        if (win && q.decorations) { g.glow(canvas, x, y - bob, u.spec.radius * 2.6, '#FFD84A', 0.4); p.ring(canvas, x, y - bob, u.spec.radius + 9, 3, '#FFD84A', 0.9); }
        drawWrestler(canvas, p, g, x, y - bob, u.spec.radius, u.face, u.action, lookOf(id === 'p1' ? s.settings.p1 : s.settings.p2, id), u.stride, rc.time, fall, q);
      }
      for (const im of s.impacts) {
        const t = im.age / 0.35;
        if (q.gradients) g.glow(canvas, im.x, im.y, 14 + 26 * im.strength, '#FFF1C2', 0.7 * (1 - t) * (1 - t));
        p.ring(canvas, im.x, im.y, 8 + t * 30 * (0.6 + im.strength), 3 * (1 - t) + 0.5, '#FFFFFF', 0.85 * (1 - t));
      }
      drawSparks(canvas, p, s.particles);
      canvas.restore();
      for (const id of ['p1', 'p2'] as readonly PlayerId[]) {
        const u = s.units[id];
        canvas.save();
        if (id === 'p2') canvas.rotate(180, rc.width / 2, rc.height / 2);
        const winded = u.action === 'winded';
        drawMeter(canvas, p, g, 'stamina', 47, 464, 236, 12, u.stamina.fraction, winded ? '#FF6B3D' : id === 'p1' ? '#FF7A8A' : '#6FB2FF', rc.time, q.gradients);
        drawMeter(canvas, p, g, 'charge', 47, 484, 236, 8, u.chargeCd.progress, u.chargeCd.ready ? '#FFE14D' : '#8A93A6', rc.time, q.gradients, u.chargeCd.ready);
        canvas.restore();
      }
      if (s.suddenDeath) p.text(canvas, 'SUDDEN DEATH', rc.width / 2, 285, 16, '#FFFFFF', 'center', 0.45 + 0.3 * Math.sin(rc.time * 6));
    },
    dispose() { p.dispose(); g.dispose(); },
  };
}
