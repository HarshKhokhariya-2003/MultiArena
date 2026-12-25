import { buildWalls, holeLevel, inPoly } from '../GolfPhysics';
import { BALL_R, type HoleDef, type Level, type Pt } from '../GolfTypes';

/** A geodesic distance field from the cup: the AI's waypoint graph and the course validator's reachability test. */
const CELL = 6;
export interface NavField { w: number; h: number; dist: Float32Array; hole: HoleDef }

const idx = (f: { w: number }, cx: number, cy: number, l: number, _h?: number) => (l * 1_000_000) + cy * f.w + cx;
void idx;

function segCross(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const o = (p: Pt, q: Pt, r: Pt) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}
const segDist = (p: Pt, a: Pt, b: Pt): number => {
  const ex = b.x - a.x; const ey = b.y - a.y; const l2 = ex * ex + ey * ey;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * ex + (p.y - a.y) * ey) / l2));
  return Math.hypot(p.x - (a.x + ex * t), p.y - (a.y + ey * t));
};

export function walkable(hole: HoleDef, x: number, y: number, level: Level, walls = buildWalls(hole)): boolean {
  const onFoot = hole.footprints.some(f => (f.level ?? 0) === level && inPoly(f.pts, x, y)) || (hole.ramps ?? []).some(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
  if (!onFoot) return false;
  for (const w of walls) if ((w.level ?? 0) === level && segDist({ x, y }, w.a, w.b) < BALL_R * 0.95) return false;
  for (const hz of hole.hazards ?? []) {
    if ((hz.level ?? 0) !== level || hz.timed) continue;
    const s = hz.shape; const inside = s.t === 'rect' ? x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h : s.t === 'circle' ? (x - s.x) ** 2 + (y - s.y) ** 2 <= s.r * s.r : inPoly(s.pts, x, y);
    if (inside && !hole.footprints.some(f => f.bridge && (f.level ?? 0) === level && inPoly(f.pts, x, y))) return false;
  }
  for (const m of hole.movers ?? []) {
    if (m.t === 'bumper' && Math.hypot(x - m.x, y - m.y) < m.r + BALL_R) return false;
    if (m.t === 'windmill' && Math.hypot(x - m.x, y - m.y) < 12 + BALL_R) return false;
  }
  return true;
}

export function buildField(hole: HoleDef): NavField {
  const w = Math.ceil(hole.width / CELL); const h = Math.ceil(hole.height / CELL);
  const dist = new Float32Array(w * h * 2).fill(Infinity);
  const walls = buildWalls(hole);
  const ok = new Uint8Array(w * h * 2);
  for (let l = 0; l < 2; l++) for (let cy = 0; cy < h; cy++) for (let cx = 0; cx < w; cx++) ok[l * w * h + cy * w + cx] = walkable(hole, (cx + 0.5) * CELL, (cy + 0.5) * CELL, l as Level, walls) ? 1 : 0;
  const at = (cx: number, cy: number, l: number) => l * w * h + cy * w + cx;
  // Dijkstra with a simple binary heap
  const heap: Array<[number, number]> = [];
  const push = (d: number, n: number) => { heap.push([d, n]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = (): [number, number] => { const top = heap[0]; const last = heap.pop()!; if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1; const r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  const hl = holeLevel(hole);
  const sx = Math.min(w - 1, Math.max(0, Math.floor(hole.hole.x / CELL))); const sy = Math.min(h - 1, Math.max(0, Math.floor(hole.hole.y / CELL)));
  const s0 = at(sx, sy, hl); dist[s0] = 0; ok[s0] = 1; push(0, s0);
  // reverse edges: ramps and launches are directional, so collect forward links and invert them
  const links = new Map<number, Array<[number, number]>>();
  const addLink = (from: number, to: number, cost: number) => { const a = links.get(to) ?? []; a.push([from, cost]); links.set(to, a); };
  for (const r of hole.ramps ?? []) {
    for (let cy = Math.floor(r.y / CELL); cy <= Math.floor((r.y + r.h) / CELL); cy++) for (let cx = Math.floor(r.x / CELL); cx <= Math.floor((r.x + r.w) / CELL); cx++) {
      if (cx < 0 || cy < 0 || cx >= w || cy >= h) continue;
      const px = (cx + 0.5) * CELL; const py = (cy + 0.5) * CELL;
      if (px < r.x || px > r.x + r.w || py < r.y || py > r.y + r.h) continue;
      const len = Math.abs(r.w * r.dir.x) + Math.abs(r.h * r.dir.y);
      const prog = ((px - (r.x + r.w / 2)) * r.dir.x + (py - (r.y + r.h / 2)) * r.dir.y) / len + 0.5;
      if (r.rise) { ok[at(cx, cy, 1)] = ok[at(cx, cy, 1)] || 1; if (prog > 0.5) addLink(at(cx, cy, 0), at(cx, cy, 1), 1); addLink(at(cx, cy, 1), at(cx, cy, 0), 1); }
      if (r.launch && prog > 0.5) {
        for (let d = 50; d <= 230; d += 12) {
          const lx = px + r.dir.x * d; const ly = py + r.dir.y * d; const lcx = Math.floor(lx / CELL); const lcy = Math.floor(ly / CELL);
          if (lcx < 0 || lcy < 0 || lcx >= w || lcy >= h) continue;
          for (const l of [1, 0]) if (ok[at(lcx, lcy, l)]) { addLink(at(cx, cy, 0), at(lcx, lcy, l), d * 1.1 + 12); break; }
        }
      }
    }
  }
  const dirs: Array<[number, number, number]> = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  while (heap.length) {
    const [d, n] = pop();
    if (d > dist[n] + 1e-3) continue;
    const l = Math.floor(n / (w * h)); const rem = n % (w * h); const cy = Math.floor(rem / w); const cx = rem % w;
    for (const [dx, dy, c] of dirs) {
      const nx = cx + dx; const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const m = at(nx, ny, l);
      if (!ok[m]) continue;
      if (dx !== 0 && dy !== 0 && (!ok[at(cx + dx, cy, l)] || !ok[at(cx, cy + dy, l)])) continue;
      const nd = d + c * CELL;
      if (nd < dist[m]) { dist[m] = nd; push(nd, m); }
    }
    for (const [from, cost] of links.get(n) ?? []) { const nd = d + cost; if (nd < dist[from]) { dist[from] = nd; push(nd, from); } }
  }
  void segCross;
  return { w, h, dist, hole };
}

/** Geodesic distance to the cup from a point (Infinity when the spot is cut off). */
export function fieldDist(f: NavField, x: number, y: number, level: Level): number {
  const cx = Math.floor(x / CELL); const cy = Math.floor(y / CELL);
  let best = Infinity;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const nx = cx + dx; const ny = cy + dy;
    if (nx < 0 || ny < 0 || nx >= f.w || ny >= f.h) continue;
    const d = f.dist[level * f.w * f.h + ny * f.w + nx];
    if (d < Infinity) best = Math.min(best, d + Math.hypot(dx * CELL, dy * CELL) * 0.9);
  }
  return best;
}

/** The point `ahead` units further along the shortest route to the cup. */
export function waypoint(f: NavField, x: number, y: number, level: Level, ahead: number): Pt {
  let cx = Math.floor(x / CELL); let cy = Math.floor(y / CELL); let l = level; let travelled = 0;
  const at = (a: number, b: number, c: number) => c * f.w * f.h + b * f.w + a;
  for (let i = 0; i < 80 && travelled < ahead; i++) {
    let best = f.dist[at(cx, cy, l)]; let bx = cx; let by = cy; let bl = l;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = cx + dx; const ny = cy + dy; if (nx < 0 || ny < 0 || nx >= f.w || ny >= f.h) continue;
      const d = f.dist[at(nx, ny, l)]; if (d < best) { best = d; bx = nx; by = ny; bl = l; }
    }
    if (bx === cx && by === cy) break;
    travelled += Math.hypot(bx - cx, by - cy) * CELL; cx = bx; cy = by; l = bl;
  }
  return { x: (cx + 0.5) * CELL, y: (cy + 0.5) * CELL };
}
