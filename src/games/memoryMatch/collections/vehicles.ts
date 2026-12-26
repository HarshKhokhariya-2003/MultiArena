import type { CardFace } from '../CardArtTypes';
import { face, OUT, type Ink } from './shapes';

const W = '#FFFFFF';
const GLASS = '#A9DDFF';
const GOLD = '#FFD23F';

const wheel = (d: Ink, x: number, y: number, r: number): void => {
  d.circle(x, y, r, '#33323F');
  d.circle(x, y, r * 0.5, '#C9D1DC', { w: 1.8 });
};

export const VEHICLES: CardFace[] = [
  face('car', 'Car', d => {
    d.path('M-42 14 L-42 2 Q-40 -4 -28 -6 L-18 -22 Q-14 -26 -6 -26 L16 -26 Q24 -26 28 -20 L36 -6 Q44 -4 44 4 L44 14 Z', '#E5392F');
    d.path('M-16 -6 L-9 -19 L-1 -19 L-1 -6 Z', GLASS, { w: 2.4 }); d.path('M4 -6 L4 -19 L16 -19 L24 -6 Z', GLASS, { w: 2.4 });
    d.rect(-42, 8, 86, 8, 3, '#B5122F', { w: 0 });
    d.rect(34, -2, 8, 6, 2, GOLD, { w: 1.8 });
    wheel(d, -24, 18, 11); wheel(d, 24, 18, 11);
    d.shine(-8, -2, 14, 2, 0.4);
  }),
  face('motorcycle', 'Motorcycle', d => {
    wheel(d, -28, 20, 14); wheel(d, 28, 20, 14);
    d.path('M-28 20 L-10 -4 L14 -4 L28 20', '#2E5FBF', { w: 3.4, flat: true, out: OUT });
    d.open('M-28 20 L-10 -4 L14 -4 L28 20', '#4F7BE0', 4.4);
    d.path('M-8 -6 Q-2 -22 12 -16 L18 -8 Q8 -6 -8 -6 Z', '#E5392F');
    d.rect(-18, -10, 14, 6, 3, '#3A3A48', { w: 2.4 });
    d.line(14, -4, 22, -20, OUT, 4); d.line(22, -20, 30, -22, OUT, 3.6);
    d.circle(18, -10, 4.6, GOLD, { w: 2 });
    d.circle(0, 10, 7, '#8A94A8', { w: 2.4 });
  }),
  face('truck', 'Truck', d => {
    d.rect(-46, -26, 54, 40, 4, '#FF9F1C');
    d.path('M10 -14 L28 -14 Q34 -14 36 -8 L44 2 L44 14 L10 14 Z', '#2E5FBF');
    d.path('M14 -10 L28 -10 L36 -2 L14 -2 Z', GLASS, { w: 2.2 });
    d.line(-30, -26, -30, 14, OUT, 2.4); d.line(-14, -26, -14, 14, OUT, 2.4);
    d.rect(40, 6, 6, 6, 1.5, GOLD, { w: 1.8 });
    wheel(d, -28, 18, 11); wheel(d, -4, 18, 11); wheel(d, 28, 18, 11);
  }),
  face('train', 'Train', d => {
    d.rect(-34, -22, 60, 40, 6, '#2E7D5B');
    d.rect(-34, 6, 60, 8, 0, '#1F5A40', { w: 0 });
    d.rect(-24, -32, 14, 10, 3, '#33323F');
    d.rect(-30, -16, 22, 16, 3, GLASS, { w: 2.4 });
    d.rect(-4, -16, 22, 16, 3, GLASS, { w: 2.4 });
    d.path('M26 -4 L44 4 L44 18 L26 18 Z', '#E5392F');
    d.circle(36, 8, 3.4, GOLD, { w: 1.8 });
    d.rect(-40, 16, 86, 6, 2, '#6F7A8C', { w: 2.4 });
    wheel(d, -22, 24, 9); wheel(d, 0, 24, 9); wheel(d, 22, 24, 9);
  }),
  face('plane', 'Airplane', d => {
    d.rot(-25, 0, 0, () => {
      d.path('M-14 -2 L-30 -30 L-16 -30 L4 -4 Z', '#4F7BE0'); d.path('M-14 6 L-30 34 L-16 34 L4 8 Z', '#4F7BE0');
      d.path('M-44 2 L-52 -12 L-40 -12 L-28 -2 Z', '#E5392F');
      d.path('M-46 2 Q-40 -8 -10 -8 L28 -8 Q50 0 50 2 Q50 4 28 10 L-10 10 Q-40 10 -46 2 Z', '#EEF2FA');
      d.circle(-4, 0, 3, GLASS, { w: 1.8 }); d.circle(8, 0, 3, GLASS, { w: 1.8 }); d.circle(20, 0, 3, GLASS, { w: 1.8 });
      d.path('M32 -6 Q46 -4 48 2 Q40 0 32 2 Z', '#33323F', { w: 1.8 });
    });
  }),
  face('helicopter', 'Helicopter', d => {
    d.line(-30, -32, 30, -32, OUT, 5); d.line(-30, -32, 30, -32, '#C9D1DC', 2.2);
    d.line(0, -32, 0, -22, OUT, 4);
    d.path('M-44 -12 L-18 -4 L-18 4 L-40 0 Z', '#E5392F');
    d.line(-44, -20, -44, -4, OUT, 4);
    d.oval(0, 0, 28, 20, '#E5392F');
    d.path('M4 -14 Q26 -14 28 2 L4 2 Z', GLASS, { w: 2.4 });
    d.line(-24, 28, 22, 28, OUT, 4.4); d.line(-14, 18, -14, 28, OUT, 3); d.line(10, 18, 10, 28, OUT, 3);
    d.shine(-12, -8, 7, 2.6, 0.5);
  }),
  face('bicycle', 'Bicycle', d => {
    d.ring(-26, 16, 15, 3, '#4F7BE0'); d.ring(26, 16, 15, 3, '#4F7BE0');
    d.open('M-26 16 L-8 16 L-14 -10 L16 -10 L26 16 M-8 16 L16 -10', OUT, 6);
    d.open('M-26 16 L-8 16 L-14 -10 L16 -10 L26 16 M-8 16 L16 -10', '#E5392F', 3);
    d.line(16, -10, 12, -22, OUT, 3.4); d.line(8, -24, 20, -22, OUT, 3.4);
    d.rect(-24, -16, 20, 6, 3, '#33323F', { w: 2.2 });
    d.circle(-8, 16, 4.6, GOLD, { w: 2 });
  }),
  face('bus', 'Bus', d => {
    d.rect(-42, -28, 84, 46, 8, '#FFC21F');
    [-34, -16, 2, 20].forEach(x => d.rect(x, -20, 14, 14, 2, GLASS, { w: 2.2 }));
    d.rect(-42, 2, 84, 6, 0, '#E5392F', { w: 0 });
    d.rect(30, -22, 8, 26, 2, GLASS, { w: 2.2 });
    d.rect(-42, 10, 84, 4, 0, '#C99A18', { w: 0 });
    d.rect(36, 6, 6, 6, 1.5, W, { w: 1.8 });
    wheel(d, -22, 20, 11); wheel(d, 22, 20, 11);
  }),
  face('boat', 'Sailboat', d => {
    d.line(0, -38, 0, 14, OUT, 4.6);
    d.path('M4 -36 Q32 -14 30 8 L4 8 Z', '#EEF2FA');
    d.path('M-4 -26 Q-26 -8 -30 8 L-4 8 Z', '#FF6B8A');
    d.path('M-42 10 L42 10 Q36 30 20 32 L-20 32 Q-36 30 -42 10 Z', '#4F7BE0');
    d.open('M-34 18 L34 18', W, 2.2);
    d.star(0, -40, 6, 0.5, 5, GOLD, { w: 1.8 });
    d.open('M-46 38 Q-36 32 -26 38 Q-16 44 -6 38 Q4 32 14 38 Q24 44 34 38 Q40 34 46 38', '#7FD0FF', 3.4);
  }),
  face('tractor', 'Tractor', d => {
    d.rect(-6, -32, 28, 30, 4, '#2F8F2F');
    d.rect(0, -26, 16, 16, 2, GLASS, { w: 2.2 });
    d.path('M-44 -8 L-6 -8 L-6 12 L-44 12 Z', '#3FB03F'); 
    d.rect(-44, -12, 20, 8, 2, '#2F8F2F', { w: 2.4 });
    d.rect(-6, 0, 50, 14, 4, '#3FB03F');
    d.circle(-28, 24, 12, '#33323F'); d.circle(-28, 24, 6, GOLD, { w: 2 });
    d.circle(24, 18, 20, '#33323F'); d.circle(24, 18, 10, GOLD, { w: 2.4 });
    d.line(36, -4, 36, -14, OUT, 3);
  }),
  face('ambulance', 'Ambulance', d => {
    d.rect(-44, -22, 62, 40, 4, W);
    d.path('M18 -14 L34 -14 Q40 -14 42 -8 L46 2 L46 18 L18 18 Z', W);
    d.path('M22 -10 L34 -10 L40 -2 L22 -2 Z', GLASS, { w: 2.2 });
    d.rect(-14, -16, 8, 24, 2, '#E5392F', { w: 0 }); d.rect(-22, -8, 24, 8, 2, '#E5392F', { w: 0 });
    d.rect(-14, -32, 14, 10, 3, '#4FA6F0'); d.shine(-10, -29, 3, 1.4, 0.8);
    d.rect(-44, 8, 90, 4, 0, '#E5392F', { w: 0 });
    wheel(d, -26, 20, 10); wheel(d, 28, 20, 10);
  }),
  face('firetruck', 'Fire truck', d => {
    d.rect(-46, -14, 56, 30, 4, '#E5392F');
    d.path('M10 -22 L30 -22 Q36 -22 38 -14 L46 0 L46 16 L10 16 Z', '#E5392F');
    d.path('M16 -18 L30 -18 L38 -6 L16 -6 Z', GLASS, { w: 2.2 });
    d.line(-42, -22, 6, -34, OUT, 7); d.line(-42, -22, 6, -34, '#C9D1DC', 3.2);
    d.line(-34, -14, -34, -22, OUT, 3); d.line(-6, -14, -6, -26, OUT, 3);
    d.rect(-38, 0, 44, 4, 1, GOLD, { w: 0 });
    d.circle(24, -26, 4, '#4FA6F0', { w: 2 });
    wheel(d, -28, 20, 11); wheel(d, 24, 20, 11);
  }),
  face('scooter', 'Kick scooter', d => {
    d.circle(-30, 32, 9, '#33323F'); d.circle(-30, 32, 3.6, '#C9D1DC', { w: 1.6 });
    d.circle(30, 32, 9, '#33323F'); d.circle(30, 32, 3.6, '#C9D1DC', { w: 1.6 });
    d.rect(-36, 22, 52, 7, 3, '#FF6B8A');
    d.line(26, 30, 22, -26, OUT, 7); d.line(26, 30, 22, -26, '#C9D1DC', 3);
    d.line(10, -28, 38, -28, OUT, 6.4); d.line(10, -28, 38, -28, '#33323F', 3.2);
    d.circle(10, -28, 4, '#E5392F', { w: 2 }); d.circle(38, -28, 4, '#E5392F', { w: 2 });
  }),
  face('taxi', 'Taxi', d => {
    d.path('M-44 14 L-44 2 Q-42 -4 -30 -6 L-20 -20 Q-16 -24 -8 -24 L16 -24 Q24 -24 28 -18 L36 -6 Q46 -4 46 4 L46 14 Z', '#FFD23F');
    d.path('M-18 -6 L-11 -18 L-1 -18 L-1 -6 Z', GLASS, { w: 2.2 }); d.path('M4 -6 L4 -18 L16 -18 L24 -6 Z', GLASS, { w: 2.2 });
    d.rect(-10, -34, 22, 10, 3, W);
    d.rect(-6, -31, 5, 4, 0.5, OUT, { w: 0, flat: true }); d.rect(1, -31, 5, 4, 0.5, OUT, { w: 0, flat: true });
    [-38, -30, -22, 6, 14, 22].forEach((x, i) => d.rect(x, 6, 4, 4, 0, i % 2 ? W : OUT, { w: 0, flat: true }));
    wheel(d, -26, 18, 11); wheel(d, 26, 18, 11);
  }),
  face('submarine', 'Submarine', d => {
    d.rect(4, -34, 12, 14, 3, '#E0A82A'); d.line(8, -34, 8, -42, OUT, 3); d.line(8, -42, 18, -42, OUT, 3);
    d.oval(0, 0, 42, 22, '#F2B93B');
    d.path('M38 -8 L50 -14 L50 14 L38 8 Z', '#C98A1B');
    [-22, -4, 14].forEach(x => { d.circle(x, -2, 6.5, GLASS, { w: 2.6 }); d.shine(x - 2, -4, 1.8, 2, 0.8); });
    d.rect(-14, 12, 32, 5, 2, '#C98A1B', { w: 0 });
    d.circle(-46, 6, 5, '#7FD0FF', { w: 0, alpha: 0.7 }); d.circle(-40, -4, 3.2, '#7FD0FF', { w: 0, alpha: 0.7 });
    d.shine(-18, -14, 12, 2.6, 0.5);
  }),
  face('balloon', 'Hot-air balloon', d => {
    d.path('M0 -46 Q-38 -44 -36 -12 Q-34 8 -12 22 L12 22 Q34 8 36 -12 Q38 -44 0 -46 Z', '#E5392F');
    d.path('M0 -46 Q-16 -40 -14 -10 Q-12 10 -6 22 L6 22 Q12 10 14 -10 Q16 -40 0 -46 Z', GOLD, { w: 2.4 });
    d.open('M-34 -14 Q0 -6 34 -14', '#B5122F', 2.4);
    d.line(-10, 22, -10, 32, OUT, 2.4); d.line(10, 22, 10, 32, OUT, 2.4);
    d.rect(-13, 32, 26, 14, 3, '#B5651D');
    d.shine(-24, -22, 4, 8, 0.45);
  }),
  face('tram', 'Tram', d => {
    d.line(-30, -40, 30, -40, OUT, 3);
    d.line(0, -40, 0, -26, OUT, 3.4); d.path('M-8 -26 L0 -32 L8 -26 Z', '#6F7A8C', { w: 2.2 });
    d.rect(-42, -24, 84, 40, 10, '#2E9E4A');
    d.rect(-42, 2, 84, 6, 0, W, { w: 0 });
    [-34, -14, 6, 24].forEach(x => d.rect(x, -16, 12, 14, 3, GLASS, { w: 2.2 }));
    d.circle(-38, 10, 3, GOLD, { w: 1.6 }); d.circle(38, 10, 3, '#E5392F', { w: 1.6 });
    d.rect(-40, 16, 80, 6, 2, '#6F7A8C', { w: 2.4 });
    wheel(d, -24, 26, 8); wheel(d, 24, 26, 8);
  }),
  face('sled', 'Rocket sled', d => {
    d.open('M-44 34 L44 34', '#8A94A8', 4);
    d.path('M-42 28 Q-26 -2 -2 -2 L40 -2 L46 6 Q40 26 30 28 Z', '#7A5CE0');
    d.path('M-20 6 Q-14 -2 -2 -2 L10 -2 L10 12 L-20 12 Z', GLASS, { w: 2.4 });
    d.path('M-40 12 L-52 18 L-40 26 Z', '#FF6B3F', { w: 2.2 });
    d.path('M-44 16 L-50 18 L-44 22 Z', '#FFE08A', { w: 0, flat: true });
    d.line(-30, 28, -30, 34, OUT, 3); d.line(26, 28, 26, 34, OUT, 3);
    d.star(26, 12, 7, 0.45, 5, GOLD, { w: 1.8 });
  }),
];
