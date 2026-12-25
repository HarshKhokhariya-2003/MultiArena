import { R, cc, hole, reg, rr } from './builders';
const C = 'snow';
/** Medium to hard: ice, slippery paths, frozen bridges and snow barriers. Speed control matters. */
export const SNOW_VALLEY = [
  hole(C, 1, 'Frosty Lane', 3, 2, { start: { x: 150, y: 530 }, hole: { x: 150, y: 80 }, footprints: [R(90, 40, 120, 520)], regions: [reg(rr(90, 40, 120, 520), 'ice')] }),
  hole(C, 2, 'Slide Run', 3, 3, { start: { x: 80, y: 530 }, hole: { x: 220, y: 90 }, footprints: [R(50, 40, 200, 520)], regions: [reg(rr(50, 40, 200, 520), 'ice')], slopes: [{ shape: rr(50, 250, 200, 120), ax: 30, ay: 0 }], movers: [{ t: 'bumper', x: 150, y: 400, r: 14 }, { t: 'bumper', x: 120, y: 220, r: 14 }] }),
  hole(C, 3, 'Frozen Bridge', 3, 3, { start: { x: 150, y: 530 }, hole: { x: 150, y: 90 }, footprints: [R(60, 430, 180, 140), R(125, 220, 50, 220, { bridge: true }), R(60, 40, 180, 190)], hazards: [{ kind: 'water', shape: rr(40, 220, 220, 210) }], regions: [reg(rr(125, 220, 50, 220), 'ice'), reg(rr(60, 40, 180, 190), 'rough')] }),
  hole(C, 4, 'Igloo Maze', 4, 4, { start: { x: 60, y: 530 }, hole: { x: 240, y: 90 }, footprints: [R(40, 40, 220, 520)], regions: [reg(rr(40, 40, 220, 520), 'ice')], movers: [{ t: 'block', x: 40, y: 400, w: 150, h: 14 }, { t: 'block', x: 110, y: 270, w: 150, h: 14 }, { t: 'block', x: 40, y: 140, w: 150, h: 14 }] }),
  hole(C, 5, 'Snowdrift', 3, 3, { start: { x: 150, y: 530 }, hole: { x: 150, y: 85 }, footprints: [R(50, 40, 200, 520)], regions: [reg(rr(50, 40, 200, 520), 'ice'), reg(rr(50, 330, 200, 90), 'rough')], movers: [{ t: 'slider', a: { x: 90, y: 230 }, b: { x: 210, y: 230 }, w: 60, h: 10, period: 3.6, phase: 0 }] }),
  hole(C, 6, 'Glacier', 4, 4, { start: { x: 150, y: 535 }, hole: { x: 150, y: 90 }, footprints: [R(40, 40, 220, 520)], regions: [reg(rr(40, 40, 220, 520), 'ice'), reg(cc(150, 90, 40), 'green')], movers: [{ t: 'windmill', x: 150, y: 300, len: 62, blades: 3, speed: 1.6, phase: 0 }] }),
];
