import type { SkCanvas } from '@shopify/react-native-skia';
import type { Painter } from '../../shared/rendering/Painter';
import type { Gfx } from '../../shared/rendering/premium/Gfx';
import { drawMeter } from '../../spinnerBattle/components/Meters';
import { PHYS } from '../RacingCarsConfig';
import type { CarUnit, RacingState } from '../RacingCarsTypes';

export const fmtTime = (t: number): string => {
  if (!Number.isFinite(t) || t < 0) return '--:--.--';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`;
};
const ordinal = (n: number): string => (n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`);

/**
 * Dashboard for one driver in a 360 wide strip whose top edge is `y`: a glass plate with the race position, lap, times,
 * a nitro meter and a speed read-out with a rev bar. In local play player 2's copy is drawn rotated by the scene.
 */
export function drawDriverHud(c: SkCanvas, p: Painter, g: Gfx, s: RacingState, car: CarUnit, y: number, accent: string, showPosition: boolean, time: number, grad: boolean): void {
  const total = s.settings.laps;
  const lap = Math.min(total, car.laps.laps + 1);
  const kmh = Math.round(car.speed * PHYS.kmh);
  p.roundRect(c, 8, y - 4, 344, 58, 14, '#05070C', 0.62);
  p.roundRectOutline(c, 8, y - 4, 344, 58, 14, 1.2, '#FFFFFF', 0.12);
  p.roundRect(c, 8, y - 4, 5, 58, 2.5, accent, 0.95);
  if (showPosition) {
    p.text(c, ordinal(car.position), 22, y + 28, 28, accent, 'left');
  } else p.text(c, 'TRIAL', 22, y + 26, 20, accent, 'left');
  p.text(c, `LAP ${lap}/${total}`, 92, y + 14, 12, '#FFFFFF', 'left', 0.95);
  const now = car.laps.finished ? car.laps.finishTime : s.clock + car.penalty;
  p.text(c, fmtTime(now), 92, y + 32, 15, '#FFFFFF', 'left');
  const best = car.laps.bestLap;
  p.text(c, `BEST ${best > 0 ? fmtTime(best) : '--'}`, 92, y + 47, 10, '#C9D1E3', 'left', 0.9);
  if (car.penalty > 0) p.text(c, `+${car.penalty.toFixed(0)}s`, 188, y + 14, 12, '#FFC93C', 'left');
  drawMeter(c, p, g, 'charge', 176, y + 22, 100, 10, car.nitro.fraction, car.nitroActive ? '#FFFFFF' : '#3DD6FF', time, grad, car.nitro.fraction > 0.98);
  drawMeter(c, p, g, 'boost', 176, y + 38, 100, 6, Math.min(1, kmh / 260), kmh > 200 ? '#FF8A3D' : '#7BE0A0', time, grad);
  p.text(c, `${kmh}`, 314, y + 30, 26, '#FFFFFF', 'center');
  p.text(c, 'KM/H', 314, y + 45, 9, '#C9D1E3', 'center', 0.9);
}
