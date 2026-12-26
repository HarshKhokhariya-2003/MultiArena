import type { CardFace } from '../CardArtTypes';
import { face, OUT } from './shapes';

const W = '#FFFFFF';
const GOLD = '#FFD23F';

export const SPACE: CardFace[] = [
  face('saturn', 'Ringed planet', d => {
    d.rot(-20, 0, 0, () => {
      const ring = 'M-48 0 A48 15 0 1 0 48 0 A48 15 0 1 0 -48 0';
      d.open(ring, OUT, 11); d.open(ring, '#B58CFF', 6.4);
      d.circle(0, 0, 27, '#F29A4B');
      d.open('M-26 -8 Q0 -2 26 -10 M-27 8 Q0 14 27 6', '#C9672A', 3.4);
      d.shine(-10, -14, 8, 4, 0.5);
      const front = 'M-48 0 A48 15 0 0 0 48 0';
      d.open(front, OUT, 11); d.open(front, '#D9B8FF', 6.4);
    });
  }),
  face('rocket', 'Rocket', d => {
    d.rot(35, 0, 0, () => {
      d.path('M-12 30 Q0 50 12 30 Q0 36 -12 30 Z', '#FFB41F');
      d.path('M-26 18 L-12 4 L-12 28 Z', '#E5392F'); d.path('M26 18 L12 4 L12 28 Z', '#E5392F');
      d.path('M0 -46 Q20 -26 14 6 L14 30 L-14 30 L-14 6 Q-20 -26 0 -46 Z', '#EEF2FA');
      d.path('M0 -46 Q10 -40 12 -28 L-12 -28 Q-10 -40 0 -46 Z', '#E5392F');
      d.circle(0, -10, 8, '#4FA6F0', { w: 2.8 });
      d.shine(-3, -13, 2.6, 3, 0.8);
      d.rect(-14, 18, 28, 6, 2, '#E5392F', { w: 2 });
    });
  }),
  face('satellite', 'Satellite', d => {
    d.rot(-30, 0, 0, () => {
      d.rect(-46, -12, 28, 24, 2, '#2E5FBF'); d.rect(18, -12, 28, 24, 2, '#2E5FBF');
      d.open('M-32 -12 L-32 12 M-46 0 L-18 0 M32 -12 L32 12 M18 0 L46 0', '#8FB8FF', 1.8);
      d.line(-18, 0, -10, 0, OUT, 3.2); d.line(10, 0, 18, 0, OUT, 3.2);
      d.rect(-12, -14, 24, 28, 5, '#C9D1DC');
      d.circle(0, 0, 8, '#4FA6F0', { w: 2.6 }); d.shine(-2.6, -3, 2.4, 2.6, 0.8);
      d.line(0, -14, 0, -26, OUT, 2.6); d.circle(0, -29, 4, '#E5392F', { w: 2.4 });
    });
  }),
  face('moon', 'Crescent moon', d => {
    d.path('M12 -42 A44 44 0 1 0 12 44 A70 70 0 0 1 12 -42 Z', '#FFE58A');
    d.circle(-26, 4, 4.4, '#E2C766', { w: 1.8 }); d.circle(-16, 26, 3, '#E2C766', { w: 1.6 }); d.circle(-20, -18, 3.2, '#E2C766', { w: 1.6 });
    d.star(30, -22, 8, 0.45, 4, W, { w: 2 }); d.star(36, 14, 5.5, 0.45, 4, W, { w: 1.8 });
    d.eye(-14, 8, 2.2);
    d.shine(-30, -14, 3, 8, 0.5);
  }),
  face('sun', 'Sun', d => {
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; d.poly([Math.cos(a - 0.15) * 30, Math.sin(a - 0.15) * 30, Math.cos(a) * 46, Math.sin(a) * 46, Math.cos(a + 0.15) * 30, Math.sin(a + 0.15) * 30], '#FF9F1C', { w: 2.6 }); }
    d.circle(0, 0, 28, GOLD);
    d.eye(-10, -4, 3.2); d.eye(10, -4, 3.2);
    d.open('M-10 8 Q0 18 10 8', OUT, 2.8);
    d.circle(-18, 6, 4.4, '#FF8A3F', { w: 0, alpha: 0.5 }); d.circle(18, 6, 4.4, '#FF8A3F', { w: 0, alpha: 0.5 });
  }),
  face('comet', 'Comet', d => {
    d.path('M28 -2 Q-8 -30 -46 -42 Q-22 -18 -44 -6 Q-18 -8 -36 14 Q-4 2 2 28 Z', '#8FD3FF', { alpha: 0.9 });
    d.path('M20 4 Q-6 -16 -34 -28 Q-14 -10 -28 2 Q-8 0 -2 20 Z', W, { w: 0, alpha: 0.7, flat: true });
    d.circle(14, 14, 21, '#B8C4D6');
    d.circle(8, 8, 5, '#8A97AC', { w: 2 }); d.circle(23, 21, 4, '#8A97AC', { w: 2 }); d.circle(8, 25, 3, '#8A97AC', { w: 1.8 });
    d.shine(6, 4, 6, 3, 0.5);
  }),
  face('helmet', 'Astronaut helmet', d => {
    d.circle(0, 0, 38, '#EEF2FA');
    d.rect(-28, -22, 56, 42, 18, '#27345A');
    d.path('M-22 -10 Q-8 -22 14 -16 Q-6 -10 -22 4 Z', '#7FB6FF', { w: 0, alpha: 0.85, flat: true });
    d.shine(14, 8, 5, 3, 0.5);
    d.rect(-14, 36, 28, 8, 3, '#C9D1DC', { w: 2.6 });
    d.circle(-34, 0, 5, '#E5392F', { w: 2.4 }); d.circle(34, 0, 5, '#4FA6F0', { w: 2.4 });
    d.shine(-18, -30, 8, 3, 0.55);
  }),
  face('ufo', 'Flying saucer', d => {
    d.path('M-18 -4 Q-18 -30 0 -30 Q18 -30 18 -4 Z', '#9FE8D8', { alpha: 0.95 });
    d.dot(0, -12, 5, '#2E9E4A'); d.eye(-3, -14, 1.4); d.eye(3, -14, 1.4);
    d.oval(0, 4, 44, 14, '#B8C4D6');
    [-28, -14, 0, 14, 28].forEach((x, i) => d.circle(x, 5 + (i % 2 === 0 ? 0 : 1.5), 3.4, i % 2 ? '#FFD23F' : '#FF6B8A', { w: 1.8 }));
    d.path('M-18 18 L-26 44 L26 44 L18 18 Z', GOLD, { alpha: 0.38, w: 0, flat: true });
    d.shine(-18, -20, 5, 2.6, 0.6);
  }),
  face('star', 'Star', d => {
    d.star(0, 2, 44, 0.46, 5, GOLD, { w: 3.6 });
    d.eye(-8, 0, 2.6); d.eye(8, 0, 2.6); d.open('M-6 9 Q0 14 6 9', OUT, 2.4);
    d.shine(-12, -14, 4, 2, 0.6);
  }),
  face('galaxy', 'Spiral galaxy', d => {
    d.circle(0, 0, 40, '#241A4F');
    d.open('M0 0 Q12 -10 24 -4 Q36 6 22 22 Q8 34 -14 26 Q-34 16 -30 -8 Q-24 -30 4 -34', '#9B6BFF', 8);
    d.open('M0 0 Q-12 10 -24 4 Q-36 -6 -22 -22 Q-8 -34 14 -26 Q34 -16 30 8 Q24 30 -4 34', '#FF8FD0', 6);
    d.circle(0, 0, 8, '#FFF1B8', { w: 0 });
    [[-30, -22], [26, -26], [30, 24], [-24, 28], [8, -2]].forEach(([x, y]) => d.dot(x, y, 1.6, W));
    d.ring(0, 0, 40, 3.4, OUT);
  }),
  face('telescope', 'Telescope', d => {
    d.line(0, 18, -18, 44, OUT, 7); d.line(0, 18, 18, 44, OUT, 7); d.line(0, 18, 0, 44, OUT, 7);
    d.line(0, 18, -18, 44, '#B5651D', 3.4); d.line(0, 18, 18, 44, '#B5651D', 3.4); d.line(0, 18, 0, 44, '#B5651D', 3.4);
    d.rot(-30, 0, 4, () => {
      d.rect(-34, -12, 24, 22, 4, '#C9D1DC');
      d.rect(-14, -9, 30, 18, 3, '#4F7BE0');
      d.rect(14, -12, 18, 22, 3, '#C9D1DC');
      d.rect(-8, -9, 4, 18, 1, '#FFD23F', { w: 0, flat: true }); d.rect(-14, -9, 3, 18, 1, GOLD, { w: 0 });
      d.circle(-34, -1, 6, '#9FD8FF', { w: 2.4 });
    });
  }),
  face('alien', 'Alien', d => {
    d.path('M0 -40 Q-36 -40 -34 -6 Q-30 24 -8 40 Q0 44 8 40 Q30 24 34 -6 Q36 -40 0 -40 Z', '#7BD94A');
    d.path('M-26 -4 Q-14 -14 -6 4 Q-14 16 -26 -4 Z', OUT, { w: 0, flat: true });
    d.path('M26 -4 Q14 -14 6 4 Q14 16 26 -4 Z', OUT, { w: 0, flat: true });
    d.shine(-18, -2, 3, 1.8, 0.8); d.shine(14, -2, 3, 1.8, 0.8);
    d.dot(-3, 20, 1.2); d.dot(3, 20, 1.2); d.open('M-6 28 Q0 31 6 28', OUT, 2);
    d.line(-8, -40, -14, -48, OUT, 2.6); d.circle(-14, -49, 3.2, '#FF6B8A', { w: 2 });
  }),
  face('meteor', 'Meteor', d => {
    d.path('M20 -6 L-42 -30 L-30 -12 L-46 -4 L-30 6 L-40 22 L16 14 Z', '#FF8A3F', { alpha: 0.9 });
    d.path('M16 -2 L-28 -18 L-22 -6 L-32 0 L-22 8 L-26 16 L14 10 Z', GOLD, { w: 0, flat: true });
    d.path('M14 -22 Q34 -24 38 -4 Q42 18 22 28 Q2 34 -4 14 Q-8 -14 14 -22 Z', '#7A6A5C');
    d.circle(18, -6, 4.4, '#54483D', { w: 1.8 }); d.circle(24, 14, 3.4, '#54483D', { w: 1.8 }); d.circle(8, 8, 2.6, '#54483D', { w: 1.6 });
    d.shine(10, -14, 6, 2.6, 0.4);
  }),
  face('station', 'Space station', d => {
    d.rect(-46, -22, 22, 16, 2, '#2E5FBF'); d.rect(-46, 6, 22, 16, 2, '#2E5FBF'); d.rect(24, -22, 22, 16, 2, '#2E5FBF'); d.rect(24, 6, 22, 16, 2, '#2E5FBF');
    d.line(-24, -14, -12, -6, OUT, 3); d.line(-24, 14, -12, 6, OUT, 3); d.line(24, -14, 12, -6, OUT, 3); d.line(24, 14, 12, 6, OUT, 3);
    d.rect(-12, -22, 24, 44, 6, '#EEF2FA');
    d.circle(0, -8, 6, '#4FA6F0', { w: 2.4 });
    d.rect(-8, 6, 16, 8, 2, '#E5392F', { w: 2 });
    d.line(0, -22, 0, -34, OUT, 2.6); d.circle(0, -36, 3.4, GOLD, { w: 2 });
  }),
  face('rover', 'Rover', d => {
    d.line(-4, -4, 14, -24, OUT, 7); d.line(-4, -4, 14, -24, '#C9D1DC', 3);
    d.rect(10, -34, 16, 12, 4, '#EEF2FA', { w: 2.6 }); d.circle(22, -28, 3, '#4FA6F0', { w: 1.8 });
    d.rect(-34, -6, 62, 24, 6, '#E8E4D8');
    d.rect(-26, -2, 22, 10, 2, '#2E5FBF', { w: 2 });
    d.rect(4, 0, 14, 8, 2, '#FF9F1C', { w: 2 });
    d.circle(-24, 26, 10, '#3A3A48'); d.circle(0, 26, 10, '#3A3A48'); d.circle(24, 26, 10, '#3A3A48');
    d.circle(-24, 26, 4, '#B8C4D6', { w: 1.8 }); d.circle(0, 26, 4, '#B8C4D6', { w: 1.8 }); d.circle(24, 26, 4, '#B8C4D6', { w: 1.8 });
  }),
  face('constellation', 'Constellation', d => {
    const pts = [[-34, 20], [-14, -10], [10, 8], [30, -22], [36, 26]];
    d.open('M-34 20 L-14 -10 L10 8 L30 -22 M10 8 L36 26', '#8FB8FF', 2.6);
    pts.forEach(([x, y], i) => { d.star(x, y, i === 3 ? 12 : 9, 0.45, 4, i % 2 ? GOLD : W, { w: 2.2 }); });
    d.dot(-30, -26, 2, W); d.dot(0, -34, 1.6, W); d.dot(22, 36, 1.8, W);
  }),
  face('blackhole', 'Black hole', d => {
    d.oval(0, 2, 46, 17, '#FF7B3F');
    d.oval(0, 2, 36, 12, '#FFC35A', { w: 0 });
    d.oval(0, 2, 28, 8, '#FFE9A8', { w: 0, flat: true });
    d.circle(0, 0, 20, '#0B0716', { w: 3 });
    d.ring(0, 0, 20, 2.6, '#9B6BFF', 0.9);
    d.path('M-46 2 Q0 -28 46 2 Q0 -14 -46 2 Z', '#FF7B3F', { w: 0, alpha: 0.9, flat: true });
    d.dot(-38, -26, 1.6, W); d.dot(34, -30, 1.4, W); d.dot(30, 32, 1.6, W);
  }),
  face('earth', 'Earth', d => {
    d.circle(0, 0, 38, '#3B8EEA');
    d.path('M-22 -22 Q-8 -30 2 -20 Q-4 -10 -14 -8 Q-18 2 -28 -2 Q-34 -14 -22 -22 Z', '#4CAF50', { w: 2.4 });
    d.path('M8 6 Q22 0 28 12 Q24 26 12 30 Q6 20 8 6 Z', '#4CAF50', { w: 2.4 });
    d.path('M18 -26 Q28 -18 26 -10 Q18 -12 14 -20 Z', '#4CAF50', { w: 2 });
    d.shine(-16, -24, 9, 3, 0.45);
    d.open('M-20 24 Q0 34 22 24', W, 3);
  }),
];
