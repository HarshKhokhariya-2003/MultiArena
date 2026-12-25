import type { EngineContext, GameConfiguration, GameInput, GameModule, PlayerId } from '../shared/core/GameTypes';
import { ShotGesture } from '../shared/gestures/ShotGesture';
import { splitZones } from '../shared/input/ControlZones';
import type { ControlZone } from '../shared/input/InputTypes';
import { ProjectileBody } from '../shared/projectile/ProjectileBody';
import { spinRotation } from '../shared/projectile/SpinModel';
import { ParticleSystem } from '../shared/rendering/ParticleSystem';
import { ShotLifecycle } from '../shared/sports/ShotLifecycle';
import { BB_H, BB_W, COURT, POSITIONS, POSITION_SETS, SHOT, SWIPE_LIMITS, isThreePoint, positionById, resolveBasketballSettings, validateBasketballOptions, type BasketballSettings } from './BasketballConfig';
import { buildWorld, hoopOffset, LaneView, placeHoop, stepBall } from './BasketballPhysics';
import { createLaneStats, basketballStatsRecord } from './BasketballStatistics';
import { handleBasketballInput } from './BasketballInput';
import type { BasketballState, Lane } from './BasketballTypes';
import { createBasketballAI } from './ai/BasketballAI';
import { createBasketballRenderer } from './BasketballScene';

export type BasketballEvent =
  | { type: 'launched'; player: PlayerId }
  | { type: 'resolved'; player: PlayerId; made: boolean; points: number };

type Ctx = EngineContext<BasketballEvent>;
export const TRAIL_LEN = 16;

function makeLane(index: 0 | 1, settings: BasketballSettings, owner: PlayerId): Lane {
  const width = settings.lanes === 2 ? BB_W / 2 : BB_W;
  const pos = POSITIONS[0];
  const lane: Lane = {
    index, owner, x0: index * (settings.lanes === 2 ? BB_W / 2 : 0), width,
    ball: new ProjectileBody({ radius: COURT.ballR, mass: COURT.ballMass, restitution: 0.8 }),
    world: buildWorld(), view: new LaneView(width, settings.lanes === 2 ? 400 : 600), life: new ShotLifecycle(),
    gesture: new ShotGesture(owner, SWIPE_LIMITS), posSeq: 0, pos, hoopX: 0, shot: null, bumps: [], combo: 0, streak: 0, hold: 0, banner: null, events: [],
    trail: new Float32Array(TRAIL_LEN * 3), trailN: 0, trailHead: 0, preview: new Float32Array(40 * 3), previewN: 0, previewKey: -1, shotsTaken: 0, moveN: 0,
    ai: settings.hasAI && owner === 'p2',
  };
  return lane;
}

/** Position for the next shot from the chosen set. The sequence is deterministic so both players meet the same distances. */
export function nextPosition(settings: BasketballSettings, seq: number): typeof POSITIONS[number] {
  const set = POSITION_SETS[settings.positions] ?? POSITION_SETS.mixed;
  return positionById(set[seq % set.length]);
}

export function prepareLane(s: BasketballState, lane: Lane, first = false): void {
  if (!first) lane.life.advance('prepare'); else { lane.life.phase = 'prepare'; lane.life.elapsed = 0; }
  lane.shot = null; lane.hold = 0; lane.events.length = 0; lane.banner = null; lane.trailN = 0; lane.trailHead = 0; lane.previewN = 0; lane.previewKey = -1;
  lane.gesture.cancel();
  const seq = s.settings.lanes === 2 ? lane.posSeq : s.kick >> 1;
  lane.pos = nextPosition(s.settings, seq);
  lane.posSeq++;
  lane.moveN = lane.shotsTaken + (s.settings.lanes === 1 ? s.kick : 0);
  lane.hoopX = s.settings.mode === 'moving' ? hoopOffset(lane.moveN, s.time) : 0;
  placeHoop(lane.world, lane.hoopX);
  lane.view.setPosition(lane.pos.x, lane.pos.z, lane.hoopX);
  lane.ball.place(lane.pos.x, COURT.releaseY, lane.pos.z);
  lane.world.rim.armed = true;
}

