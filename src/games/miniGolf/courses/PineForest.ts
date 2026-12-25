import { R, cc, hole, reg, rr } from './builders';
const C = 'pine';
/** Easy: curved paths, rope bridges, small rocks and simple moving barriers. */
export const PINE_FOREST = [
  hole(C, 1, 'Pine Path', 3, 1, { start: { x: 150, y: 525 }, hole: { x: 225, y: 90 }, footprints: [R(90, 360, 120, 210), R(90, 250, 190, 130), R(170, 40, 110, 230)] }),
  hole(C, 2, 'Rope Bridge', 3, 2, { start: { x: 150, y: 525 }, hole: { x: 150, y: 90 }, footprints: [R(60, 440, 180, 130), R(130, 220, 40, 240, { bridge: true }), R(60, 40, 180, 190)], hazards: [{ kind: 'water', shape: rr(40, 220, 220, 220) }] }),
  hole(C, 3, 'Log Slalom', 3, 2, { start: { x: 150, y: 530 }, hole: { x: 150, y: 90 }, footprints: [R(60, 40, 180, 520)], movers: [{ t: 'block', x: 60, y: 410, w: 120, h: 12 }, { t: 'block', x: 120, y: 300, w: 120, h: 12 }, { t: 'block', x: 60, y: 190, w: 120, h: 12 }] }),
  hole(C, 4, 'Fern Hollow', 3, 2, { start: { x: 150, y: 530 }, hole: { x: 150, y: 90 }, footprints: [R(60, 40, 180, 520)], movers: [{ t: 'slider', a: { x: 100, y: 300 }, b: { x: 200, y: 300 }, w: 56, h: 10, period: 4, phase: 0 }] }),
  hole(C, 5, 'Boulder Bend', 3, 2, { start: { x: 110, y: 525 }, hole: { x: 215, y: 90 }, footprints: [R(60, 330, 110, 240), R(60, 200, 190, 150), R(150, 40, 110, 180)], regions: [reg(rr(60, 380, 110, 80), 'rough'), reg(cc(200, 260, 30), 'rough')], movers: [{ t: 'block', x: 80, y: 250, w: 20, h: 20 }] }),
  hole(C, 6, 'Pine Crown', 4, 3, { start: { x: 150, y: 530 }, hole: { x: 150, y: 85 }, footprints: [R(50, 40, 200, 520)], regions: [reg(cc(110, 380, 36), 'sand'), reg(cc(200, 230, 34), 'sand')], movers: [{ t: 'gate', x: 50, y: 300, w: 200, h: 8, period: 3.2, openFrac: 0.55, phase: 0 }, { t: 'block', x: 128, y: 160, w: 44, h: 14 }] }),
];
