import { createProjection, fromDisplay, toDisplay } from '../BoardProjection';

describe('board projection', () => {
  for (const mode of ['top', 'perspective'] as const) {
    for (const n of [8, 10]) {
      it(`${mode} ${n}x${n}: every square centre maps back to that square (exact picking)`, () => {
        const p = createProjection({ width: 360, height: 520, n, mode });
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
          const pt = p.point(c + 0.5, r + 0.5);
          expect(p.squareAt(pt.x, pt.y)).toEqual({ col: c, row: r });
        }
      });
      it(`${mode} ${n}x${n}: corners of each square pick inside only that square`, () => {
        const p = createProjection({ width: 400, height: 600, n, mode });
        for (let r = 0; r < n; r += 3) for (let c = 0; c < n; c += 3) {
          for (const [du, dv] of [[0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]]) {
            const pt = p.point(c + du, r + dv);
            expect(p.squareAt(pt.x, pt.y)).toEqual({ col: c, row: r });
          }
        }
      });
      it(`${mode} ${n}x${n}: points outside the grid return null and the board fits the canvas`, () => {
        const p = createProjection({ width: 360, height: 520, n, mode });
        expect(p.squareAt(-5, -5)).toBeNull();
        expect(p.squareAt(359, 519)).toBeNull();
        for (const q of p.frame) { expect(q.x).toBeGreaterThanOrEqual(-0.5); expect(q.x).toBeLessThanOrEqual(360.5); expect(q.y).toBeGreaterThanOrEqual(-0.5); expect(q.y).toBeLessThanOrEqual(520.5); }
      });
    }
  }
  it('perspective makes far squares smaller than near ones', () => {
    const p = createProjection({ width: 360, height: 520, n: 8, mode: 'perspective' });
    const near = p.point(1, 8).x - p.point(0, 8).x; const far = p.point(1, 0).x - p.point(0, 0).x;
    expect(far).toBeLessThan(near);
    expect(p.scaleAt(0)).toBeLessThan(p.scaleAt(8));
  });
  it('flipping is an involution', () => {
    for (let sq = 0; sq < 64; sq++) {
      const d = toDisplay(sq, 8, true);
      expect(fromDisplay(d.col, d.row, 8, true)).toBe(sq);
      const t = toDisplay(sq, 8, false);
      expect(fromDisplay(t.col, t.row, 8, false)).toBe(sq);
    }
    expect(toDisplay(0, 8, true)).toEqual({ col: 7, row: 7 });
  });
});
