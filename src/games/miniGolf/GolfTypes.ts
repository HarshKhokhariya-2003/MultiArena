/** Mini Golf data model. Units are course units (1 unit ≈ 1 cm of a miniature course); +y is down the screen. */
export interface Pt { x: number; y: number }
export type Shape =
  | { t: 'rect'; x: number; y: number; w: number; h: number }
  | { t: 'circle'; x: number; y: number; r: number }
  | { t: 'poly'; pts: Pt[] };

export type SurfaceId = 'green' | 'fast' | 'rough' | 'sand' | 'ice' | 'stone' | 'mud' | 'wood';
export type Level = 0 | 1;

export const BALL_R = 5;
export const HOLE_R = 9;

export interface Region { shape: Shape; surface: SurfaceId; level?: Level }
export interface Wall { a: Pt; b: Pt; level?: Level; height?: number; bounce?: number }
/** A footprint: the ground the ball may roll on. `walled` footprints have a solid rim; open ones drop the ball off the edge. */
export interface Footprint { pts: Pt[]; walled: boolean; level?: Level; /** Planks laid over water: the water below does not apply here. */ bridge?: boolean }
export interface Slope { shape: Shape; ax: number; ay: number; level?: Level }
/** A ramp climbs to the next level (rise > 0) or launches the ball into the air (launch > 0). dir is the uphill direction. */
export interface Ramp { x: number; y: number; w: number; h: number; dir: Pt; rise?: number; launch?: number }
export interface Hazard { shape: Shape; kind: 'water'; level?: Level; /** Water that retracts for part of a cycle, leaving a bridge. */ timed?: { period: number; openFrac: number; phase: number } }

export type Mover =
  | { t: 'windmill'; x: number; y: number; len: number; blades: number; speed: number; phase: number; thick?: number }
  | { t: 'slider'; a: Pt; b: Pt; w: number; h: number; period: number; phase: number }
  | { t: 'gate'; x: number; y: number; w: number; h: number; period: number; openFrac: number; phase: number }
  | { t: 'bumper'; x: number; y: number; r: number }
  | { t: 'block'; x: number; y: number; w: number; h: number };

export interface Decor { kind: string; x: number; y: number; s?: number; v?: number }

export interface HoleDef {
  id: string;
  course: string;
  number: number;
  name: string;
  par: number;
  /** 1 (easy) .. 5 (hard) */
  difficulty: number;
  width: number;
  height: number;
  start: Pt;
  hole: Pt;
  /** Level the cup is on (0 = ground). */
  holeLevel?: Level;
  footprints: Footprint[];
  walls?: Wall[];
  regions?: Region[];
  slopes?: Slope[];
  ramps?: Ramp[];
  hazards?: Hazard[];
  movers?: Mover[];
  decor?: Decor[];
  /** Strokes after which the hole is picked up. */
  maxStrokes: number;
  /** Strokes added for a water or out-of-bounds drop. */
  penalty: number;
}

export interface GolfBall { x: number; y: number; vx: number; vy: number; z: number; vz: number; level: Level; holed: boolean }

export type GolfEvent =
  | { type: 'putt'; speed: number }
  | { type: 'wall'; speed: number; x: number; y: number }
  | { type: 'bumper'; speed: number; x: number; y: number }
  | { type: 'blade'; speed: number; x: number; y: number }
  | { type: 'lip'; speed: number }
  | { type: 'hole'; speed: number }
  | { type: 'splash'; x: number; y: number }
  | { type: 'oob'; x: number; y: number }
  | { type: 'land'; speed: number }
  | { type: 'launch'; speed: number }
  | { type: 'sand' };

/** What ended a stroke. */
export type StrokeOutcome = 'rest' | 'holed' | 'water' | 'oob' | 'timeout';

export type GolfAiLevel = 'beginner' | 'easy' | 'medium' | 'hard' | 'expert';
export type GolfFormat = 'stroke' | 'match';
