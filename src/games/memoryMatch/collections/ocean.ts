import type { CardFace } from '../CardArtTypes';
import { face, OUT } from './shapes';

const W = '#FFFFFF';
const GOLD = '#FFD23F';

export const OCEAN: CardFace[] = [
  face('tang', 'Blue tang', d => {
    d.path('M24 0 L46 -22 Q40 0 46 22 Z', '#FFD23F');
    d.path('M-6 -28 Q10 -42 24 -18 Z', '#FFD23F', { w: 2.6 });
    d.path('M-4 28 Q10 40 22 20 Z', '#FFD23F', { w: 2.6 });
    d.oval(-6, 0, 32, 26, '#2F7BE5');
    d.open('M-24 -10 Q-4 -22 20 -4 Q4 -8 -10 6 Q-18 4 -24 -10', '#1B3F8F', 3.4);
    d.circle(-24, -4, 6, W, { w: 2.4 }); d.dot(-23, -4, 3);
    d.shine(-6, -16, 12, 3, 0.45);
  }),
  face('shell', 'Seashell', d => {
    d.path('M-8 38 L-34 6 Q-42 -24 0 -36 Q42 -24 34 6 L8 38 Q0 42 -8 38 Z', '#FFB5A7');
    d.open('M0 38 L0 -34 M-8 38 L-24 -26 M8 38 L24 -26 M-8 38 L-36 -4 M8 38 L36 -4', '#E0766B', 2.6);
    d.path('M-12 38 Q0 30 12 38 L10 44 Q0 48 -10 44 Z', '#F4E1C8', { w: 2.6 });
    d.shine(-18, -14, 4, 8, 0.45);
  }),
  face('starfish', 'Starfish', d => {
    d.star(0, 2, 46, 0.46, 5, '#FF8A3F', { w: 3.6 });
    [[0, -24], [22, -8], [14, 18], [-14, 18], [-22, -8]].forEach(([x, y]) => d.dot(x, y, 2.4, '#FFD9A8'));
    [[0, -12], [11, -4], [7, 9], [-7, 9], [-11, -4]].forEach(([x, y]) => d.dot(x, y, 1.8, '#FFD9A8'));
    d.eye(-5, 2, 2.2); d.eye(5, 2, 2.2);
    d.shine(-6, -20, 3, 7, 0.4);
  }),
  face('octopus', 'Octopus', d => {
    d.open('M-24 14 Q-40 26 -34 40 M-12 20 Q-18 38 -6 42 M12 20 Q18 38 6 42 M24 14 Q40 26 34 40 M-30 6 Q-48 12 -44 28 M30 6 Q48 12 44 28', OUT, 11);
    d.open('M-24 14 Q-40 26 -34 40 M-12 20 Q-18 38 -6 42 M12 20 Q18 38 6 42 M24 14 Q40 26 34 40 M-30 6 Q-48 12 -44 28 M30 6 Q48 12 44 28', '#B05CD6', 6);
    d.oval(0, -8, 32, 32, '#B05CD6');
    d.eye(-12, -4, 4.4); d.eye(12, -4, 4.4);
    d.open('M-6 8 Q0 13 6 8', OUT, 2.6);
    d.circle(-20, 4, 4, '#FF9FD0', { w: 0, alpha: 0.6 }); d.circle(20, 4, 4, '#FF9FD0', { w: 0, alpha: 0.6 });
    d.shine(-12, -26, 8, 3, 0.5);
  }),
  face('crab', 'Crab', d => {
    d.open('M-20 12 L-38 28 M-12 16 L-26 38 M12 16 L26 38 M20 12 L38 28', OUT, 8);
    d.open('M-20 12 L-38 28 M-12 16 L-26 38 M12 16 L26 38 M20 12 L38 28', '#E5532F', 4);
    d.open('M-24 -4 Q-42 -12 -40 -30', OUT, 7); d.open('M24 -4 Q42 -12 40 -30', OUT, 7);
    d.open('M-24 -4 Q-42 -12 -40 -30', '#E5532F', 3.2); d.open('M24 -4 Q42 -12 40 -30', '#E5532F', 3.2);
    d.path('M-40 -30 Q-52 -42 -36 -46 L-30 -34 Z', '#E5532F'); d.path('M40 -30 Q52 -42 36 -46 L30 -34 Z', '#E5532F');
    d.oval(0, 8, 30, 20, '#E5532F');
    d.line(-8, -10, -8, -20, OUT, 3); d.line(8, -10, 8, -20, OUT, 3);
    d.circle(-8, -22, 5, W); d.circle(8, -22, 5, W); d.dot(-8, -22, 2.2); d.dot(8, -22, 2.2);
    d.open('M-8 10 Q0 18 8 10', OUT, 2.6);
    d.shine(-12, 0, 8, 3, 0.45);
  }),
  face('whale', 'Whale', d => {
    d.path('M-44 6 Q-44 -24 -12 -28 Q22 -30 32 -8 Q42 -24 48 -22 Q48 -6 40 4 Q46 18 38 24 Q30 10 20 12 Q10 30 -14 30 Q-44 28 -44 6 Z', '#4F8FE5');
    d.path('M-40 8 Q-30 26 -10 26 Q14 26 24 14 Q4 20 -14 18 Q-34 16 -40 8 Z', '#DCEBFF', { w: 0, flat: true });
    d.open('M-6 -28 Q-6 -38 -14 -42 M-6 -28 Q-2 -38 6 -42', '#7FD0FF', 3.4);
    d.eye(-24, -6, 3.2); d.open('M-34 8 Q-28 12 -20 8', OUT, 2.2);
    d.shine(-12, -18, 10, 3, 0.45);
  }),
  face('dolphin', 'Dolphin', d => {
    d.path('M-44 -2 Q-30 -34 6 -26 Q22 -22 26 -8 Q38 -18 46 -34 Q44 -6 36 6 Q42 16 48 14 Q40 28 28 18 Q10 30 -10 22 Q-22 30 -34 26 Q-26 14 -24 8 Q-40 10 -44 -2 Z', '#6FA8DC');
    d.path('M-34 0 Q-10 14 22 6 Q6 22 -14 20 Q-28 18 -34 0 Z', '#E6F1FB', { w: 0, flat: true });
    d.path('M-4 -26 Q0 -44 14 -44 Q10 -32 14 -22 Z', '#6FA8DC', { w: 2.6 });
    d.eye(-22, -8, 3); d.open('M-38 -2 Q-34 2 -28 0', OUT, 2);
    d.shine(-4, -18, 12, 2.6, 0.45);
  }),
  face('seahorse', 'Seahorse', d => {
    d.open('M4 14 Q-14 24 -2 38 Q10 46 20 36 Q10 36 14 28', OUT, 10);
    d.open('M4 14 Q-14 24 -2 38 Q10 46 20 36 Q10 36 14 28', '#FFB62F', 5);
    d.path('M-6 -30 Q-20 -30 -22 -20 L-36 -18 Q-38 -14 -22 -12 Q-18 -4 -6 -6 Q8 -2 12 12 Q18 26 4 34 Q-8 22 -4 8 Q-8 -2 -14 -2 Z', '#FFB62F', { w: 0 });
    d.path('M-4 -36 Q10 -38 14 -24 Q16 -12 8 -2 Q16 12 12 24 Q6 36 -6 30 Q8 18 -2 4 Q-10 -6 -4 -14 Q-2 -22 -10 -24 Q-8 -34 -4 -36 Z', '#FFB62F');
    d.path('M-12 -24 L-28 -22 Q-30 -18 -14 -16 Z', '#FFB62F', { w: 2.6 });
    d.path('M10 -4 L22 -8 L18 4 Z', '#FF7A3F', { w: 2.2 });
    d.eye(-3, -24, 2.6);
    d.open('M0 -34 L-2 -44 M6 -32 L8 -42', OUT, 2.6);
    d.open('M2 -6 L8 -6 M4 4 L10 4 M4 14 L9 14', '#C9780B', 2);
  }),
  face('jellyfish', 'Jellyfish', d => {
    d.open('M-20 8 Q-26 22 -18 30 Q-10 40 -18 46 M-8 10 Q-12 26 -4 32 Q4 40 -4 46 M6 10 Q10 26 2 32 Q-4 40 6 46 M18 8 Q24 22 16 30 Q8 40 16 46', '#FF9FD0', 3.4);
    d.path('M-34 8 Q-36 -40 0 -40 Q36 -40 34 8 Q26 0 17 8 Q8 0 0 8 Q-8 0 -17 8 Q-26 0 -34 8 Z', '#E58AE0');
    d.circle(-10, -14, 3, W, { w: 0, alpha: 0.8 }); d.circle(8, -22, 2.4, W, { w: 0, alpha: 0.8 }); d.circle(14, -6, 2, W, { w: 0, alpha: 0.8 });
    d.eye(-10, -6, 2.6); d.eye(10, -6, 2.6);
    d.shine(-18, -28, 6, 3, 0.55);
  }),
  face('anchor', 'Anchor', d => {
    d.open('M0 -22 L0 32', OUT, 9); d.open('M0 -22 L0 32', '#8A94A8', 4.6);
    d.open('M-14 -8 L14 -8', OUT, 8); d.open('M-14 -8 L14 -8', '#8A94A8', 4);
    d.open('M-34 10 Q-30 38 0 38 Q30 38 34 10', OUT, 9); d.open('M-34 10 Q-30 38 0 38 Q30 38 34 10', '#8A94A8', 4.6);
    d.path('M-44 6 L-32 10 L-38 20 Z', '#8A94A8', { w: 2.6 }); d.path('M44 6 L32 10 L38 20 Z', '#8A94A8', { w: 2.6 });
    d.ring(0, -32, 9, 7, OUT); d.ring(0, -32, 9, 3.2, '#8A94A8');
  }),
  face('treasure', 'Treasure chest', d => {
    d.path('M-40 -4 Q-40 -34 0 -34 Q40 -34 40 -4 Z', '#B5651D');
    d.rect(-40, -4, 80, 38, 4, '#8A4A12');
    d.rect(-42, -8, 84, 8, 2, GOLD, { w: 2.6 });
    d.rect(-30, -34, 8, 66, 0, GOLD, { w: 2.4, flat: true }); d.rect(22, -34, 8, 66, 0, GOLD, { w: 2.4, flat: true });
    d.rect(-9, -10, 18, 20, 4, GOLD, { w: 2.8 });
    d.circle(0, 0, 3.4, OUT, { w: 0 }); d.line(0, 0, 0, 6, OUT, 2.4);
    d.circle(-16, -38, 4, GOLD, { w: 2 }); d.circle(-8, -42, 4, '#FFE58A', { w: 2 }); d.circle(30, -36, 3.4, GOLD, { w: 2 });
  }),
  face('lighthouse', 'Lighthouse', d => {
    d.path('M-12 -24 L-30 -34 L-30 -14 Z', GOLD, { alpha: 0.6, w: 0, flat: true });
    d.path('M12 -24 L30 -34 L30 -14 Z', GOLD, { alpha: 0.6, w: 0, flat: true });
    d.path('M-14 40 L-9 -18 L9 -18 L14 40 Z', W);
    d.path('M-12 18 L-11 4 L11 4 L12 18 Z', '#E5392F', { w: 0, flat: true }); d.path('M-10 -4 L-9 -18 L9 -18 L10 -4 Z', '#E5392F', { w: 0, flat: true });
    d.rect(-12, -28, 24, 12, 2, GOLD, { w: 2.6 });
    d.path('M-14 -28 L0 -44 L14 -28 Z', '#E5392F');
    d.rect(-20, -18, 40, 5, 2, '#33323F');
    d.rect(-5, 24, 10, 16, 5, '#7A4F2A', { w: 2.2 });
    d.open('M-46 42 Q-30 36 -14 42 M14 42 Q30 36 46 42', '#7FD0FF', 3.4);
  }),
  face('wheel', 'Ship wheel', d => {
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; d.line(Math.cos(a) * 20, Math.sin(a) * 20, Math.cos(a) * 44, Math.sin(a) * 44, OUT, 11); }
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; d.line(Math.cos(a) * 20, Math.sin(a) * 20, Math.cos(a) * 42, Math.sin(a) * 42, '#B5651D', 6); d.circle(Math.cos(a) * 43, Math.sin(a) * 43, 4, '#D9A066', { w: 2.4 }); }
    d.ring(0, 0, 30, 10, OUT); d.ring(0, 0, 30, 5.6, '#B5651D');
    d.circle(0, 0, 11, GOLD); d.circle(0, 0, 4, '#C99A18', { w: 1.8 });
  }),
  face('pearl', 'Pearl in oyster', d => {
    d.path('M-40 6 Q-44 -30 0 -32 Q44 -30 40 6 Q30 -4 0 -6 Q-30 -4 -40 6 Z', '#B9A5D8');
    d.open('M-30 -2 Q-26 -22 -8 -26 M30 -2 Q26 -22 8 -26 M0 -4 L0 -28', '#8E7BB5', 2.4);
    d.path('M-40 8 Q-30 -4 0 -4 Q30 -4 40 8 Q36 38 0 40 Q-36 38 -40 8 Z', '#D9C8EE');
    d.path('M-30 10 Q-22 2 0 2 Q22 2 30 10 Q24 32 0 33 Q-24 32 -30 10 Z', '#F6D9E8', { w: 0, flat: true });
    d.circle(0, 10, 12, '#FFF8F0'); d.shine(-4, 6, 3.6, 4, 0.9);
  }),
  face('shark', 'Shark', d => {
    d.path('M-46 8 Q-30 -26 6 -26 Q24 -26 30 -10 Q40 -26 48 -34 Q44 -12 40 2 Q46 12 50 22 Q38 16 28 14 Q8 28 -22 22 Q-38 20 -46 8 Z', '#6E8CB0');
    d.path('M-40 10 Q-18 24 22 14 Q-4 12 -20 8 Q-34 6 -40 10 Z', '#EEF2FA', { w: 0, flat: true });
    d.path('M-8 -26 L4 -46 L14 -22 Z', '#6E8CB0', { w: 2.6 });
    [-34, -28, -22, -16].forEach(x => d.poly([x, 12, x + 3, 12, x + 1.5, 17], W, { w: 1 }));
    d.eye(-24, -2, 3); d.open('M-14 -2 L-14 4 M-10 -2 L-10 4', OUT, 1.8);
    d.shine(0, -18, 10, 2.6, 0.4);
  }),
  face('bubble', 'Bubbles', d => {
    const b = (x: number, y: number, r: number) => { d.circle(x, y, r, '#BFE9FF', { alpha: 0.55, flat: true }); d.ring(x, y, r, 3.2, OUT); d.shine(x - r * 0.36, y - r * 0.38, r * 0.22, r * 0.14, 0.9); d.open(`M${x + r * 0.5} ${y + r * 0.2} Q${x + r * 0.4} ${y + r * 0.55} ${x + r * 0.05} ${y + r * 0.62}`, W, 2.2); };
    b(-10, 14, 26); b(22, -22, 14); b(-26, -26, 9); b(32, 24, 8);
  }),
  face('coral', 'Coral', d => {
    d.rect(-40, 34, 80, 10, 5, '#E0C79A');
    d.open('M0 36 L0 -4 M0 14 Q-18 14 -24 -8 Q-26 -22 -20 -30 M0 6 Q16 8 22 -12 Q24 -28 18 -36 M-4 -4 Q-8 -20 0 -38', OUT, 14);
    d.open('M0 36 L0 -4 M0 14 Q-18 14 -24 -8 Q-26 -22 -20 -30 M0 6 Q16 8 22 -12 Q24 -28 18 -36 M-4 -4 Q-8 -20 0 -38', '#FF6B8A', 8);
    [[-20, -32], [18, -38], [0, -40], [-36, 22], [34, 20]].forEach(([x, y]) => d.circle(x, y, 4.4, '#FFB3C4', { w: 2.2 }));
    d.open('M-34 36 Q-40 24 -36 14 M34 36 Q40 26 36 16', OUT, 9); d.open('M-34 36 Q-40 24 -36 14 M34 36 Q40 26 36 16', '#FF9F1C', 5);
  }),
  face('turtle', 'Sea turtle', d => {
    d.path('M-8 -22 L-34 -40 Q-44 -26 -26 -12 Z', '#7FCB7A'); d.path('M8 -22 L34 -40 Q44 -26 26 -12 Z', '#7FCB7A');
    d.path('M-12 22 L-30 40 Q-18 46 -6 30 Z', '#7FCB7A'); d.path('M12 22 L30 40 Q18 46 6 30 Z', '#7FCB7A');
    d.circle(0, -28, 11, '#7FCB7A'); d.eye(-4, -30, 2); d.eye(4, -30, 2);
    d.oval(0, 4, 28, 30, '#2E8F5A');
    d.poly([0, -12, 12, -4, 10, 12, -10, 12, -12, -4], '#4FB57F', { w: 2.2 });
    d.open('M0 -12 L0 -24 M12 -4 L24 -8 M10 12 L20 22 M-10 12 L-20 22 M-12 -4 L-24 -8', OUT, 2.2);
  }),
];