export function createBasketballState(config: GameConfiguration): BasketballState {
  const settings = resolveBasketballSettings(config);
  const lanes: Lane[] = settings.lanes === 2 ? [makeLane(0, settings, 'p1'), makeLane(1, settings, 'p2')] : [makeLane(0, settings, 'p1')];
  const s: BasketballState = {
    settings, time: 0, clock: settings.mode === 'timeAttack' ? settings.duration : 0, lanes, shooter: 'p1', kick: 0, flip: false, sudden: false, finished: false, winner: null,
    stats: { p1: createLaneStats(), p2: createLaneStats() }, history: [], particles: new ParticleSystem(120, 300), hoopPhase: 0, shotCounter: 0, lastEnd: false,
  };
  for (const l of lanes) prepareLane(s, l, true);
  return s;
}

function resolveLane(s: BasketballState, ctx: Ctx, lane: Lane, made: boolean): void {
  const shot = lane.shot;
  if (!shot || shot.resolved) return;
  shot.resolved = true;
  if (!lane.life.advance('resolve')) return;
  const st = s.stats[lane.owner];
  st.shots++;
  if (made) {
    st.baskets++; lane.combo++; lane.streak++;
    st.bestCombo = Math.max(st.bestCombo, lane.combo); st.longestStreak = Math.max(st.longestStreak, lane.streak);
    if (shot.clean) st.clean++;
    if (shot.bank) st.bank++;
    if (shot.three) st.three++;
    st.points += shot.points;
    ctx.score(lane.owner, shot.points, `bb-${shot.id}`);
  } else {
    st.misses++; lane.combo = 0; lane.streak = 0;
    ctx.sound('bbMiss', 0.6);
  }
  s.history.push({ player: lane.owner, made });
  const label = made ? (shot.clean ? 'SWISH! ' : shot.bank ? 'BANK! ' : '') + `+${shot.points}` : 'MISS';
  lane.banner = { text: label, color: made ? '#FFD84A' : '#FF6B6B', t: 0 };
  lane.hold = s.settings.mode === 'timeAttack' ? SHOT.quickHold : SHOT.resultHold;
  ctx.emit({ type: 'resolved', player: lane.owner, made, points: shot.points });
}

function stepLaneFlight(s: BasketballState, ctx: Ctx, lane: Lane, dt: number): void {
  const shot = lane.shot;
  if (!shot) return;
  const b = lane.ball;
  lane.events.length = 0;
  const r = COURT.rimR;
  stepBall(lane.world, b, dt, lane.events, () => {
    if (shot.resolved || shot.scored) return;
    const hx = lane.hoopX;
    if (b.py > COURT.rimY && b.y <= COURT.rimY) {
      const f = (b.py - COURT.rimY) / ((b.py - b.y) || 1);
      const cx = b.px + (b.x - b.px) * f; const cz = b.pz + (b.z - b.pz) * f;
      if (!shot.fromBelow && Math.hypot(cx - hx, cz - COURT.hoopZ) <= r - 0.02) scoreBasket(s, ctx, lane, shot);
    } else if (b.py < COURT.rimY && b.y >= COURT.rimY) {
      const f = (COURT.rimY - b.py) / ((b.y - b.py) || 1);
      const cx = b.px + (b.x - b.px) * f; const cz = b.pz + (b.z - b.pz) * f;
      if (Math.hypot(cx - hx, cz - COURT.hoopZ) <= r) shot.fromBelow = true;
    }
  });
  spinRotation(b, dt);
  for (const e of lane.events) {
    if (e.kind !== 'solid') continue;
    const v = Math.min(1, e.impact / 9);
    if (e.id === 'rim' || e.id === 'bracket') { shot.rimHits++; ctx.sound('bbRim', 0.3 + v * 0.7); ctx.haptic('light'); }
    else if (e.id === 'board') { shot.boardHits++; ctx.sound('bbBackboard', 0.3 + v * 0.7); }
    else if (e.id === 'floor') { shot.floorHits++; ctx.sound('bbBounce', 0.15 + v * 0.7); }
  }
  lane.trail[lane.trailHead * 3] = b.x; lane.trail[lane.trailHead * 3 + 1] = b.y; lane.trail[lane.trailHead * 3 + 2] = b.z;
  lane.trailHead = (lane.trailHead + 1) % TRAIL_LEN; lane.trailN = Math.min(TRAIL_LEN, lane.trailN + 1);
  if (shot.resolved) return;
  shot.age += dt;
  const bad = !b.isFinite();
  if (shot.scored) resolveLane(s, ctx, lane, true);
  else if ((shot.floorHits > 0 && shot.age > 0.2) || shot.age > SHOT.timeout || bad || Math.abs(b.x) > COURT.floorHalfW + 2) {
    if (bad) b.place(lane.pos.x, COURT.releaseY, lane.pos.z);
    resolveLane(s, ctx, lane, false);
  }
}

