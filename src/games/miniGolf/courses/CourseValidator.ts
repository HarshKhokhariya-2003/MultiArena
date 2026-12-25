import { inPoly, inShape } from '../GolfPhysics';
import { BALL_R, HOLE_R, type HoleDef } from '../GolfTypes';
import { buildField, fieldDist, walkable } from '../physics/NavField';

export interface ValidationIssue { hole: string; message: string }

/** Static checks: spawn inside the course, cup reachable, no overlapping geometry, obstacles inside the world, sane par. */
export function validateHole(h: HoleDef): ValidationIssue[] {
  const out: ValidationIssue[] = [];
  const bad = (message: string) => out.push({ hole: h.id, message });
  if (!h.id || !h.course) bad('missing id or course');
  if (h.par < 1 || h.par > 6) bad(`par ${h.par} out of range`);
  if (h.maxStrokes <= h.par) bad('maxStrokes must exceed par');
  if (h.footprints.length === 0) bad('no ground');
  for (const f of h.footprints) if (f.pts.length < 3) bad('footprint with fewer than 3 points');
  if (!walkable(h, h.start.x, h.start.y, 0)) bad(`start (${h.start.x}, ${h.start.y}) is not on open ground`);
  const hl = h.holeLevel ?? 0;
  if (!h.footprints.some(f => (f.level ?? 0) === hl && inPoly(f.pts, h.hole.x, h.hole.y)) && hl === 0) bad('cup is outside the ground');
  if (hl === 1 && !h.footprints.some(f => (f.level ?? 0) === 1 && inPoly(f.pts, h.hole.x, h.hole.y))) bad('cup is not on the elevated platform');
  if (Math.hypot(h.start.x - h.hole.x, h.start.y - h.hole.y) < 60) bad('start too close to the cup');
  for (const m of h.movers ?? []) {
    if (m.t === 'bumper' && Math.hypot(m.x - h.start.x, m.y - h.start.y) < m.r + BALL_R + 14) bad('bumper on the start');
    if (m.t === 'bumper' && Math.hypot(m.x - h.hole.x, m.y - h.hole.y) < m.r + HOLE_R + 10) bad('bumper on the cup');
    if (m.t === 'block' && h.hole.x > m.x - 12 && h.hole.x < m.x + m.w + 12 && h.hole.y > m.y - 12 && h.hole.y < m.y + m.h + 12) bad('block on the cup');
    if (m.t === 'block' && h.start.x > m.x - 12 && h.start.x < m.x + m.w + 12 && h.start.y > m.y - 12 && h.start.y < m.y + m.h + 12) bad('block on the start');
    if (m.t === 'gate' && h.start.y > m.y - 12 && h.start.y < m.y + m.h + 12 && h.start.x > m.x && h.start.x < m.x + m.w) bad('gate on the start');
    if (m.t === 'windmill' && Math.hypot(m.x - h.start.x, m.y - h.start.y) < m.len + 14) bad('windmill reaches the start');
    if (m.t === 'windmill' && Math.hypot(m.x - h.hole.x, m.y - h.hole.y) < m.len + 14) bad('windmill reaches the cup');
    const pts = m.t === 'slider' ? [m.a, m.b] : m.t === 'windmill' || m.t === 'bumper' ? [{ x: m.x, y: m.y }] : [{ x: m.x, y: m.y }, { x: m.x + ('w' in m ? m.w : 0), y: m.y + ('h' in m ? m.h : 0) }];
    for (const p of pts) if (p.x < 0 || p.y < 0 || p.x > h.width || p.y > h.height) bad('obstacle outside the world');
  }
  for (const hz of h.hazards ?? []) if (!hz.timed && inShape(hz.shape, h.start.x, h.start.y) && !h.footprints.some(f => f.bridge && inPoly(f.pts, h.start.x, h.start.y))) bad('start inside a hazard');
  for (const hz of h.hazards ?? []) if (inShape(hz.shape, h.hole.x, h.hole.y) && !hz.timed) bad('cup inside a hazard');
  const field = buildField(h);
  const d = fieldDist(field, h.start.x, h.start.y, 0);
  if (!Number.isFinite(d)) bad('the cup is unreachable from the start');
  return out;
}

export const validateAll = (holes: readonly HoleDef[]): ValidationIssue[] => {
  const out: ValidationIssue[] = [];
  const ids = new Set<string>();
  for (const h of holes) { if (ids.has(h.id)) out.push({ hole: h.id, message: 'duplicate id' }); ids.add(h.id); out.push(...validateHole(h)); }
  return out;
};
