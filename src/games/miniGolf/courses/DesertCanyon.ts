import { R, cc, hole, reg, rr, poly } from './builders';
const C = 'desert';
/** Medium: canyon walls, sand traps, narrow passages, elevation changes and bank-shot opportunities. */
export const DESERT_CANYON = [
  hole(C, 1, 'Dry Wash', 3, 2, { start: { x: 110, y: 525 }, hole: { x: 205, y: 90 }, footprints: [R(60, 380, 130, 190), R(60, 260, 190, 130), R(150, 40, 100, 230)], regions: [reg(cc(110, 440, 26), 'sand'), reg(cc(200, 320, 26), 'sand')] }),
  hole(C, 2, 'Needle Pass', 4, 3, { start: { x: 80, y: 525 }, hole: { x: 220, y: 85 }, footprints: [R(60, 400, 64, 170), R(60, 380, 180, 64), R(180, 220, 64, 180), R(110, 200, 134, 64), R(110, 40, 64, 180), R(110, 40, 140, 64)] }),
  hole(C, 3, 'Mesa Climb', 3, 3, { start: { x: 150, y: 535 }, hole: { x: 100, y: 100 }, holeLevel: 1, footprints: [R(60, 320, 180, 250), R(60, 40, 180, 230, { level: 1 })], ramps: [{ x: 120, y: 250, w: 60, h: 80, dir: { x: 0, y: -1 }, rise: 14 }], slopes: [{ shape: rr(60, 40, 180, 230), ax: -25, ay: 0, level: 1 }], regions: [reg(rr(60, 40, 180, 230), 'stone', 1)] }),
  hole(C, 4, 'Cactus Garden', 3, 3, { start: { x: 150, y: 530 }, hole: { x: 150, y: 85 }, footprints: [R(40, 40, 220, 520)], regions: [reg(cc(80, 400, 40), 'sand'), reg(cc(220, 250, 40), 'sand')], movers: [{ t: 'block', x: 100, y: 380, w: 16, h: 16 }, { t: 'block', x: 190, y: 320, w: 16, h: 16 }, { t: 'block', x: 130, y: 250, w: 16, h: 16 }, { t: 'block', x: 80, y: 180, w: 16, h: 16 }, { t: 'block', x: 190, y: 150, w: 16, h: 16 }] }),
  hole(C, 5, 'Echo Canyon', 3, 3, { start: { x: 230, y: 530 }, hole: { x: 70, y: 90 }, footprints: [R(40, 40, 220, 520)], movers: [{ t: 'block', x: 40, y: 230, w: 150, h: 14 }, { t: 'block', x: 110, y: 400, w: 150, h: 14 }] }),
  hole(C, 6, 'Scorpion Pit', 4, 4, { start: { x: 150, y: 535 }, hole: { x: 150, y: 150 }, footprints: [poly([[50, 560], [250, 560], [250, 60], [50, 60]])], regions: [reg(cc(150, 150, 70), 'sand')], slopes: [{ shape: cc(150, 150, 70), ax: 0, ay: 28 }], movers: [{ t: 'bumper', x: 100, y: 330, r: 14 }, { t: 'bumper', x: 200, y: 330, r: 14 }] }),
];
