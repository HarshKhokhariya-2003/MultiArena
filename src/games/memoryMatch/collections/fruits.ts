import type { CardFace } from '../CardArtTypes';
import { face, OUT } from './shapes';

const W = '#FFFFFF';
const LEAF = '#4CAF50';

export const FRUITS: CardFace[] = [
  face('apple', 'Apple', d => {
    d.open('M0 -26 Q2 -38 8 -42', '#7A4F2A', 4);
    d.path('M2 -34 Q18 -46 28 -32 Q14 -24 2 -34 Z', LEAF);
    d.path('M0 -24 Q-14 -34 -30 -22 Q-44 -6 -34 18 Q-24 42 -8 40 Q0 36 8 40 Q24 42 34 18 Q44 -6 30 -22 Q14 -34 0 -24 Z', '#E5392F');
    d.path('M-26 -10 Q-30 4 -22 16', W, { w: 0, alpha: 0.4, flat: true });
    d.shine(-18, -8, 5, 9, 0.5);
  }),
  face('banana', 'Banana', d => {
    d.path('M-38 -20 Q-36 36 14 38 Q36 36 44 14 Q30 26 6 26 Q-14 24 -26 -18 Z', '#FFD93B');
    d.path('M-38 -20 L-32 -34 L-22 -30 L-26 -18 Z', '#7A5A2A');
    d.path('M42 14 L46 20 L40 24 L38 18 Z', '#5A3E1E', { w: 2 });
    d.open('M-24 -10 Q-18 24 12 30', '#C99A18', 2.4);
    d.shine(-10, 24, 9, 2.6, 0.5);
  }),
  face('cherry', 'Cherries', d => {
    d.open('M-16 14 Q-14 -20 14 -38 M16 18 Q12 -20 14 -38', '#4E8A2F', 3.4);
    d.path('M14 -38 Q34 -48 42 -30 Q26 -26 14 -38 Z', LEAF);
    d.circle(-16, 24, 16, '#D81B3C'); d.circle(16, 28, 16, '#B5122F');
    d.shine(-21, 18, 4, 6); d.shine(11, 22, 4, 6);
  }),
  face('grapes', 'Grapes', d => {
    d.open('M0 -22 L0 -34', '#7A4F2A', 4);
    d.path('M0 -32 Q18 -44 30 -32 Q14 -22 0 -32 Z', LEAF);
    const pts = [[-18, -14], [0, -14], [18, -14], [-9, 2], [9, 2], [-26, 2], [26, 2], [0, 18], [-14, 20], [14, 20], [0, 34]];
    pts.forEach(([x, y]) => d.circle(x, y + 2, 11, '#8E3FC9'));
    pts.forEach(([x, y]) => d.shine(x - 3.5, y - 2, 2.8, 3.8, 0.55));
  }),
  face('lemon', 'Lemon', d => {
    d.path('M-44 2 Q-40 -4 -34 -4 Q-26 -30 0 -30 Q26 -30 34 -4 Q40 -4 44 2 Q40 8 34 8 Q26 34 0 34 Q-26 34 -34 8 Q-40 8 -44 2 Z', '#FFE23B');
    d.open('M-20 -14 Q-12 -20 -4 -20', '#FFF8B8', 3.4);
    d.path('M6 -26 Q20 -40 32 -32 Q20 -22 6 -26 Z', LEAF);
    d.shine(-14, 8, 6, 2.6, 0.5);
  }),
  face('orange', 'Orange', d => {
    d.circle(0, 6, 34, '#FF9F1C');
    for (let i = 0; i < 18; i++) d.dot(((i * 53) % 50) - 25, ((i * 37) % 44) - 16 + 6, 1.1, '#D4730A', 0.7);
    d.path('M-2 -26 Q-4 -34 -10 -38 Q6 -44 14 -32 Q4 -30 2 -26 Z', LEAF);
    d.circle(0, -27, 2.6, '#7A4F2A', { w: 1.6 });
    d.shine(-18, -8, 6, 10, 0.45);
  }),
  face('pear', 'Pear', d => {
    d.open('M0 -26 Q2 -36 8 -40', '#7A4F2A', 4);
    d.path('M2 -34 Q18 -44 26 -32 Q12 -24 2 -34 Z', LEAF);
    d.path('M0 -28 Q-12 -28 -14 -12 Q-16 0 -28 14 Q-38 40 0 42 Q38 40 28 14 Q16 0 14 -12 Q12 -28 0 -28 Z', '#B6D83A');
    d.dot(-10, 22, 1.2, '#7B9A12'); d.dot(6, 28, 1.2, '#7B9A12'); d.dot(14, 14, 1.2, '#7B9A12'); d.dot(-4, 6, 1.2, '#7B9A12');
    d.shine(-16, 16, 4, 9, 0.5);
  }),
  face('pineapple', 'Pineapple', d => {
    d.path('M0 -4 Q-24 -16 -20 -40 Q-8 -28 0 -42 Q8 -28 20 -40 Q24 -16 0 -4 Z', '#3F9E3F');
    d.path('M0 -6 Q-8 -24 0 -30 Q8 -24 0 -6 Z', '#6CC070', { w: 2 });
    d.oval(0, 20, 26, 28, '#F5B21B');
    d.open('M-20 6 L20 38 M-26 18 L8 44 M-8 -2 L26 24 M20 6 L-20 38 M26 18 L-8 44 M8 -2 L-26 24', '#B8780B', 2.4);
    d.dot(0, 6, 1.6, '#7A4A08'); d.dot(0, 30, 1.6, '#7A4A08'); d.dot(-18, 18, 1.6, '#7A4A08'); d.dot(18, 18, 1.6, '#7A4A08');
    d.shine(-12, 8, 4, 10, 0.4);
  }),
  face('strawberry', 'Strawberry', d => {
    d.path('M0 -22 Q-32 -26 -34 -2 Q-34 20 -10 40 Q0 46 10 40 Q34 20 34 -2 Q32 -26 0 -22 Z', '#EF3B4F');
    [[-14, -6], [4, -10], [18, 0], [-6, 8], [10, 14], [-18, 16], [0, 26], [-8, 32]].forEach(([x, y]) => d.path(`M${x} ${y - 3} Q${x + 2.4} ${y} ${x} ${y + 3.4} Q${x - 2.4} ${y} ${x} ${y - 3}Z`, '#FFE9A0', { w: 1.2 }));
    d.path('M-28 -22 L-12 -26 L0 -36 L12 -26 L28 -22 L14 -18 L18 -8 L0 -16 L-18 -8 L-14 -18 Z', '#3FA24A');
    d.shine(-24, 4, 3.4, 8, 0.4);
  }),
  face('watermelon', 'Watermelon', d => {
    d.path('M-44 -12 L44 -12 Q40 38 0 40 Q-40 38 -44 -12 Z', '#2E9E4A');
    d.path('M-38 -12 L38 -12 Q34 32 0 34 Q-34 32 -38 -12 Z', '#F2F7E0', { w: 0, flat: true });
    d.path('M-34 -12 L34 -12 Q30 28 0 30 Q-30 28 -34 -12 Z', '#F2476A', { w: 2 });
    [[-16, 0], [0, 6], [16, 0], [-8, 16], [8, 16]].forEach(([x, y]) => d.oval(x, y, 2.4, 4, OUT, { w: 0, flat: true }));
    d.open('M-44 -12 L44 -12', OUT, 3.4);
    d.open('M-30 34 Q-26 24 -24 18 M-8 40 Q-6 30 -6 24 M18 38 Q16 30 14 24', '#1F7A38', 2.4);
  }),
  face('kiwi', 'Kiwi', d => {
    d.circle(0, 2, 38, '#8B5E34');
    d.circle(0, 2, 32, '#8CC63F', { w: 2 });
    d.circle(0, 2, 12, '#F4F8D8', { w: 0, flat: true });
    for (let i = 0; i < 14; i++) { const a = (i * Math.PI * 2) / 14; d.oval(Math.cos(a) * 20, 2 + Math.sin(a) * 20, 1.8, 3.4, OUT, { w: 0, flat: true }); }
    d.open('M0 2 L0 -22 M0 2 L21 12 M0 2 L-21 12', '#C9E58A', 1.8);
    d.shine(-18, -14, 6, 3, 0.4);
  }),
  face('peach', 'Peach', d => {
    d.path('M0 -24 Q-30 -34 -38 -4 Q-40 26 -10 38 Q0 42 10 38 Q40 26 38 -4 Q30 -34 0 -24 Z', '#FFA27A');
    d.path('M0 -24 Q-8 -4 0 20 Q8 -4 0 -24 Z', '#FF7F6B', { w: 0, flat: true, alpha: 0.6 });
    d.path('M0 -24 Q-6 -2 2 22', '#D45A44', { w: 2.4, flat: true });
    d.path('M2 -26 Q14 -42 32 -36 Q24 -22 2 -26 Z', LEAF);
    d.circle(-20, 6, 9, '#FF6A6A', { w: 0, alpha: 0.35 });
    d.shine(-24, -8, 4, 8, 0.5);
  }),
  face('coconut', 'Coconut', d => {
    d.path('M-30 4 Q-30 -28 0 -28 Q30 -28 30 4 Q30 32 0 36 Q-30 32 -30 4 Z', '#E8D9BF', { w: 0 });
    d.circle(0, 4, 34, '#7A4B28');
    d.oval(0, 4, 34, 34, '#7A4B28', { w: 0, flat: true });
    d.path('M-34 4 Q-34 -30 0 -30 Q34 -30 34 4 Q34 -10 0 -10 Q-34 -10 -34 4 Z', '#5E3719', { w: 0, flat: true });
    d.circle(-10, 4, 4.6, '#3A2210', { w: 1.6 }); d.circle(10, 4, 4.6, '#3A2210', { w: 1.6 }); d.circle(0, 18, 4.6, '#3A2210', { w: 1.6 });
    d.open('M-24 -14 L-14 -10 M20 -16 L12 -8 M-26 22 L-18 16 M26 22 L18 18', '#A87A4B', 2);
    d.shine(-20, -10, 5, 8, 0.3);
  }),
  face('avocado', 'Avocado', d => {
    d.path('M0 -42 Q-14 -40 -18 -22 Q-22 -6 -32 8 Q-44 34 -12 42 Q0 44 12 42 Q44 34 32 8 Q22 -6 18 -22 Q14 -40 0 -42 Z', '#3D6B2A');
    d.path('M0 -34 Q-10 -32 -13 -18 Q-16 -4 -25 10 Q-34 30 -10 36 Q0 38 10 36 Q34 30 25 10 Q16 -4 13 -18 Q10 -32 0 -34 Z', '#CFE57A', { w: 2 });
    d.circle(0, 14, 13, '#8A5A30', { w: 2.6 });
    d.shine(-6, 10, 3.6, 5.4, 0.45);
  }),
  face('plum', 'Plum', d => {
    d.open('M0 -26 L2 -38', '#7A4F2A', 4);
    d.path('M4 -34 Q18 -44 30 -34 Q16 -26 4 -34 Z', LEAF);
    d.path('M0 -26 Q-34 -30 -36 4 Q-36 38 0 40 Q36 38 36 4 Q34 -30 0 -26 Z', '#6C3FB5');
    d.path('M0 -26 Q-6 0 0 40', '#432680', { w: 2.4, flat: true });
    d.circle(10, 4, 18, '#9C6FE0', { w: 0, flat: true, alpha: 0.3 });
    d.shine(-22, -6, 4.6, 9, 0.5);
  }),
  face('lime', 'Lime slice', d => {
    d.circle(0, 2, 38, '#2F8F2F');
    d.circle(0, 2, 32, '#E6F5A0', { w: 2 });
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 + 0.2; d.path(`M0 2 L${(Math.cos(a - 0.3) * 27).toFixed(1)} ${(2 + Math.sin(a - 0.3) * 27).toFixed(1)} L${(Math.cos(a + 0.3) * 27).toFixed(1)} ${(2 + Math.sin(a + 0.3) * 27).toFixed(1)} Z`, '#9ED84A', { w: 1.6, out: '#D9EC9A' }); }
    d.circle(0, 2, 4, '#F4F8D8', { w: 0, flat: true });
    d.shine(-16, -14, 6, 2.6, 0.5);
  }),
  face('blueberry', 'Blueberries', d => {
    const berry = (x: number, y: number, r: number): void => {
      d.circle(x, y, r, '#4A62D6');
      d.star(x, y - r * 0.28, r * 0.34, 0.5, 5, '#2A3A94', { w: 0, flat: true });
      d.shine(x - r * 0.4, y - r * 0.45, r * 0.22, r * 0.3, 0.55);
    };
    berry(-16, 18, 17); berry(18, 20, 16); berry(2, -8, 18);
    d.path('M-4 -22 Q10 -40 26 -34 Q18 -20 -4 -22 Z', LEAF);
  }),
  face('pomegranate', 'Pomegranate', d => {
    d.path('M-12 -30 L-8 -38 L-3 -32 L0 -40 L3 -32 L8 -38 L12 -30 Z', '#B5122F', { w: 2.4 });
    d.circle(0, 6, 34, '#C8203A');
    d.open('M-24 -14 Q-30 6 -20 24', '#8E1228', 2.6);
    d.circle(8, 14, 12, '#FF7B8E', { w: 0, flat: true, alpha: 0.18 });
    [[-6, 4], [6, 0], [10, 12], [-2, 16], [-12, 14], [4, 24]].forEach(([x, y]) => { d.circle(x, y, 4.4, '#FF6F86', { w: 1.6 }); });
    d.shine(-18, -8, 5, 9, 0.4);
  }),
];
