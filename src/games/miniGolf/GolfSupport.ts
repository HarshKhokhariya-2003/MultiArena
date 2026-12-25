import type { Difficulty, MatchOptions } from '../registry/gameTypes';
import { SPORTS_SCHEMA_VERSION, type GolfSave } from '../../stores/useSportsStore';
import { GOLF_LEVELS } from './GolfAI';
import { GOLF, GolfSim, type GolfShot } from './GolfPhysics';
import { BALL_DESIGNS, PUTTERS } from './GolfRender';
import { COURSES, findCourse } from './courses/CourseRegistry';
import type { GolfAiLevel, GolfBall, Pt } from './GolfTypes';

export type Assist = 'off' | 'short' | 'full';
export interface GolfSettings {
  course: string; holes: 3 | 6; format: 'stroke' | 'match'; level: GolfAiLevel; ball: string; putter: string; assist: Assist; control: 'drag' | 'slider';
}
export const GOLF_LEVEL_LABEL: Record<GolfAiLevel, string> = { beginner: 'Beginner', easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert' };

export function parseGolfOptions(o: MatchOptions, d: Difficulty): GolfSettings {
  return {
    course: findCourse(o.course).id,
    holes: o.holes === 6 ? 6 : 3,
    format: o.format === 'match' ? 'match' : 'stroke',
    level: (GOLF_LEVELS as readonly unknown[]).includes(o.level) ? (o.level as GolfAiLevel) : d === 'hard' ? 'hard' : d === 'medium' ? 'medium' : 'easy',
    ball: BALL_DESIGNS.some(b => b.id === o.ball) ? (o.ball as string) : 'classic',
    putter: PUTTERS.some(b => b.id === o.putter) ? (o.putter as string) : 'classic',
    assist: o.assist === 'off' || o.assist === 'full' ? o.assist : 'short',
    control: o.control === 'slider' ? 'slider' : 'drag',
  };
}

export interface GolfStats { strokes: number; holesInOne: number; eagles: number; birdies: number; pars: number; penalties: number; holesDone: number; bestHole: number; putts: number }
export const freshGolfStats = (): GolfStats => ({ strokes: 0, holesInOne: 0, eagles: 0, birdies: 0, pars: 0, penalties: 0, holesDone: 0, bestHole: 0, putts: 0 });

/** Trajectory shown to the player, taken from the real simulation: it ends at the first outcome or after a time budget. */
export function predictPath(sim: { hole: GolfSim['hole'] }, ball: GolfBall, t: number, shot: GolfShot, assist: Assist): Pt[] {
  if (assist === 'off') return [];
  const s = new GolfSim(sim.hole, ball, t); s.emit = false; s.putt(shot);
  const limit = assist === 'short' ? 0.5 : 1.8; const pts: Pt[] = [{ x: ball.x, y: ball.y }];
  const steps = Math.ceil(limit / GOLF.dt); let bounces = 0; let lastVx = s.ball.vx; let lastVy = s.ball.vy;
  for (let i = 0; i < steps && s.outcome === null; i++) {
    s.step();
    if (i % 6 === 0) pts.push({ x: s.ball.x, y: s.ball.y });
    if (Math.hypot(s.ball.vx - lastVx, s.ball.vy - lastVy) > 60) { bounces++; pts.push({ x: s.ball.x, y: s.ball.y }); if (assist === 'short' || bounces >= 3) break; }
    lastVx = s.ball.vx; lastVy = s.ball.vy;
  }
  pts.push({ x: s.ball.x, y: s.ball.y });
  return pts;
}

export interface GolfSession {
  courseId: string; holes: number[]; holeIndex: number; current: 0 | 1; balls: Array<{ x: number; y: number }>;
  strokes: number[][]; penalties: number[][]; holed: boolean[]; stats: Record<string, number>; simTime: number;
}
export const makeGolfSave = (sig: string, s: GolfSession): GolfSave => ({ v: SPORTS_SCHEMA_VERSION, sig, ...s, savedAt: Date.now() });

/** Re-validates a save against the course data, so a stale save can never put a ball inside a wall or in the wrong hole. */
export function restoreGolf(save: GolfSave): GolfSession | null {
  const course = COURSES.find(c => c.id === save.courseId); if (!course) return null;
  if (!save.holes.every(i => Number.isInteger(i) && i >= 0 && i < course.holes.length)) return null;
  const hole = course.holes[save.holes[save.holeIndex]];
  for (const b of save.balls) if (b.x < 0 || b.y < 0 || b.x > hole.width || b.y > hole.height) return null;
  return { courseId: save.courseId, holes: save.holes, holeIndex: save.holeIndex, current: save.current, balls: save.balls, strokes: save.strokes, penalties: save.penalties, holed: save.holed, stats: save.stats, simTime: save.simTime };
}
