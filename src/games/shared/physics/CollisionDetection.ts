import { halfExtents, type PhysicsBody } from './PhysicsBody';
import { clamp } from './Vector2';

/** Contact between A and B. The normal points from A toward B. Reused between calls to avoid allocation. */
export type Manifold = { nx: number; ny: number; depth: number; px: number; py: number };
export const createManifold = (): Manifold => ({ nx: 0, ny: 0, depth: 0, px: 0, py: 0 });

const EPS = 1e-9;

export function circleVsCircle(ax: number, ay: number, ar: number, bx: number, by: number, br: number, m: Manifold): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const r = ar + br;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return false;
  const d = Math.sqrt(d2);
  if (d < EPS) {
    m.nx = 1; m.ny = 0; m.depth = r;
  } else {
    m.nx = dx / d; m.ny = dy / d; m.depth = r - d;
  }
  m.px = ax + m.nx * ar;
  m.py = ay + m.ny * ar;
  return true;
}

export function rectVsRect(ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number, m: Manifold): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const ox = (aw + bw) / 2 - Math.abs(dx);
  const oy = (ah + bh) / 2 - Math.abs(dy);
  if (ox <= 0 || oy <= 0) return false;
  if (ox < oy) {
    m.nx = dx < 0 ? -1 : 1; m.ny = 0; m.depth = ox;
  } else {
    m.nx = 0; m.ny = dy < 0 ? -1 : 1; m.depth = oy;
  }
  m.px = (ax + bx) / 2;
  m.py = (ay + by) / 2;
  return true;
}

/** Circle A against rectangle B (centre + width/height). Normal points from the circle to the rectangle. */
export function circleVsRect(cx: number, cy: number, r: number, rx: number, ry: number, rw: number, rh: number, m: Manifold): boolean {
  const hx = rw / 2;
  const hy = rh / 2;
  const qx = clamp(cx, rx - hx, rx + hx);
  const qy = clamp(cy, ry - hy, ry + hy);
  const dx = cx - qx;
  const dy = cy - qy;
  const d2 = dx * dx + dy * dy;
  if (d2 > EPS) {
    if (d2 >= r * r) return false;
    const d = Math.sqrt(d2);
    m.nx = -dx / d; m.ny = -dy / d; m.depth = r - d;
    m.px = qx; m.py = qy;
    return true;
  }
  // Centre is inside (or exactly on the edge of) the rectangle: leave through the nearest face.
  const left = cx - (rx - hx);
  const right = rx + hx - cx;
  const top = cy - (ry - hy);
  const bottom = ry + hy - cy;
  const min = Math.min(left, right, top, bottom);
  m.depth = min + r;
  m.px = cx; m.py = cy;
  if (min === left) { m.nx = 1; m.ny = 0; }
  else if (min === right) { m.nx = -1; m.ny = 0; }
  else if (min === top) { m.nx = 0; m.ny = 1; }
  else { m.nx = 0; m.ny = -1; }
  return true;
}

/** Circle A against the segment (x1,y1)-(x2,y2). Normal points from the circle toward the segment. */
export function circleVsSegment(cx: number, cy: number, r: number, x1: number, y1: number, x2: number, y2: number, m: Manifold): boolean {
  const sx = x2 - x1;
  const sy = y2 - y1;
  const len2 = sx * sx + sy * sy;
  const t = len2 < EPS ? 0 : clamp(((cx - x1) * sx + (cy - y1) * sy) / len2, 0, 1);
  const qx = x1 + sx * t;
  const qy = y1 + sy * t;
  const dx = cx - qx;
  const dy = cy - qy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return false;
  const d = Math.sqrt(d2);
  if (d < EPS) {
    const len = Math.sqrt(len2) || 1;
    m.nx = sy / len; m.ny = -sx / len; m.depth = r;
  } else {
    m.nx = -dx / d; m.ny = -dy / d; m.depth = r - d;
  }
  m.px = qx; m.py = qy;
  return true;
}

export const pointVsCircle = (px: number, py: number, cx: number, cy: number, r: number): boolean =>
  (px - cx) * (px - cx) + (py - cy) * (py - cy) <= r * r;

export const pointVsRect = (px: number, py: number, rx: number, ry: number, rw: number, rh: number): boolean =>
  Math.abs(px - rx) <= rw / 2 && Math.abs(py - ry) <= rh / 2;

/**
 * Arena containment for a body: returns which sides are violated and how far. Used by the world for walls
 * that are described as bounds rather than as bodies.
 */
export type Bounds = { x: number; y: number; width: number; height: number };

/** Detect contact between two bodies. Supported: circle/circle, rect/rect, circle/rect, circle/segment (either order). */
export function detect(a: PhysicsBody, b: PhysicsBody, m: Manifold): boolean {
  const sa = a.shape;
  const sb = b.shape;
  const pa = a.position;
  const pb = b.position;
  if (sa.kind === 'circle' && sb.kind === 'circle') return circleVsCircle(pa.x, pa.y, sa.radius, pb.x, pb.y, sb.radius, m);
  if (sa.kind === 'rect' && sb.kind === 'rect') return rectVsRect(pa.x, pa.y, sa.width, sa.height, pb.x, pb.y, sb.width, sb.height, m);
  if (sa.kind === 'circle' && sb.kind === 'rect') return circleVsRect(pa.x, pa.y, sa.radius, pb.x, pb.y, sb.width, sb.height, m);
  if (sa.kind === 'circle' && sb.kind === 'segment') return circleVsSegment(pa.x, pa.y, sa.radius, pb.x, pb.y, pb.x + sb.dx, pb.y + sb.dy, m);
  if (sb.kind === 'circle' && (sa.kind === 'rect' || sa.kind === 'segment')) {
    const hit = detect(b, a, m);
    if (hit) { m.nx = -m.nx; m.ny = -m.ny; }
    return hit;
  }
  return false;
}

export function aabbOverlap(a: PhysicsBody, b: PhysicsBody): boolean {
  const ea = halfExtents(a);
  const eb = halfExtents(b);
  const ac = a.shape.kind === 'segment' ? { x: a.position.x + a.shape.dx / 2, y: a.position.y + a.shape.dy / 2 } : a.position;
  const bc = b.shape.kind === 'segment' ? { x: b.position.x + b.shape.dx / 2, y: b.position.y + b.shape.dy / 2 } : b.position;
  return Math.abs(ac.x - bc.x) <= ea.hx + eb.hx && Math.abs(ac.y - bc.y) <= ea.hy + eb.hy;
}
