import { cardAt, cardRect, computeBoardLayout, CARD_RATIO, MAX_CARD_W } from '../components/boardLayout';
import { clamp01, easeInOut, flipMatrix, flipPose, flipProgress, shakeOffset } from '../components/flipMath';
import { BOARDS } from '../MemoryConfig';
import { BOARD_IDS } from '../MemoryTypes';

describe('board layout', () => {
  const sizes: Array<[string, number, number]> = [['small phone', 360, 640 - 120], ['phone', 412, 892 - 140], ['tablet', 800, 1280 - 160]];
  it('fits every board inside the area with 5:7 cards, on phones and tablets, with no overlap', () => {
    for (const [, w, h] of sizes) for (const id of BOARD_IDS) {
      const b = BOARDS[id]; const l = computeBoardLayout(8, 100, w - 16, h, b.rows, b.cols);
      expect(l.cols * l.rows).toBe(b.rows * b.cols);
      expect(l.cardW / l.cardH).toBeCloseTo(CARD_RATIO, 5);
      expect(l.cardW).toBeLessThanOrEqual(MAX_CARD_W + 0.001);
      expect(l.x0).toBeGreaterThanOrEqual(8 - 0.01); expect(l.x0 + l.gridW).toBeLessThanOrEqual(w - 8 + 0.01);
      expect(l.y0).toBeGreaterThanOrEqual(100 - 0.01); expect(l.y0 + l.gridH).toBeLessThanOrEqual(100 + h + 0.01);
      const n = b.rows * b.cols;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const a = cardRect(l, i); const c = cardRect(l, j);
        const overlap = a.x < c.x + c.w - 0.01 && c.x < a.x + a.w - 0.01 && a.y < c.y + c.h - 0.01 && c.y < a.y + a.h - 0.01;
        expect(overlap).toBe(false);
      }
    }
  });
  it('the 6x6 board stays readable on a 360x640 screen and scales up on tablets', () => {
    const small = computeBoardLayout(8, 110, 344, 640 - 110 - 16, 6, 6);
    expect(small.cardW).toBeGreaterThan(44);
    const tablet = computeBoardLayout(8, 110, 784, 1100, 6, 6);
    expect(tablet.cardW).toBeGreaterThan(small.cardW * 1.8);
  });
  it('picks the portrait-friendly orientation for wide specs (2x3 becomes 3 rows by 2 columns on a phone)', () => {
    const l = computeBoardLayout(8, 100, 344, 480, 2, 3);
    expect(l.rows).toBe(3); expect(l.cols).toBe(2);
  });
  it('hit-tests cards and gutters and rejects points outside the grid', () => {
    const l = computeBoardLayout(8, 100, 344, 480, 4, 4);
    for (let i = 0; i < 16; i++) { const r = cardRect(l, i); expect(cardAt(l, r.cx, r.cy, 16)).toBe(i); }
    const a = cardRect(l, 0); const b = cardRect(l, 1);
    const gutter = cardAt(l, (a.x + a.w + b.x) / 2 - 0.5, a.cy, 16);
    expect([0, 1]).toContain(gutter);
    expect(cardAt(l, 0, 0, 16)).toBe(-1);
    expect(cardAt(l, l.x0 + l.gridW + 40, l.y0 + 5, 16)).toBe(-1);
    expect(cardAt(l, l.x0 + 3, l.y0 + l.gridH + 40, 16)).toBe(-1);
  });
});

describe('flip animation maths', () => {
  it('switches face exactly at the midpoint and never mirrors (scaleX stays non-negative)', () => {
    expect(flipPose(0).face).toBe('back'); expect(flipPose(0.49).face).toBe('back');
    expect(flipPose(0.51).face).toBe('front'); expect(flipPose(1).face).toBe('front');
    for (let t = 0; t <= 1.0001; t += 0.01) expect(flipPose(t).scaleX).toBeGreaterThanOrEqual(0);
    expect(flipPose(0).scaleX).toBeCloseTo(1, 6); expect(flipPose(1).scaleX).toBeCloseTo(1, 6);
    expect(flipPose(0.5).scaleX).toBeLessThan(1e-6);
  });
  it('lifts the card mid flip, flips the perspective sign with the face, and is continuous at rest', () => {
    expect(flipPose(0.5).lift).toBeCloseTo(1, 6); expect(flipPose(0).lift).toBeCloseTo(0, 6); expect(flipPose(1).lift).toBeCloseTo(0, 6);
    expect(flipPose(0.25).persp).toBeGreaterThan(0); expect(flipPose(0.75).persp).toBeLessThan(0);
    const m = flipMatrix(flipPose(0), 100);
    expect(m).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
    expect(flipMatrix(flipPose(1), 100)[6]).toBeCloseTo(0, 5);
  });
  it('progress eases from start to end and honours delay and zero duration', () => {
    expect(flipProgress(0, 1, 1000, 400, 0, 900)).toBe(0);
    expect(flipProgress(0, 1, 1000, 400, 0, 1200)).toBeCloseTo(0.5, 6);
    expect(flipProgress(0, 1, 1000, 400, 0, 1400)).toBe(1);
    expect(flipProgress(0, 1, 1000, 400, 200, 1100)).toBe(0);
    expect(flipProgress(1, 0, 1000, 400, 0, 5000)).toBe(0);
    expect(flipProgress(0, 1, 1000, 0, 0, 1000)).toBe(1);
    expect(easeInOut(-1)).toBe(0); expect(easeInOut(2)).toBe(1); expect(clamp01(0.3)).toBe(0.3);
  });
  it('the mismatch shake is bounded and damps to zero', () => {
    let peak = 0;
    for (let t = 0; t <= 1; t += 0.01) peak = Math.max(peak, Math.abs(shakeOffset(t, 10)));
    expect(peak).toBeLessThanOrEqual(10); expect(peak).toBeGreaterThan(4);
    expect(Math.abs(shakeOffset(1, 10))).toBeLessThan(1e-9);
  });
});
