import type { SkCanvas } from '@shopify/react-native-skia';
import type { GameRenderer, PlayerId, RenderContext } from '../shared/core/GameTypes';
import { Painter } from '../shared/rendering/Painter';
import { drawSparks } from '../shared/rendering/ParticleRenderer';
import { Gfx } from '../shared/rendering/premium/Gfx';
import { drawMeter } from './components/Meters';
import { drawSpinner, BLADES } from './components/Spinner';
import { drawSpinnerArena } from './components/SpinnerArena';
import { SPINNER_CHARACTERS } from './SpinnerBattleCharacters';
import { SPINNER_BALANCE } from './SpinnerBattleConfig';
import type { SpinnerState } from './SpinnerBattleTypes';

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const lookOf = (id: string) => {
  const c = SPINNER_CHARACTERS.find(x => x.id === id) ?? SPINNER_CHARACTERS[0];
  return { primary: c.primary, secondary: c.secondary, blades: BLADES[c.id] ?? 4 };
};

export function createSpinnerRenderer(): GameRenderer<SpinnerState> {
  const p = new Painter();
  const g = new Gfx();
  return {
    draw(canvas: SkCanvas, s: Readonly<SpinnerState>, rc: RenderContext) {
      const q = rc.quality;
      s.particles.setLimit(q.maxParticles);
      const arena = s.settings.arena;
      // Impact shake: derived from the live shock rings (render-only, so it can never change a result).
      let shake = 0;
      for (const r of s.rings) shake = Math.max(shake, r.strength * Math.max(0, 1 - r.age / 0.16));
      canvas.save();
      if (shake > 0.02) canvas.translate(Math.sin(rc.time * 95) * shake * 3.2, Math.cos(rc.time * 83) * shake * 3.2);
      drawSpinnerArena(canvas, p, g, arena, s.radius, SPINNER_BALANCE.arenaRadius, rc);

      for (const id of ['p1', 'p2'] as readonly PlayerId[]) {
        const u = s.units[id];
        const b = u.body;
        const x = lerp(b.prevPosition.x, b.position.x, rc.alpha);
        const y = lerp(b.prevPosition.y, b.position.y, rc.alpha);
        const fall = u.falling ? Math.max(0, 1 - u.fallT / 0.8) : 1;
        const look = lookOf(id === 'p1' ? s.settings.p1 : s.settings.p2);
        const player = id;
        const win = s.winner === player;
        if (win && q.decorations) p.ring(canvas, x, y, u.spec.radius + 8 + 3 * Math.sin(rc.time * 8), 3, '#FFD84A', 0.9);
        drawSpinner(canvas, p, g, x, y, u.spec.radius, u.spin, look, id === 'p1' ? '#FF4D5E' : '#3D8BFF', u.energy.fraction, Math.min(1, u.boostActive / SPINNER_BALANCE.boostWindow), fall, b.velocity.x, b.velocity.y, rc.time, q);
      }
      for (const r of s.rings) {
        const t = r.age / 0.4;
        if (q.gradients) g.glow(canvas, r.x, r.y, 12 + 26 * r.strength, '#FFE9A8', 0.7 * (1 - t) * (1 - t));
        p.ring(canvas, r.x, r.y, 10 + t * 34 * (0.5 + r.strength), 3 * (1 - t) + 0.5, '#FFFFFF', 0.8 * (1 - t));
      }
      drawSparks(canvas, p, s.particles);
      canvas.restore();

      // Meters: player 1 below the platform, player 2 above it (turned to face them).
      for (const id of ['p1', 'p2'] as readonly PlayerId[]) {
        const u = s.units[id];
        const color = id === 'p1' ? '#FF5A6A' : '#4C9BFF';
        canvas.save();
        if (id === 'p2') canvas.rotate(180, rc.width / 2, rc.height / 2);
        const y = 452;
        drawMeter(canvas, p, g, 'spin', 47, y, 236, 12, u.energy.fraction, u.energy.value < SPINNER_BALANCE.lowEnergy ? '#FF8A3D' : color, rc.time, q.gradients);
        drawMeter(canvas, p, g, 'boost', 47, y + 20, 236, 8, u.boostCd.progress, u.boostCd.ready ? '#FFE14D' : '#8A93A6', rc.time, q.gradients, u.boostCd.ready);
        canvas.restore();
      }
      if (s.suddenDeath) p.text(canvas, 'SUDDEN DEATH', rc.width / 2, 280 + 5, 16, '#FFFFFF', 'center', 0.45 + 0.3 * Math.sin(rc.time * 6));
    },
    dispose() { p.dispose(); g.dispose(); },
  };
}
