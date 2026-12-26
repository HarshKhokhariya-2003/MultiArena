/** Pure grid layout and hit-testing for the Memory Match board (unit tested, no Skia). */
export const CARD_RATIO = 5 / 7; // width / height
export const MAX_CARD_W = 190;

export interface BoardLayout {
  cols: number;
  rows: number;
  cardW: number;
  cardH: number;
  gap: number;
  /** Top-left of the card grid. */
  x0: number;
  y0: number;
  /** Bounding box of the grid (for the play mat). */
  gridW: number;
  gridH: number;
}

/** Fits `count` cards (5:7) into the rectangle, trying both orientations of the grid and keeping the larger cards. */
export function computeBoardLayout(areaX: number, areaY: number, areaW: number, areaH: number, rows: number, cols: number): BoardLayout {
  const fit = (r: number, c: number): BoardLayout => {
    let gap = 6;
    let cardW = 0;
    for (let k = 0; k < 3; k++) {
      const byW = (areaW - (c + 1) * gap) / c;
      const byH = ((areaH - (r + 1) * gap) / r) * CARD_RATIO;
      cardW = Math.max(8, Math.min(byW, byH, MAX_CARD_W));
      gap = Math.max(4, Math.min(16, cardW * 0.1));
    }
    const cardH = cardW / CARD_RATIO;
    const gridW = c * cardW + (c - 1) * gap;
    const gridH = r * cardH + (r - 1) * gap;
    return { cols: c, rows: r, cardW, cardH, gap, gridW, gridH, x0: areaX + (areaW - gridW) / 2, y0: areaY + (areaH - gridH) / 2 };
  };
  const a = fit(rows, cols);
  if (rows === cols) return a;
  const b = fit(cols, rows);
  return b.cardW > a.cardW + 0.01 ? b : a;
}

export const cardRect = (l: BoardLayout, i: number): { x: number; y: number; w: number; h: number; cx: number; cy: number } => {
  const col = i % l.cols; const row = Math.floor(i / l.cols);
  const x = l.x0 + col * (l.cardW + l.gap); const y = l.y0 + row * (l.cardH + l.gap);
  return { x, y, w: l.cardW, h: l.cardH, cx: x + l.cardW / 2, cy: y + l.cardH / 2 };
};

/** Card under a touch point (the gutters belong to the nearest card), or -1 outside the grid. */
export function cardAt(l: BoardLayout, px: number, py: number, count: number): number {
  const pad = l.gap / 2 + 2;
  const fx = px - l.x0; const fy = py - l.y0;
  if (fx < -pad || fy < -pad || fx > l.gridW + pad || fy > l.gridH + pad) return -1;
  const col = Math.min(l.cols - 1, Math.max(0, Math.floor((fx + l.gap / 2) / (l.cardW + l.gap))));
  const row = Math.min(l.rows - 1, Math.max(0, Math.floor((fy + l.gap / 2) / (l.cardH + l.gap))));
  const i = row * l.cols + col;
  return i < count ? i : -1;
}
