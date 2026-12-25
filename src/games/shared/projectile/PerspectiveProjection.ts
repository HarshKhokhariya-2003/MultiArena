/**
 * Pinhole camera looking along +z with no pitch: the horizon is the screen row `cy`. Simple, cheap and good enough for a
 * 2.5D view; scale shrinks with distance, which is what gives the ball and goal their depth.
 */
export type ProjectionParams = { camX: number; camY: number; camZ: number; focal: number; cx: number; cy: number };
export type Projected = { x: number; y: number; scale: number; depth: number };

export class PerspectiveProjection {
  constructor(public p: ProjectionParams) {}

  project(wx: number, wy: number, wz: number, out: Projected): Projected {
    const d = Math.max(0.05, wz - this.p.camZ);
    const s = this.p.focal / d;
    out.x = this.p.cx + (wx - this.p.camX) * s;
    out.y = this.p.cy - (wy - this.p.camY) * s;
    out.scale = s;
    out.depth = d;
    return out;
  }

  /** The world point on the plane z = `planeZ` that appears at screen (sx, sy). */
  unproject(sx: number, sy: number, planeZ: number, out: { x: number; y: number; z: number }): void {
    const d = Math.max(0.05, planeZ - this.p.camZ);
    const s = this.p.focal / d;
    out.x = this.p.camX + (sx - this.p.cx) / s;
    out.y = this.p.camY - (sy - this.p.cy) / s;
    out.z = planeZ;
  }
}
