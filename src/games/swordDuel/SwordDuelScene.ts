import type { SkCanvas } from '@shopify/react-native-skia';
import type { GameRenderer, PlayerId, RenderContext } from '../shared/core/GameTypes';
import { Gfx } from '../shared/rendering/premium/Gfx';
import { drawMeter } from '../spinnerBattle/components/Meters';
import { Painter } from '../shared/rendering/Painter';
import { drawSparks } from '../shared/rendering/ParticleRenderer';
import { drawDuelFloor } from './components/DuelFloor';
import { drawFighter } from './components/Fighter';
import { SWORD_CHARACTERS } from './SwordDuelCharacters';
import type { SwordState } from './SwordDuelTypes';

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const lookOf = (id: string, player: PlayerId) => {
  const c = SWORD_CHARACTERS.find(x => x.id === id) ?? SWORD_CHARACTERS[0];
  return { armor: c.primary, accent: c.secondary, ring: player === 'p1' ? '#FF4D5E' : '#3D8BFF' };
};
const EFFECT_COLOR = { hit: '#FFE066', block: '#DDE8FF', perfect: '#9FE3FF', dodge: '#9FFFC8', clash: '#FFF2B0', guardBreak: '#FFD36B' } as const;

export function createSwordRenderer(): GameRenderer<SwordState> {
  const p = new Painter();
  const g = new Gfx();
  return {
    draw(canvas: SkCanvas, s: Readonly<SwordState>, rc: RenderContext) {
      const q = rc.quality;
      s.particles.setLimit(q.maxParticles);
      let shake = 0;
      for (const e of s.effects) if (e.kind === 'hit' || e.kind === 'guardBreak' || e.kind === 'clash') shake = Math.max(shake, (e.kind === 'guardBreak' ? 1 : 0.6) * Math.max(0, 1 - e.age / 0.14));
      canvas.save();
      if (shake > 0.02) canvas.translate(Math.sin(rc.time * 95) * shake * 3, Math.cos(rc.time * 83) * shake * 3);
      drawDuelFloor(canvas, p, g, s.settings.arena, rc);
      for (const id of ['p1', 'p2'] as readonly PlayerId[]) {
        const f = s.fighters[id];
        drawFighter(canvas, p, g, f, lerp(f.px, f.x, rc.alpha), lerp(f.py, f.y, rc.alpha), Math.hypot(f.x - f.px, f.y - f.py) * 60 / 100, lookOf(id === 'p1' ? s.settings.p1 : s.settings.p2, id), rc.time, s.winner === id, q);
      }
      for (const e of s.effects) {
        const t = e.age / 0.4; const col = EFFECT_COLOR[e.kind];
        if (q.gradients) g.glow(canvas, e.x, e.y, 16 + (e.kind === 'guardBreak' ? 30 : 14), col, 0.7 * (1 - t) * (1 - t));
        p.ring(canvas, e.x, e.y, 6 + t * (e.kind === 'guardBreak' ? 40 : 26), 3 * (1 - t) + 0.5, col, 0.9 * (1 - t));
        if (e.kind === 'hit' || e.kind === 'perfect' || e.kind === 'clash' || e.kind === 'block') for (let i = 0; i < 6; i++) { const a = e.angle + (i / 6) * Math.PI * 2 + 0.4; p.line(canvas, e.x + Math.cos(a) * (6 + t * 10), e.y + Math.sin(a) * (6 + t * 10), e.x + Math.cos(a) * (12 + t * 24), e.y + Math.sin(a) * (12 + t * 24), 2.5 * (1 - t) + 0.6, col, 0.95 * (1 - t)); }
        if (e.kind === 'perfect') p.text(canvas, 'PERFECT', e.x, e.y - 24 - t * 10, 12, col, 'center', 1 - t);
        if (e.kind === 'guardBreak') p.text(canvas, 'GUARD BREAK', e.x, e.y - 26 - t * 10, 12, col, 'center', 1 - t);
      }
      drawSparks(canvas, p, s.particles);
      canvas.restore();
      for (const id of ['p1', 'p2'] as readonly PlayerId[]) {
        const f = s.fighters[id];
        canvas.save();
        if (id === 'p2') canvas.rotate(180, rc.width / 2, rc.height / 2);
        // Player 1's meters sit under the floor, player 2's above it (turned to face them).
        drawMeter(canvas, p, g, 'health', 47, 436, 236, 12, f.health.fraction, f.health.fraction < 0.25 ? '#FF5A4D' : '#58D68D', rc.time, q.gradients);
        drawMeter(canvas, p, g, 'stamina', 47, 454, 236, 8, f.stamina.fraction, f.state === 'guardBreak' ? '#FF8A3D' : '#FFD84A', rc.time, q.gradients);
        drawMeter(canvas, p, g, 'guard', 47, 468, 236, 6, f.dodgeCd.progress, f.dodgeCd.ready ? '#7BE0A0' : '#8A93A6', rc.time, q.gradients, f.dodgeCd.ready);
        canvas.restore();
      }
      if (s.suddenDeath) p.text(canvas, 'SUDDEN DEATH · FIRST HIT WINS', rc.width / 2, 280 + 5, 13, '#FFFFFF', 'center', 0.55 + 0.3 * Math.sin(rc.time * 6));
    },
    dispose() { p.dispose(); g.dispose(); },
  };
}
