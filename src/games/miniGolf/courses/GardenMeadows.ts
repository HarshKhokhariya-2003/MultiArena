import { R, cc, hole, reg, rr } from './builders';
const C = 'garden';
/** Beginner: straight paths, simple curves, gentle slopes. Teaches aiming and power. */
export const GARDEN_MEADOWS = [
  hole(C, 1, 'First Putt', 2, 1, { start: { x: 150, y: 520 }, hole: { x: 150, y: 90 }, footprints: [R(100, 40, 100, 520)] }),
  hole(C, 2, 'Gentle Bend', 3, 1, { start: { x: 110, y: 520 }, hole: { x: 235, y: 90 }, footprints: [R(60, 300, 100, 260), R(60, 40, 200, 130), R(60, 150, 100, 170)] }),
  hole(C, 3, 'Wide Lawn', 3, 1, { start: { x: 80, y: 520 }, hole: { x: 220, y: 100 }, footprints: [R(40, 40, 220, 520)], slopes: [{ shape: rr(40, 200, 220, 200), ax: 22, ay: 0 }], regions: [reg(rr(40, 40, 220, 60), 'fast')] }),
  hole(C, 4, 'Flower Box', 3, 2, { start: { x: 150, y: 530 }, hole: { x: 150, y: 90 }, footprints: [R(50, 40, 200, 520)], movers: [{ t: 'block', x: 105, y: 280, w: 90, h: 16 }] }),
  hole(C, 5, 'Hedge Loop', 3, 2, { start: { x: 215, y: 525 }, hole: { x: 215, y: 90 }, footprints: [R(50, 420, 210, 140), R(50, 180, 100, 260), R(50, 40, 210, 150)], movers: [{ t: 'bumper', x: 110, y: 120, r: 14 }] }),
  hole(C, 6, 'Meadow Finale', 3, 2, { start: { x: 150, y: 530 }, hole: { x: 150, y: 80 }, footprints: [R(40, 40, 220, 520)], regions: [reg(cc(95, 330, 40), 'sand'), reg(cc(215, 200, 32), 'rough')], movers: [{ t: 'bumper', x: 150, y: 250, r: 13 }, { t: 'bumper', x: 200, y: 340, r: 13 }] }),
];
