/** A 2D camera: world point (x, y) is drawn at the screen centre, scaled by `zoom`. Smoothing is frame-rate independent. */
export type CameraView = { x: number; y: number; zoom: number };

export const smoothingFactor = (rate: number, dt: number): number => 1 - Math.exp(-Math.max(0, rate) * Math.max(0, dt));

/** The zoom that fits a world-space box into a screen of the given size, with a margin. */
export function fitZoom(boxW: number, boxH: number, screenW: number, screenH: number, margin = 0): number {
  const z = Math.min((screenW - margin * 2) / Math.max(1, boxW), (screenH - margin * 2) / Math.max(1, boxH));
  return Number.isFinite(z) && z > 0 ? z : 1;
}

export class Camera2D {
  x = 0;
  y = 0;
  zoom = 1;

  constructor(public readonly followRate = 5, public readonly zoomRate = 2) {}

  snap(x: number, y: number, zoom: number): void { this.x = x; this.y = y; this.zoom = zoom; }

  /** Ease toward a target view. A very large `dt` (for example after backgrounding) is clamped so the camera never jumps. */
  follow(tx: number, ty: number, tz: number, dt: number): void {
    const d = Math.min(dt, 0.1);
    const k = smoothingFactor(this.followRate, d);
    const kz = smoothingFactor(this.zoomRate, d);
    this.x += (tx - this.x) * k;
    this.y += (ty - this.y) * k;
    this.zoom += (tz - this.zoom) * kz;
  }

  /** Clamp the view so the screen never shows beyond the world box. Skipped when the box is smaller than the screen. */
  clamp(minX: number, minY: number, maxX: number, maxY: number, screenW: number, screenH: number): void {
    const hw = screenW / 2 / this.zoom;
    const hh = screenH / 2 / this.zoom;
    this.x = maxX - minX <= hw * 2 ? (minX + maxX) / 2 : Math.min(maxX - hw, Math.max(minX + hw, this.x));
    this.y = maxY - minY <= hh * 2 ? (minY + maxY) / 2 : Math.min(maxY - hh, Math.max(minY + hh, this.y));
  }

  worldToScreen(wx: number, wy: number, screenW: number, screenH: number, out: { x: number; y: number }): void {
    out.x = (wx - this.x) * this.zoom + screenW / 2;
    out.y = (wy - this.y) * this.zoom + screenH / 2;
  }
  screenToWorld(sx: number, sy: number, screenW: number, screenH: number, out: { x: number; y: number }): void {
    out.x = (sx - screenW / 2) / this.zoom + this.x;
    out.y = (sy - screenH / 2) / this.zoom + this.y;
  }
}
