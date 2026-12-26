import type { CardFace } from '../CardArtTypes';
import { face, OUT } from './shapes';

const W = '#FFFFFF';
const GOLD = '#FFD23F';

export const SPORTS: CardFace[] = [
  face('soccer', 'Soccer ball', d => {
    d.circle(0, 0, 38, W);
    d.poly([0, -14, 13, -4, 8, 11, -8, 11, -13, -4], OUT, { flat: true, w: 2 });
    d.open('M0 -14 L0 -36 M13 -4 L34 -12 M8 11 L22 30 M-8 11 L-22 30 M-13 -4 L-34 -12', OUT, 2.6);
    d.poly([-6, -36, 6, -36, 12, -30, -12, -30], OUT, { flat: true, w: 1.6 });
    d.poly([30, -18, 36, -8, 34, 2, 28, -4], OUT, { flat: true, w: 1.6 });
    d.poly([-30, -18, -36, -8, -34, 2, -28, -4], OUT, { flat: true, w: 1.6 });
    d.poly([-8, 34, 8, 34, 14, 28, -14, 28], OUT, { flat: true, w: 1.6 });
    d.shine(-18, -22, 8, 3, 0.6);
  }),
  face('basketball', 'Basketball', d => {
    d.circle(0, 0, 38, '#F2802A');
    d.open('M-38 0 L38 0 M0 -38 L0 38 M-27 -27 Q-12 0 -27 27 M27 -27 Q12 0 27 27', OUT, 2.8);
    d.shine(-16, -22, 8, 3, 0.45);
  }),
  face('tennis', 'Tennis racket', d => {
    d.rot(-40, 0, 0, () => {
      d.rect(-5, 12, 10, 36, 4, '#3A3A48');
      d.rect(-5, 22, 10, 4, 0, GOLD, { w: 0, flat: true });
      d.line(0, 8, 0, 16, OUT, 6);
      d.oval(0, -14, 22, 28, '#EEF2FA', { w: 3.6 });
      d.oval(0, -14, 17, 23, '#C8F26A', { w: 0, flat: true, alpha: 0.4 });
      [-10, -5, 0, 5, 10].forEach(x => d.line(x, -34, x, 6, OUT, 1.2));
      [-26, -18, -10, -2, 6].forEach(y => d.line(-16, y, 16, y, OUT, 1.2));
      d.strokeOval(0, -14, 22, 28, 3.6);
    });
    d.circle(26, 24, 11, '#C8F26A'); d.open('M17 20 Q26 24 18 32 M34 18 Q27 24 33 32', W, 2.4);
  }),
  face('baseball', 'Baseball bat and ball', d => {
    d.rot(40, 0, 0, () => {
      d.path('M-6 -44 L6 -44 L8 8 L5 40 L-5 40 L-8 8 Z', '#D9A066');
      d.rect(-6, 36, 12, 8, 3, '#7A4F2A', { w: 2.4 });
      d.line(-3, -40, -3, 6, '#F3D3A0', 2);
    });
    d.circle(-22, 22, 15, W);
    d.open('M-30 14 Q-24 22 -30 30 M-14 14 Q-20 22 -14 30', '#E5392F', 2.4);
  }),
  face('golf', 'Golf ball and flag', d => {
    d.oval(0, 36, 36, 8, '#4CAF50');
    d.line(8, 34, 8, -38, OUT, 4.6); d.line(8, 34, 8, -38, '#EEF2FA', 2);
    d.path('M10 -38 L38 -28 L10 -18 Z', '#E5392F');
    d.circle(-12, 22, 12, W);
    [[-16, 18], [-9, 18], [-12, 25], [-18, 25], [-6, 25]].forEach(([x, y]) => d.dot(x, y, 1.2, '#9AA6BA'));
    d.rect(-16, 32, 8, 4, 2, '#F2D76A', { w: 2 });
  }),
  face('bowling', 'Bowling ball and pin', d => {
    d.path('M18 -42 Q8 -40 8 -30 Q8 -22 12 -16 Q4 -4 4 12 Q4 32 22 32 Q40 32 40 12 Q40 -4 32 -16 Q36 -22 36 -30 Q36 -40 26 -42 Z', W);
    d.open('M10 -22 L34 -22 M6 4 L38 4', '#E5392F', 4);
    d.circle(-16, 16, 20, '#4F2FA3');
    d.dot(-22, 10, 2.8, '#1B0F3A'); d.dot(-14, 8, 2.8, '#1B0F3A'); d.dot(-17, 18, 2.8, '#1B0F3A');
    d.shine(-26, 4, 4, 6, 0.4);
  }),
  face('dumbbell', 'Dumbbell', d => {
    d.rect(-24, -4, 48, 8, 3, '#8A94A8', { w: 2.6 });
    d.rect(-38, -22, 12, 44, 4, '#33323F'); d.rect(26, -22, 12, 44, 4, '#33323F');
    d.rect(-46, -14, 9, 28, 3, '#E5392F'); d.rect(37, -14, 9, 28, 3, '#E5392F');
    d.shine(-32, -14, 2, 8, 0.4); d.shine(32, -14, 2, 8, 0.4);
  }),
  face('trophy', 'Trophy', d => {
    d.open('M-24 -22 Q-44 -22 -36 0 Q-30 10 -18 8 M24 -22 Q44 -22 36 0 Q30 10 18 8', OUT, 8);
    d.open('M-24 -22 Q-44 -22 -36 0 Q-30 10 -18 8 M24 -22 Q44 -22 36 0 Q30 10 18 8', GOLD, 4);
    d.path('M-26 -34 L26 -34 Q26 14 4 20 L4 30 L-4 30 L-4 20 Q-26 14 -26 -34 Z', GOLD);
    d.rect(-18, 30, 36, 6, 2, '#C99A18');
    d.rect(-24, 36, 48, 9, 3, '#7A4F2A');
    d.star(0, -12, 11, 0.45, 5, W, { w: 2 });
    d.shine(-16, -22, 3, 10, 0.6);
  }),
  face('medal', 'Medal', d => {
    d.poly([-24, -46, -8, -46, 6, -10, -10, -10], '#E5392F');
    d.poly([24, -46, 8, -46, -6, -10, 10, -10], '#2E5FBF');
    d.circle(0, 14, 26, GOLD);
    d.circle(0, 14, 19, '#FFE58A', { w: 2 });
    d.star(0, 14, 13, 0.46, 5, '#E0A82A', { w: 2 });
    d.shine(-12, 2, 3, 8, 0.5);
  }),
  face('skateboard', 'Skateboard', d => {
    d.path('M-46 -8 Q-44 -14 -38 -12 Q-30 2 -22 4 L22 4 Q30 2 38 -12 Q44 -14 46 -8 Q44 10 28 10 L-28 10 Q-44 10 -46 -8 Z', '#FF6B8A');
    d.open('M-24 6 L24 6', W, 2);
    d.star(0, 7, 3, 0.5, 4, GOLD, { w: 0 });
    d.circle(-24, 22, 9, GOLD); d.circle(24, 22, 9, GOLD);
    d.circle(-24, 22, 3.4, OUT, { w: 0 }); d.circle(24, 22, 3.4, OUT, { w: 0 });
    d.line(-24, 10, -24, 14, OUT, 4); d.line(24, 10, 24, 14, OUT, 4);
  }),
  face('helmet', 'Sports helmet', d => {
    d.path('M-38 10 Q-40 -34 0 -36 Q40 -34 38 10 L38 22 Q28 20 24 12 L-24 12 Q-28 20 -38 22 Z', '#2E5FBF');
    d.path('M-6 -36 L6 -36 L8 12 L-8 12 Z', W, { w: 2.4 });
    d.rect(-30, 12, 60, 8, 3, '#33323F', { w: 2.6 });
    d.open('M-24 22 L-24 34 M24 22 L24 34', OUT, 3);
    d.line(-30, 28, 30, 28, '#8A94A8', 3);
    d.shine(-22, -18, 6, 3, 0.5);
  }),
  face('whistle', 'Whistle', d => {
    d.open('M-32 -4 Q-46 -30 -16 -36 L10 -34', OUT, 5);
    d.circle(-8, 10, 24, '#C9D1DC');
    d.rect(-8, -14, 46, 18, 8, '#C9D1DC');
    d.rect(18, -14, 20, 5, 2, '#8A94A8', { w: 0 });
    d.circle(-8, 10, 12, '#33323F'); d.circle(-8, 10, 6, '#8A94A8', { w: 2 });
    d.circle(8, 10, 3, '#FFD23F', { w: 2 });
    d.shine(-20, -2, 6, 3, 0.6);
  }),
  face('glove', 'Boxing glove', d => {
    d.path('M-26 -4 Q-34 -40 2 -42 Q40 -42 38 -4 Q38 12 28 18 L28 32 L-14 32 L-14 18 Q-26 12 -26 -4 Z', '#E5392F');
    d.path('M-14 16 L-14 32 L28 32 L28 16 Z', W, { w: 2.6 });
    d.open('M-6 24 L22 24', '#C9D1DC', 2.2);
    d.path('M-26 -4 Q-34 8 -18 14 Q-8 12 -6 2 Z', '#B5122F', { w: 2.4 });
    d.shine(6, -30, 14, 3, 0.45);
  }),
  face('shuttlecock', 'Shuttlecock', d => {
    d.path('M-12 -8 L-34 -44 Q0 -52 34 -44 L12 -8 Z', W);
    d.open('M-6 -8 L-16 -46 M0 -8 L0 -48 M6 -8 L16 -46', '#9AA6BA', 2);
    d.open('M-24 -30 Q0 -24 24 -30', '#E5392F', 2.4);
    d.path('M-12 -8 Q-16 4 0 8 Q16 4 12 -8 Z', '#2E5FBF');
    d.circle(0, 14, 14, '#F4DCA8');
    d.shine(-6, 8, 4, 3, 0.7);
  }),
  face('pingpong', 'Table tennis paddle', d => {
    d.rot(30, 0, 0, () => {
      d.rect(-5, 14, 10, 32, 4, '#D9A066');
      d.rect(-5, 14, 10, 5, 0, '#7A4F2A', { w: 0, flat: true });
      d.circle(0, -12, 28, '#E5392F');
      d.circle(0, -12, 22, '#B5122F', { w: 0, flat: true });
      d.shine(-10, -26, 8, 3, 0.4);
    });
    d.circle(26, 24, 10, W); d.shine(22, 20, 3, 2, 0.6);
  }),
  face('dart', 'Dart target', d => {
    d.circle(0, 0, 40, W);
    d.circle(0, 0, 40, '#33323F', { flat: true });
    d.circle(0, 0, 33, '#E5392F', { w: 2 }); d.circle(0, 0, 24, W, { w: 2 }); d.circle(0, 0, 15, '#E5392F', { w: 2 }); d.circle(0, 0, 6, '#2E9E4A', { w: 2 });
    d.line(2, -2, 38, -38, OUT, 5); d.line(2, -2, 38, -38, '#C9D1DC', 2);
    d.poly([34, -42, 46, -46, 42, -34, 38, -34, 34, -38], '#FFD23F', { w: 2 });
  }),
  face('ski', 'Skis', d => {
    d.rot(-18, 0, 0, () => {
      d.path('M-12 40 L-12 -34 Q-12 -46 -6 -46 Q0 -46 0 -34 L0 40 Z', '#2E5FBF');
      d.path('M12 40 L12 -34 Q12 -46 18 -46 Q24 -46 24 -34 L24 40 Z', '#E5392F');
      d.rect(-14, 2, 16, 8, 3, '#33323F', { w: 2.4 }); d.rect(10, 2, 16, 8, 3, '#33323F', { w: 2.4 });
      d.star(-6, -22, 4, 0.5, 4, W, { w: 0 }); d.star(18, -22, 4, 0.5, 4, W, { w: 0 });
    });
    d.line(-36, 40, -20, -24, OUT, 3); d.circle(-38, 42, 4, '#C9D1DC', { w: 2 });
  }),
  face('hockey', 'Hockey stick and puck', d => {
    d.open('M-30 -44 L8 22 Q10 30 22 30 L34 30', OUT, 9);
    d.open('M-30 -44 L8 22 Q10 30 22 30 L34 30', '#D9A066', 5);
    d.open('M-24 -34 L-18 -24', '#2E5FBF', 5);
    d.oval(-12, 40, 14, 5, '#33323F', { w: 2.4 });
    d.rect(-26, 34, 28, 6, 3, '#33323F', { w: 2.6 });
    d.shine(-16, 34, 4, 1.2, 0.5);
  }),
];
