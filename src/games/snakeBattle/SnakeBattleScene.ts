import type { SkCanvas } from '@shopify/react-native-skia';
import type { GameRenderer, PlayerId, RenderContext } from '../shared/core/GameTypes';
import { Gfx } from '../shared/rendering/premium/Gfx';
import { drawMeter } from '../spinnerBattle/components/Meters';
import { Painter } from '../shared/rendering/Painter';
import { drawSparks } from '../shared/rendering/ParticleRenderer';
import { drawSnakeArena } from './components/SnakeArena';
import { drawFood, drawPower, drawSlowField, powerGlyph } from './components/FoodRenderer';
import { drawSnake, SnakeDrawKit } from './components/SnakeRenderer';
import { FIELD, FIELD_CX, FIELD_CY } from './SnakeBattleArenas';
import { segmentsOf } from './SnakeBattleMovement';
import { POWER_COLOR } from './SnakeBattlePowerUps';
import type { PowerKind } from './SnakeBattleConfig';
import type { SnakeState, SnakeUnit } from './SnakeBattleTypes';

const HUD_Y = FIELD.bottom + 18;

function drawHud(canvas: SkCanvas, p: Painter, g: Gfx, s: SnakeState, u: SnakeUnit, accent: string, time: number, grad: boolean): void {
  const x = FIELD.left;
  const w = FIELD.right - FIELD.left;
  const segs = segmentsOf(u.length);
  // length badge
  p.roundRect(canvas, x, HUD_Y - 2, 46, 20, 10, '#05070C', 0.8);
  p.text(canvas, String(segs), x + 28, HUD_Y + 13, 13, '#FFFFFF', 'center');
  for (let i = 0; i < 3; i++) p.circle(canvas, x + 9 + i * 4, HUD_Y + 8, 1.8, accent, 0.9 - i * 0.2);
  drawMeter(canvas, p, g, 'boost', x + 54, HUD_Y + 2, w - 54, 12, u.energy.fraction, u.boosting ? '#FFFFFF' : accent, time, grad, u.energy.fraction > 0.98);
  // Active effects as icon chips with a remaining-time fill; no text, so nothing can overlap.
  let cx = x;
  const chip = (kind: PowerKind, left: number): void => {
    p.roundRect(canvas, cx, HUD_Y + 24, 34, 18, 9, '#05070C', 0.82);
    p.roundRect(canvas, cx + 1.5, HUD_Y + 25.5, Math.max(4, 31 * Math.min(1, left)), 15, 7.5, POWER_COLOR[kind], 0.35);
    powerGlyph(canvas, p, kind, cx + 11, HUD_Y + 33, 4.6, POWER_COLOR[kind]);
    cx += 40;
  };
  const e = u.effects;
  if (e.speed > 0) chip('speed', e.speed / 6);
  if (e.shield > 0) chip('shield', e.shield / 14);
  if (e.magnet > 0) chip('magnet', e.magnet / 7);
  if (e.double > 0) chip('double', e.double / 8);
  if (!u.alive && s.settings.mode === 'score' && !s.resolution) p.text(canvas, `Respawn ${Math.max(0, Math.ceil(u.respawnT))}`, x + w, HUD_Y + 38, 12, '#FFE07A', 'center', 0.95);
}

export function createSnakeRenderer(): GameRenderer<SnakeState> {
  const p = new Painter();
  const g = new Gfx();
  const kits: Record<PlayerId, SnakeDrawKit> = { p1: new SnakeDrawKit(), p2: new SnakeDrawKit() };
  return {
    draw(canvas: SkCanvas, s: Readonly<SnakeState>, rc: RenderContext) {
      const q = rc.quality;
      s.particles.setLimit(q.maxParticles);
      drawSnakeArena(canvas, p, g, s.settings.arena, rc);
      if (s.field.active) drawSlowField(canvas, p, g, s.field, rc.time);
      for (const f of s.food) if (f.active) drawFood(canvas, p, g, f, rc.time, q);
      for (const it of s.powers) if (it.active) drawPower(canvas, p, g, it, rc.time, q);
      for (const id of ['p1', 'p2'] as const) {
        const u = s.units[id];
        drawSnake(canvas, p, kits[id], u, s.settings[id], rc.time, q);
        if (s.winner === id && q.decorations) p.ring(canvas, u.x, u.y, 14 + 4 * Math.sin(rc.time * 8), 2.5, '#FFD84A', 0.9);
      }
      drawSparks(canvas, p, s.particles);
      for (const pop of s.pops) p.text(canvas, pop.text, pop.x, pop.y - pop.age * 22, 12, pop.color, 'center', 1 - pop.age / 0.9);

      // HUD: player 1 below the arena, player 2 above it, turned to face the person on that side in local play.
      drawHud(canvas, p, g, s as SnakeState, s.units.p1, s.settings.p1.glow, rc.time, q.gradients);
      canvas.save();
      if (s.settings.local) { canvas.translate(2 * FIELD_CX, 2 * FIELD_CY); canvas.rotate(180, 0, 0); } else { canvas.translate(0, -(HUD_Y - (FIELD.top - 62))); }
      drawHud(canvas, p, g, s as SnakeState, s.units.p2, s.settings.p2.glow, rc.time, q.gradients);
      canvas.restore();
    },
    dispose() { p.dispose(); g.dispose(); kits.p1.dispose(); kits.p2.dispose(); },
  };
}
