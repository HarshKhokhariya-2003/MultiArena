/**
 * Maps between board squares and screen pixels for the two camera presentations.
 *  - 'top': an exact overhead view (square cells).
 *  - 'perspective': a pinhole view tilted over the board. Cells get smaller towards the far side; the mapping is analytic in both
 *    directions, so touch selection stays exact (see `squareAt`).
 * Squares are addressed by display column/row (0,0 = top-left as drawn); callers translate logical squares for board flipping.
 */
export type ViewMode = 'top' | 'perspective';

export interface Pt { x: number; y: number }

export interface Projection {
  mode: ViewMode;
  n: number;
  /** Outer frame quad corners (top-left, top-right, bottom-right, bottom-left) in canvas pixels. */
  frame: [Pt, Pt, Pt, Pt];
  /** Thickness of the board's visible front/side face in pixels. */
  thickness: number;
  /** Frame (border) width in board cells' near-edge pixels. */
  frameWidth: number;
  /** Screen point of a board-plane coordinate (u,v in cells; 0..n). */
  point(u: number, v: number): Pt;
  /** Pixel scale at a board-plane row coordinate relative to the near edge (1 at the near edge). */
  scaleAt(v: number): number;
  /** Near-edge cell size in pixels (a piece of unit size 1 spans this many pixels at scale 1). */
  cell: number;
  /** Display column/row under a pixel, or null when outside the 8×8 (n×n) grid. */
  squareAt(x: number, y: number): { col: number; row: number } | null;
}

export interface ProjectionOptions { width: number; height: number; n: number; mode: ViewMode }

const FAR_DEPTH = 0.42; // depth ratio between the far and near edges in perspective (k in d = 1 + k(1-t))

export function createProjection({ width, height, n, mode }: ProjectionOptions): Projection {
  if (mode === 'top') {
    const size = Math.min(width * 0.97, height);
    const frameWidth = size * 0.05;
    const thickness = size * 0.022;
    const cell = (size - frameWidth * 2) / n;
    const x0 = (width - size) / 2 + frameWidth;
    const y0 = (height - size - thickness) / 2 + frameWidth;
    const fx = x0 - frameWidth; const fy = y0 - frameWidth; const fs = size;
    const proj: Projection = {
      mode, n, thickness, frameWidth, cell,
      frame: [{ x: fx, y: fy }, { x: fx + fs, y: fy }, { x: fx + fs, y: fy + fs }, { x: fx, y: fy + fs }],
      point: (u, v) => ({ x: x0 + u * cell, y: y0 + v * cell }),
      scaleAt: () => 1,
      squareAt(x, y) {
        const col = Math.floor((x - x0) / cell); const row = Math.floor((y - y0) / cell);
        return col < 0 || col >= n || row < 0 || row >= n ? null : { col, row };
      },
    };
    return proj;
  }
  // perspective: pick the largest board whose near edge fits the width and whose projected height fits the screen
  const k = FAR_DEPTH;
  const invFar = 1 / (1 + k);
  const frameRatio = 0.05;
  const nearOuter = Math.min(width * 0.97, (height * 0.86) / (0.74 + 0.0));
  // outer near width W; depth height H = 0.78 * W (aspect of the tilted board)
  const maxByHeight = (height * 0.88) / 0.78;
  const W = Math.min(nearOuter, maxByHeight, width * 0.97);
  const H = W * 0.78;
  const frameWidth = W * frameRatio;
  const thickness = W * 0.045;
  const cx = width / 2;
  const yFarOuter = (height - H - thickness) / 2;
  const yNearOuter = yFarOuter + H;
  // The playing grid sits inside the frame. Use the outer quad as a projection of u,v in [-fw, n+fw] cells.
  const cell = (W - frameWidth * 2) / n;
  const outerCells = n + (frameWidth * 2) / cell; // = W / cell
  const margin = (outerCells - n) / 2;            // frame width in cells
  const invD = (t: number) => 1 / (1 + k * (1 - t));
  // t spans the full outer depth: t=0 far outer edge, t=1 near outer edge
  const tOf = (v: number) => (v + margin) / outerCells;
  const yOf = (t: number) => yFarOuter + (yNearOuter - yFarOuter) * ((invD(t) - invFar) / (1 - invFar));
  const point = (u: number, v: number): Pt => {
    const t = tOf(v);
    const w = W * invD(t);
    return { x: cx + ((u + margin) / outerCells - 0.5) * w, y: yOf(t) };
  };
  return {
    mode, n, thickness, frameWidth, cell,
    frame: [point(-margin, -margin), point(n + margin, -margin), point(n + margin, n + margin), point(-margin, n + margin)],
    point,
    scaleAt: v => invD(tOf(v)),
    squareAt(x, y) {
      const f = (y - yFarOuter) / (yNearOuter - yFarOuter);
      if (f < 0 || f > 1) return null;
      const id = invFar + f * (1 - invFar);
      const d = 1 / id;
      const t = 1 - (d - 1) / k;
      const v = t * outerCells - margin;
      const u = ((x - cx) / (W * id) + 0.5) * outerCells - margin;
      const col = Math.floor(u); const row = Math.floor(v);
      return col < 0 || col >= n || row < 0 || row >= n ? null : { col, row };
    },
  };
}

/** Logical square (0..n*n-1, row-major from the top) → display cell, honouring board flipping. */
export const toDisplay = (sq: number, n: number, flipped: boolean): { col: number; row: number } => {
  const r = Math.floor(sq / n); const c = sq % n;
  return flipped ? { col: n - 1 - c, row: n - 1 - r } : { col: c, row: r };
};
export const fromDisplay = (col: number, row: number, n: number, flipped: boolean): number =>
  flipped ? (n - 1 - row) * n + (n - 1 - col) : row * n + col;
