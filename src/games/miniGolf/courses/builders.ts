import type { Footprint, HoleDef, Pt, Region, Shape, Wall } from '../GolfTypes';

export const W = 300;
export const H = 600;

export const rectPts = (x: number, y: number, w: number, h: number): Pt[] => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
/** A walled rectangular piece of ground. */
export const R = (x: number, y: number, w: number, h: number, o: Partial<Footprint> = {}): Footprint => ({ pts: rectPts(x, y, w, h), walled: true, ...o });
export const poly = (pts: Array<[number, number]>, o: Partial<Footprint> = {}): Footprint => ({ pts: pts.map(([x, y]) => ({ x, y })), walled: true, ...o });
export const rr = (x: number, y: number, w: number, h: number): Shape => ({ t: 'rect', x, y, w, h });
export const cc = (x: number, y: number, r: number): Shape => ({ t: 'circle', x, y, r });
export const reg = (shape: Shape, surface: Region['surface'], level?: 0 | 1): Region => ({ shape, surface, level });
export const wall = (ax: number, ay: number, bx: number, by: number, o: Partial<Wall> = {}): Wall => ({ a: { x: ax, y: ay }, b: { x: bx, y: by }, ...o });

type Spec = Omit<HoleDef, 'id' | 'course' | 'width' | 'height' | 'maxStrokes' | 'penalty' | 'difficulty' | 'name' | 'number' | 'par'> & { maxStrokes?: number; penalty?: number };

/** Defines one hole. Ids are `<course>-<number>`. */
export function hole(course: string, number: number, name: string, par: number, difficulty: number, spec: Spec): HoleDef {
  return { id: `${course}-${number}`, course, number, name, par, difficulty, width: W, height: H, maxStrokes: spec.maxStrokes ?? par + 5, penalty: spec.penalty ?? 1, ...spec };
}
