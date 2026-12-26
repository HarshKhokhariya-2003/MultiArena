import type { CardFace } from '../CardArtTypes';
import { face, OUT } from './shapes';

const W = '#FFFFFF';
const GOLD = '#FFD23F';
const RED = '#E5392F';
const BLUE = '#2F7BE5';

export const ARCADE: CardFace[] = [
  face('joystick', 'Joystick', d => {
    d.rect(-40, 14, 80, 28, 8, '#33323F');
    d.rect(-34, 18, 68, 6, 3, '#4B4A5C', { w: 0 });
    d.circle(-26, 32, 5, RED, { w: 2 }); d.circle(26, 32, 5, GOLD, { w: 2 }); d.circle(14, 32, 5, '#4FA6F0', { w: 2 });
    d.line(0, 16, 0, -14, OUT, 9); d.line(0, 16, 0, -14, '#C9D1DC', 4.4);
    d.circle(0, -26, 17, RED);
    d.shine(-6, -32, 6, 3.4, 0.6);
    d.oval(0, 16, 14, 4, '#1F1E29', { w: 2 });
  }),
  face('gamepad', 'Game pad', d => {
    d.path('M-30 -22 L30 -22 Q46 -22 48 -2 L50 26 Q50 40 38 38 Q28 36 22 24 L-22 24 Q-28 36 -38 38 Q-50 40 -50 26 L-48 -2 Q-46 -22 -30 -22 Z', '#4F5BD9');
    d.rect(-36, -8, 8, 24, 2, '#1F1E29', { w: 2 }); d.rect(-44, 0, 24, 8, 2, '#1F1E29', { w: 2 });
    d.circle(28, -6, 5.4, RED, { w: 2.2 }); d.circle(38, 4, 5.4, GOLD, { w: 2.2 }); d.circle(28, 14, 5.4, '#4CD07A', { w: 2.2 }); d.circle(18, 4, 5.4, '#4FA6F0', { w: 2.2 });
    d.rect(-8, 2, 6, 4, 2, '#1F1E29', { w: 1.4 }); d.rect(2, 2, 6, 4, 2, '#1F1E29', { w: 1.4 });
    d.shine(-22, -18, 12, 2.6, 0.4);
  }),
  face('pong', 'Paddle and ball', d => {
    d.rect(-40, -34, 8, 36, 4, BLUE); d.rect(32, -2, 8, 36, 4, RED);
    d.circle(4, 4, 8, W);
    d.open('M-6 12 L-22 22 M-10 8 L-26 14', '#8FB8FF', 2.6);
    [-38, -22, -6, 10, 26].forEach(y => d.rect(-1.5, y, 3, 9, 1, '#C9D1DC', { w: 0, flat: true }));
  }),
  face('puck', 'Hockey puck', d => {
    d.oval(0, 14, 36, 14, '#1F1E29');
    d.rect(-36, 2, 72, 14, 0, '#1F1E29', { w: 0 });
    d.oval(0, 2, 36, 14, '#4B4A5C');
    d.oval(0, 2, 28, 9, '#33323F', { w: 2 });
    d.open('M-36 2 L-36 14 M36 2 L36 14', OUT, 3.4);
    d.shine(-14, -2, 10, 2.2, 0.35);
    d.line(30, -30, 6, -8, '#FF6B3F', 4); d.line(36, -22, 16, -4, GOLD, 2.6);
  }),
  face('spinner', 'Spinner top', d => {
    [0, 120, 240].forEach(deg => d.rot(deg, 0, 0, () => { d.rect(-9, -42, 18, 36, 9, deg === 0 ? RED : deg === 120 ? GOLD : BLUE); d.circle(0, -34, 4, W, { w: 1.8 }); }));
    d.circle(0, 0, 14, W); d.circle(0, 0, 6, '#C9D1DC', { w: 2 });
    d.shine(-4, -4, 3, 1.8, 0.8);
  }),
  face('sumo', 'Sumo wrestler', d => {
    d.circle(0, -30, 13, '#F2C29A'); d.path('M-12 -34 Q0 -48 12 -34 Q12 -40 0 -42 Q-12 -40 -12 -34 Z', OUT, { flat: true, w: 0 });
    d.eye(-5, -28, 2); d.eye(5, -28, 2);
    d.oval(0, 6, 34, 28, '#F2C29A');
    d.path('M-34 14 L34 14 L28 34 L-28 34 Z', '#2E9E4A');
    d.rect(-34, 10, 68, 7, 2, GOLD, { w: 2.2 });
    d.circle(-9, 2, 2, '#C98A5A', { w: 0, flat: true }); d.circle(9, 2, 2, '#C98A5A', { w: 0, flat: true });
    d.open('M-34 -2 Q-44 0 -44 12 M34 -2 Q44 0 44 12', OUT, 8); d.open('M-34 -2 Q-44 0 -44 12 M34 -2 Q44 0 44 12', '#F2C29A', 4);
  }),
  face('racecar', 'Race car', d => {
    d.rect(-44, -10, 8, 24, 2, '#33323F'); d.rect(-48, -16, 12, 6, 2, RED, { w: 2.2 });
    d.path('M-40 10 L-20 -10 L6 -10 L14 -22 L24 -22 L30 -10 L46 4 L46 14 L-40 14 Z', RED);
    d.path('M-4 -10 L4 -18 L16 -18 L18 -10 Z', '#A9DDFF', { w: 2 });
    d.rect(-40, 4, 86, 4, 0, W, { w: 0 });
    d.circle(-26, 18, 12, '#33323F'); d.circle(26, 18, 12, '#33323F'); d.circle(-26, 18, 5, GOLD, { w: 1.8 }); d.circle(26, 18, 5, GOLD, { w: 1.8 });
    d.circle(0, 4, 5, W, { w: 1.8 }); d.dot(0, 4, 2, OUT);
    d.open('M-48 30 L-30 30 M-48 36 L-24 36', '#8FB8FF', 2.4);
  }),
  face('goal', 'Goal net', d => {
    d.open('M-40 40 L-40 -22 L40 -22 L40 40', OUT, 8); d.open('M-40 40 L-40 -22 L40 -22 L40 40', W, 4);
    for (let x = -30; x <= 30; x += 10) d.line(x, -20, x, 38, '#9AA6BA', 1.4);
    for (let y = -10; y <= 30; y += 10) d.line(-38, y, 38, y, '#9AA6BA', 1.4);
    d.circle(8, 22, 12, W); d.poly([8, 16, 14, 21, 12, 28, 4, 28, 2, 21], OUT, { flat: true, w: 1.4 });
  }),
  face('hoop', 'Basketball hoop', d => {
    d.rect(-34, -42, 68, 44, 4, W);
    d.open('M-14 -4 L-14 -26 L14 -26 L14 -4', RED, 3.4);
    d.oval(0, 6, 22, 6, '#FF8A3F', { w: 3 });
    d.path('M-20 8 L-12 34 L12 34 L20 8', '#FFFFFF', { flat: true, alpha: 0.35, w: 2.2 });
    d.open('M-14 14 L8 34 M-6 10 L12 28 M6 10 L-8 34 M14 14 L-6 34', '#EEF2FA', 2);
    d.circle(24, -14, 9, '#F2802A', { w: 2.4 }); d.open('M15 -14 L33 -14', OUT, 1.8);
  }),
  face('knight', 'Chess knight', d => {
    d.path('M-22 38 L-18 18 Q-34 8 -30 -8 Q-20 -22 -6 -36 L-2 -44 L6 -34 Q32 -28 28 4 Q26 18 20 20 L22 38 Z', '#F2E4C8');
    d.path('M-30 -8 Q-34 -2 -24 2 L-18 -6 Z', '#F2E4C8', { w: 2.4 });
    d.eye(-6, -22, 2.8);
    d.open('M0 -34 Q14 -22 10 2 M6 -34 Q20 -22 18 -2', '#C9A66B', 2.6);
    d.rect(-30, 34, 60, 10, 4, '#C9A66B');
    d.dot(-24, -10, 1.4);
  }),
  face('connect4', 'Connect four disc', d => {
    d.rect(-42, -40, 84, 80, 8, BLUE);
    [-24, 0, 24].forEach(x => [-22, 0, 22].forEach(y => d.circle(x, y, 9, '#1B2A6B', { w: 2 })));
    d.circle(-24, -22, 8, RED, { w: 2 }); d.circle(0, 0, 8, GOLD, { w: 2 }); d.circle(24, 22, 8, RED, { w: 2 }); d.circle(0, 22, 8, GOLD, { w: 2 }); d.circle(-24, 22, 8, RED, { w: 2 });
    d.shine(-34, -34, 3, 1.6, 0.5);
  }),
  face('dice', 'Dice', d => {
    d.rot(-12, 0, 0, () => {
      d.rect(-32, -32, 64, 64, 14, W);
      [[-16, -16], [16, -16], [0, 0], [-16, 16], [16, 16]].forEach(([x, y]) => d.circle(x, y, 6, RED, { w: 0 }));
      d.shine(-24, -26, 6, 2.6, 0.7);
    });
  }),
  face('golfflag', 'Golf flag', d => {
    d.oval(0, 38, 36, 8, '#2E9E4A'); d.oval(0, 38, 8, 3, OUT, { w: 0, flat: true });
    d.line(0, 38, 0, -40, OUT, 5.4); d.line(0, 38, 0, -40, W, 2.4);
    d.path('M0 -40 L34 -28 L0 -16 Z', RED);
    d.circle(22, 34, 6, W);
  }),
  face('coin', 'Coin', d => {
    d.circle(0, 0, 38, GOLD);
    d.circle(0, 0, 30, '#E0A82A', { w: 2.4 });
    d.star(0, 0, 20, 0.45, 5, '#FFE58A', { w: 2.4 });
    d.shine(-18, -20, 5, 12, 0.5);
  }),
  face('heart', 'Heart life', d => {
    d.path('M0 40 Q-46 8 -40 -14 Q-34 -38 -12 -36 Q-2 -34 0 -22 Q2 -34 12 -36 Q34 -38 40 -14 Q46 8 0 40 Z', '#EF3B5A');
    d.shine(-24, -18, 6, 10, 0.55);
  }),
  face('bonus', 'Bonus star', d => {
    d.star(0, 2, 44, 0.5, 5, '#FF9F1C', { w: 3.4 });
    d.star(0, 2, 24, 0.5, 5, GOLD, { w: 2.4 });
    d.open('M-40 -34 L-34 -28 M40 -34 L34 -28 M0 -48 L0 -42', GOLD, 3);
    d.shine(-10, -14, 4, 2, 0.7);
  }),
  face('arcadecrown', 'Champion crown', d => {
    d.path('M-40 22 L-44 -24 L-20 -2 L0 -36 L20 -2 L44 -24 L40 22 Z', '#B05CD6');
    d.rect(-42, 18, 84, 14, 4, '#7A3FA8');
    d.circle(-44, -26, 5, GOLD, { w: 2.2 }); d.circle(0, -40, 5.4, GOLD, { w: 2.2 }); d.circle(44, -26, 5, GOLD, { w: 2.2 });
    d.star(0, 2, 12, 0.45, 5, GOLD, { w: 2 });
    d.shine(-24, 4, 4, 6, 0.4);
  }),
  face('cup', 'Trophy cup', d => {
    d.path('M-24 -30 L24 -30 L20 8 Q16 18 6 20 L6 28 L-6 28 L-6 20 Q-16 18 -20 8 Z', '#C9D1DC');
    d.open('M-24 -22 Q-42 -22 -34 -2 Q-30 6 -20 4 M24 -22 Q42 -22 34 -2 Q30 6 20 4', OUT, 7); d.open('M-24 -22 Q-42 -22 -34 -2 Q-30 6 -20 4 M24 -22 Q42 -22 34 -2 Q30 6 20 4', '#C9D1DC', 3.2);
    d.rect(-18, 28, 36, 8, 2, '#8A94A8'); d.rect(-24, 36, 48, 9, 3, '#33323F');
    d.star(0, -10, 10, 0.45, 5, '#4FA6F0', { w: 2 });
    d.shine(-14, -22, 3, 10, 0.6);
  }),
  face('ttt', 'Tic-tac-toe', d => {
    d.open('M-14 -40 L-14 40 M14 -40 L14 40 M-40 -14 L40 -14 M-40 14 L40 14', OUT, 9); d.open('M-14 -40 L-14 40 M14 -40 L14 40 M-40 -14 L40 -14 M-40 14 L40 14', '#EEF2FA', 5);
    d.open('M-36 -36 L-20 -20 M-20 -36 L-36 -20', RED, 5.4);
    d.ring(0, 0, 8, 5.4, BLUE); d.ring(28, 28, 8, 5.4, BLUE);
    d.open('M20 -36 L36 -20 M36 -36 L20 -20', RED, 5.4);
  }),
];