function scoreBasket(s: BasketballState, ctx: Ctx, lane: Lane, shot: NonNullable<Lane['shot']>): void {
  shot.scored = true;
  shot.clean = shot.rimHits === 0 && shot.boardHits === 0;
  shot.bank = shot.boardHits > 0 && shot.rimHits === 0;
  shot.three = isThreePoint(lane.pos, lane.hoopX);
  const base = shot.three ? 3 : 2;
  const combo = lane.combo + 1;
  let bonus = 0;
  if (s.settings.arcade) { if (shot.clean) bonus += 1; bonus += combo >= 5 ? 2 : combo >= 3 ? 1 : 0; }
  shot.bonus = bonus; shot.points = base + bonus;
  lane.bumps.push({ age: 0, strength: Math.min(1, 0.4 + lane.ball.speed / 8) });
  if (lane.bumps.length > 3) lane.bumps.shift();
  ctx.sound(shot.clean ? 'bbSwish' : 'bbBasket', 0.8);
  if (combo >= 3 && s.settings.arcade) ctx.sound('bbCombo', 0.7);
  ctx.haptic(shot.clean ? 'medium' : 'light');
  const pc = s.particles.colorIndex('#FFD84A');
  lane.view.project(lane.hoopX, COURT.rimY, COURT.hoopZ, { x: 0, y: 0, scale: 0, depth: 0 });
  const o = { x: 0, y: 0, scale: 0, depth: 0 };
  lane.view.project(lane.hoopX, COURT.rimY - 0.2, COURT.hoopZ, o);
  s.particles.burst(o.x + lane.x0, o.y, shot.clean ? 22 : 14, 120, 0.8, 3, pc, () => ctx.rng.next());
}

/** Tie handling and the end of the match. Returns true when the match was ended. */
function checkEnd(s: BasketballState, ctx: Ctx): boolean {
  const a = s.stats.p1.points; const b = s.stats.p2.points;
  if (s.settings.mode === 'timeAttack') {
    if (s.clock > 0) return false;
    const busy = s.lanes.some(l => l.life.phase === 'flight' || l.life.phase === 'resolve');
    if (busy) return false;
    if (a !== b) return finish(s, ctx, a > b ? 'p1' : 'p2', s.sudden ? 'suddenDeath' : 'time');
    s.sudden = true;
    return false;
  }
  const n = s.settings.attempts;
  const t1 = s.stats.p1.shots; const t2 = s.stats.p2.shots;
  if (t1 !== t2 || t1 < n) return false;
  if (a !== b) return finish(s, ctx, a > b ? 'p1' : 'p2', t1 > n ? 'extra' : 'score');
  if (t1 - n >= 10) return finish(s, ctx, 'draw', 'draw');
  s.sudden = true;
  return false;
}

function finish(s: BasketballState, ctx: Ctx, winner: PlayerId | 'draw', reason: string): boolean {
  s.finished = true; s.winner = winner;
  ctx.endRound({ winner, reason });
  return true;
}

