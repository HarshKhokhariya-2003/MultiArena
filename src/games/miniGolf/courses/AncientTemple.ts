import { R, hole, reg, rr } from './builders';
const C = 'temple';
/** Hard: stone structures, moving gates, narrow passages, ramps and rotating obstacles. */
const stone = (x: number, y: number, w: number, h: number, l?: 0 | 1) => reg(rr(x, y, w, h), 'stone', l);
export const ANCIENT_TEMPLE = [
  hole(C, 1, 'Gate of Dawn', 3, 3, { start: { x: 150, y: 530 }, hole: { x: 150, y: 90 }, footprints: [R(80, 40, 140, 520)], regions: [stone(80, 40, 140, 520)], movers: [{ t: 'gate', x: 80, y: 300, w: 140, h: 8, period: 3, openFrac: 0.5, phase: 0 }] }),
  hole(C, 2, 'Twin Sentinels', 4, 4, { start: { x: 150, y: 530 }, hole: { x: 150, y: 90 }, footprints: [R(80, 40, 140, 520)], regions: [stone(80, 40, 140, 520)], movers: [{ t: 'gate', x: 80, y: 390, w: 140, h: 8, period: 3, openFrac: 0.5, phase: 0 }, { t: 'gate', x: 80, y: 220, w: 140, h: 8, period: 3, openFrac: 0.5, phase: 0.5 }] }),
  hole(C, 3, 'Sun Wheel', 3, 4, { start: { x: 150, y: 535 }, hole: { x: 150, y: 90 }, footprints: [R(40, 40, 220, 520)], regions: [stone(40, 40, 220, 520)], movers: [{ t: 'windmill', x: 150, y: 300, len: 80, blades: 4, speed: 1.3, phase: 0 }] }),
  hole(C, 4, 'Serpent Stair', 4, 4, { start: { x: 150, y: 535 }, hole: { x: 210, y: 100 }, holeLevel: 1, footprints: [R(70, 330, 160, 240), R(70, 40, 160, 220, { level: 1 })], ramps: [{ x: 120, y: 250, w: 60, h: 90, dir: { x: 0, y: -1 }, rise: 16 }], regions: [stone(70, 330, 160, 240), stone(70, 40, 160, 220, 1)], movers: [{ t: 'gate', x: 120, y: 420, w: 60, h: 8, period: 2.4, openFrac: 0.55, phase: 0 }] }),
  hole(C, 5, 'Pillar Hall', 4, 4, { start: { x: 150, y: 535 }, hole: { x: 150, y: 90 }, footprints: [R(40, 40, 220, 520)], regions: [stone(40, 40, 220, 520)], movers: [{ t: 'block', x: 80, y: 400, w: 22, h: 22 }, { t: 'block', x: 200, y: 400, w: 22, h: 22 }, { t: 'block', x: 140, y: 320, w: 22, h: 22 }, { t: 'slider', a: { x: 90, y: 220 }, b: { x: 210, y: 220 }, w: 50, h: 10, period: 3, phase: 0 }] }),
  hole(C, 6, 'Sanctum', 4, 5, { start: { x: 150, y: 535 }, hole: { x: 150, y: 80 }, footprints: [R(40, 40, 220, 520)], regions: [stone(40, 40, 220, 520)], movers: [{ t: 'windmill', x: 150, y: 400, len: 66, blades: 3, speed: 1.5, phase: 0 }, { t: 'gate', x: 40, y: 220, w: 220, h: 8, period: 3.4, openFrac: 0.5, phase: 0.25 }] }),
];
