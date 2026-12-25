import { R, hole, poly, reg, rr } from './builders';
const C = 'sky';
/** Expert: floating platforms, elevated ramps, narrow bridges, multi-level routes and advanced moving obstacles. */
const isl = (x: number, y: number, w: number, h: number) => poly([[x + 14, y], [x + w - 14, y], [x + w, y + 14], [x + w, y + h - 14], [x + w - 14, y + h], [x + 14, y + h], [x, y + h - 14], [x, y + 14]], { walled: true });
export const SKY_ISLANDS = [
  hole(C, 1, 'Cloud Step', 3, 3, { start: { x: 150, y: 535 }, hole: { x: 150, y: 90 }, footprints: [isl(90, 440, 120, 130), R(135, 220, 30, 230, { walled: false, bridge: true }), isl(80, 40, 140, 190)], regions: [reg(rr(135, 220, 30, 230), 'wood')] }),
  hole(C, 2, 'First Leap', 3, 4, { start: { x: 150, y: 540 }, hole: { x: 150, y: 120 }, footprints: [isl(80, 400, 140, 170), isl(80, 40, 140, 170)], ramps: [{ x: 120, y: 370, w: 60, h: 34, dir: { x: 0, y: -1 }, launch: 0.5 }] }),
  hole(C, 3, 'Skywalk', 4, 4, { start: { x: 150, y: 535 }, hole: { x: 150, y: 100 }, holeLevel: 1, footprints: [R(80, 340, 140, 230), R(130, 150, 40, 130, { level: 1, walled: false }), R(90, 40, 120, 130, { level: 1, walled: false })], ramps: [{ x: 120, y: 260, w: 60, h: 90, dir: { x: 0, y: -1 }, rise: 16 }], regions: [reg(rr(130, 150, 40, 130), 'wood', 1)] }),
  hole(C, 4, 'Wind Tunnel', 4, 5, { start: { x: 150, y: 535 }, hole: { x: 150, y: 90 }, footprints: [isl(70, 40, 160, 530)], movers: [{ t: 'windmill', x: 150, y: 400, len: 58, blades: 2, speed: 1.7, phase: 0 }, { t: 'windmill', x: 150, y: 230, len: 58, blades: 2, speed: -1.7, phase: 0.8 }] }),
  hole(C, 5, 'Triple Hop', 5, 5, { start: { x: 150, y: 540 }, hole: { x: 150, y: 90 }, footprints: [isl(80, 440, 140, 130), isl(80, 250, 140, 120), isl(80, 40, 140, 130)], ramps: [{ x: 120, y: 410, w: 60, h: 30, dir: { x: 0, y: -1 }, launch: 0.5 }, { x: 120, y: 222, w: 60, h: 30, dir: { x: 0, y: -1 }, launch: 0.5 }], maxStrokes: 11 }),
  hole(C, 6, 'Zenith', 5, 5, { start: { x: 150, y: 540 }, hole: { x: 150, y: 90 }, holeLevel: 1, footprints: [R(70, 360, 160, 210), R(70, 40, 160, 220, { level: 1, walled: false })], ramps: [{ x: 120, y: 250, w: 60, h: 120, dir: { x: 0, y: -1 }, rise: 18 }], movers: [{ t: 'gate', x: 70, y: 450, w: 160, h: 6, period: 3, openFrac: 0.5, phase: 0 }], hazards: [], maxStrokes: 10 }),
];