function nextTurn(s: BasketballState, ctx: Ctx, lane: Lane): void {
  if (checkEnd(s, ctx)) return;
  s.kick++;
  s.shooter = s.kick % 2 === 0 ? 'p1' : 'p2';
  lane.owner = s.shooter;
  s.flip = s.settings.local && s.shooter === 'p2';
  lane.gesture = new ShotGesture(s.shooter, SWIPE_LIMITS);
  prepareLane(s, lane);
}

export function stepBasketball(s: BasketballState, dt: number, ctx: Ctx): void {
  if (s.finished) return;
  s.time += dt;
  s.particles.update(dt);
  if (s.settings.mode === 'timeAttack' && s.clock > 0) s.clock = Math.max(0, s.clock - dt);
  for (const lane of s.lanes) {
    lane.life.tick(dt);
    for (let i = lane.bumps.length - 1; i >= 0; i--) { lane.bumps[i].age += dt; if (lane.bumps[i].age > 1) lane.bumps.splice(i, 1); }
    if (lane.banner) lane.banner.t += dt;
    if (s.settings.mode === 'moving' && (lane.life.phase === 'prepare' || lane.life.phase === 'flight')) {
      lane.hoopX = hoopOffset(lane.moveN, s.time);
      placeHoop(lane.world, lane.hoopX);
    }
    if (lane.life.phase === 'flight') stepLaneFlight(s, ctx, lane, dt);
    else if (lane.life.phase === 'resolve') {
      lane.events.length = 0;
      if (lane.shot) stepBall(lane.world, lane.ball, dt, lane.events);
      spinRotation(lane.ball, dt);
      lane.hold -= dt;
      if (lane.hold <= 0) {
        lane.life.advance('between');
        if (s.settings.lanes === 1) nextTurn(s, ctx, lane);
        else if (!checkEnd(s, ctx)) prepareLane(s, lane);
      }
    }
  }
  if (s.settings.lanes === 2 && s.clock <= 0 && !s.finished) checkEnd(s, ctx);
}

export function basketballZones(orientation: 'portrait' | 'landscape', config?: GameConfiguration): ControlZone[] {
  void orientation;
  const mode = config?.options.mode;
  if (mode === 'timeAttack') {
    const left: ControlZone = { id: 'p1-area', player: 'p1', kind: 'drag', rect: { x: 0, y: 0, width: 0.5, height: 1 } };
    if (config?.mode === 'local') return [left, { id: 'p2-area', player: 'p2', kind: 'drag', rect: { x: 0.5, y: 0, width: 0.5, height: 1 } }];
    return [left];
  }
  if (config?.mode === 'local') return splitZones('portrait', 'drag', 0.5);
  return [{ id: 'p1-area', player: 'p1', kind: 'drag', rect: { x: 0, y: 0, width: 1, height: 1 } }];
}

export const basketballStats = (s: BasketballState): Record<string, number> => basketballStatsRecord(s.stats, s.time);
export function resetBasketballRound(s: BasketballState, ctx: Ctx): void { Object.assign(s, createBasketballState(ctx.config)); }

const RENDERER = createBasketballRenderer();

export const basketballModule: GameModule<BasketballState, never, BasketballEvent, GameConfiguration> = {
  id: 'basketball',
  timing: 'real-time',
  continuous: true,
  logicalSize: { width: BB_W, height: BB_H },
  rules: { evaluate: () => null },
  renderer: RENDERER,
  validateConfig: config => validateBasketballOptions(config.options),
  createInitialState: config => createBasketballState(config),
  handleInput: (s: BasketballState, input: GameInput, ctx) => handleBasketballInput(s, input, ctx),
  update: (s, dt, ctx) => stepBasketball(s, dt, ctx),
  resetRound: (s, ctx) => resetBasketballRound(s, ctx),
  createZones: basketballZones,
  createAI: (config, rng) => (config.mode === 'ai' ? createBasketballAI(config, rng) : null),
  getStats: basketballStats,
  dispose: s => { s.particles.clear(); for (const l of s.lanes) l.gesture.cancel(); },
};

export { hoopOffset };
