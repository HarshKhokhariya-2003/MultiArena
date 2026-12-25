/**
 * Logical coordinate system. A game is authored in `logicalWidth x logicalHeight` units; the viewport fits that
 * rectangle into whatever the device gives us, preserving aspect ratio (letterboxing) so circles stay circles.
 */
export type Size = { width: number; height: number };
export type Insets = { top: number; right: number; bottom: number; left: number };

export type Viewport = {
  logicalWidth: number;
  logicalHeight: number;
  /** Device pixels per logical unit. */
  scale: number;
  /** Where the logical origin sits inside the container, in device px. */
  offsetX: number;
  offsetY: number;
  containerWidth: number;
  containerHeight: number;
};

export function fitViewport(container: Size, logical: Size, insets: Partial<Insets> = {}): Viewport {
  const left = insets.left ?? 0;
  const right = insets.right ?? 0;
  const top = insets.top ?? 0;
  const bottom = insets.bottom ?? 0;
  const availW = Math.max(1, container.width - left - right);
  const availH = Math.max(1, container.height - top - bottom);
  const scale = Math.min(availW / logical.width, availH / logical.height);
  return {
    logicalWidth: logical.width,
    logicalHeight: logical.height,
    scale,
    offsetX: left + (availW - logical.width * scale) / 2,
    offsetY: top + (availH - logical.height * scale) / 2,
    containerWidth: container.width,
    containerHeight: container.height,
  };
}

export const deviceToGame = (vp: Viewport, x: number, y: number): { x: number; y: number } => ({
  x: (x - vp.offsetX) / vp.scale,
  y: (y - vp.offsetY) / vp.scale,
});

export const gameToDevice = (vp: Viewport, x: number, y: number): { x: number; y: number } => ({
  x: x * vp.scale + vp.offsetX,
  y: y * vp.scale + vp.offsetY,
});

export const insideLogical = (vp: Viewport, x: number, y: number): boolean =>
  x >= 0 && y >= 0 && x <= vp.logicalWidth && y <= vp.logicalHeight;

/** Pick the logical orientation that matches the container so the arena fills it instead of letterboxing heavily. */
export const orientationOf = (s: Size): 'portrait' | 'landscape' => (s.height >= s.width ? 'portrait' : 'landscape');
