import { angleDelta } from '../shared/animation/angles';
import { Meter } from '../shared/combat/Meter';
import type { PlayerId } from '../shared/core/GameTypes';
import { SwordAudio } from './SwordDuelAudioFacade';
import { SWORD_BALANCE as B, type AttackKind, type AttackSpec } from './SwordDuelConfig';
import { addDamage, bump } from './SwordDuelStatistics';
import type { CombatState, Fighter, SwordState } from './SwordDuelTypes';

/** Which state may follow which. Anything else is rejected, so the fighter can never enter an impossible situation. */
const ALLOWED: Record<CombatState, readonly CombatState[]> = {
  idle: ['moving', 'attackWindup', 'blocking', 'dodging', 'hitStun', 'guardBreak', 'defeated'],
  moving: ['idle', 'attackWindup', 'blocking', 'dodging', 'hitStun', 'guardBreak', 'defeated'],
  attackWindup: ['attacking', 'hitStun', 'defeated'],
  attacking: ['attackRecovery', 'hitStun', 'defeated'],
  attackRecovery: ['idle', 'moving', 'hitStun', 'defeated'],
  blocking: ['idle', 'moving', 'dodging', 'guardBreak', 'hitStun', 'defeated'],
  dodging: ['idle', 'moving', 'hitStun', 'defeated'],
  hitStun: ['idle', 'hitStun', 'defeated'],
  guardBreak: ['idle', 'defeated'],
  defeated: [],
};

export const canTransition = (from: CombatState, to: CombatState): boolean => ALLOWED[from].includes(to);

/** Moves to a new state if the transition is allowed. */
export function transition(f: Fighter, to: CombatState): boolean {
  if (f.state === to) return true;
  if (!canTransition(f.state, to)) return false;
  f.state = to;
  f.stateT = 0;
  return true;
}

/** Free to start something new (move, attack, block, dodge). */
export const isFree = (f: Fighter): boolean => f.state === 'idle' || f.state === 'moving';

export const attackSpec = (f: Fighter): AttackSpec => (f.attack === 'heavy' ? B.heavy : B.light);
const dur = (f: Fighter, t: number): number => t * f.spec.timeScale;

export function spendStamina(f: Fighter, amount: number): void {
  f.stamina.drain(amount);
  f.sinceSpend = 0;
}

/** Starts a swing. Returns false if the fighter cannot attack now (wrong state or not enough stamina). */
export function startAttack(s: SwordState, f: Fighter, kind: AttackKind, audio: SwordAudio): boolean {
  if (!isFree(f) || s.resolution || s.ended) return false;
  const spec = kind === 'heavy' ? B.heavy : B.light;
  if (!f.stamina.can(spec.stamina)) return false;
  if (!transition(f, 'attackWindup')) return false;
  spendStamina(f, spec.stamina);
  f.attack = kind;
  f.swingId = ++s.swingCounter;
  f.swingHit = false;
  f.swingDodged = false;
  audio.swing(kind);
  return true;
}

export function startDodge(s: SwordState, f: Fighter, awayX: number, awayY: number, audio: SwordAudio): boolean {
  if ((!isFree(f) && f.state !== 'blocking') || s.resolution || s.ended) return false;
  if (!f.dodgeCd.ready || !f.stamina.can(B.dodgeCost)) return false;
  if (!transition(f, 'dodging')) return false;
  spendStamina(f, B.dodgeCost);
  f.dodgeCd.trigger();
  let dx = f.inX; let dy = f.inY;
  if (Math.hypot(dx, dy) < 0.25) { dx = awayX; dy = awayY; }
  const m = Math.hypot(dx, dy) || 1;
  f.dodgeDx = dx / m; f.dodgeDy = dy / m;
  f.invulnerable = true;
  f.vx = f.dodgeDx * B.dodgeSpeed; f.vy = f.dodgeDy * B.dodgeSpeed;
  audio.dodgeMove();
  return true;
}

const facing = (f: Fighter, tx: number, ty: number): number => Math.abs(angleDelta(f.face, Math.atan2(ty - f.y, tx - f.x)));

/** Whether `target` lies inside the swing's reach and arc. */
export function inReach(att: Fighter, target: Fighter): boolean {
  const spec = attackSpec(att);
  const d = Math.hypot(target.x - att.x, target.y - att.y);
  if (d > spec.range + B.fighterRadius) return false;
  return facing(att, target.x, target.y) <= spec.halfAngle;
}

type Pending = { att: Fighter; def: Fighter };

function applyKnockback(from: Fighter, to: Fighter, force: number): void {
  const dx = to.x - from.x; const dy = to.y - from.y; const d = Math.hypot(dx, dy) || 1;
  to.vx = (dx / d) * force; to.vy = (dy / d) * force;
}

const effect = (s: SwordState, kind: SwordState['effects'][number]['kind'], x: number, y: number, angle: number): void => {
  s.effects.push({ kind, x, y, age: 0, angle });
  if (s.effects.length > 8) s.effects.shift();
};
const burst = (s: SwordState, x: number, y: number, n: number, speed: number, color: string): void => { s.particles.burst(x, y, n, speed, 0.35, 2.5, s.particles.colorIndex(color), Math.random); };

/**
 * Deterministic hit detection. Every fighter in the active part of a swing is tested against the other once per step;
 * all candidates are collected first and then applied, so the order of the two fighters never matters. A swing hits at
 * most once (`swingHit`), and nothing is dealt once the round has a result.
 */
export function resolveHits(s: SwordState, audio: SwordAudio): void {
  if (s.resolution || s.ended) return;
  const pend: Pending[] = [];
  for (const id of ['p1', 'p2'] as const) {
    const att = s.fighters[id];
    const def = s.fighters[id === 'p1' ? 'p2' : 'p1'];
    if (att.state !== 'attacking' || att.swingHit || def.state === 'defeated') continue;
    if (inReach(att, def)) pend.push({ att, def });
  }
  if (pend.length === 2 && pend[0].att.state === 'attacking' && pend[1].att.state === 'attacking') {
    // Both blades meet: a clash. Nobody is hurt; both are pushed apart and recover.
    const [a, b] = [pend[0].att, pend[1].att];
    a.swingHit = true; b.swingHit = true;
    applyKnockback(b, a, B.clashKnockback); applyKnockback(a, b, B.clashKnockback);
    transition(a, 'attackRecovery'); transition(b, 'attackRecovery');
    a.stateT = -B.clashStun; b.stateT = -B.clashStun; // longer than a normal recovery
    effect(s, 'clash', (a.x + b.x) / 2, (a.y + b.y) / 2, Math.atan2(b.y - a.y, b.x - a.x));
    burst(s, (a.x + b.x) / 2, (a.y + b.y) / 2, 8, 140, '#FFF2B0');
    audio.clash();
    return;
  }
  for (const { att, def } of pend) {
    if (att.swingHit) continue;
    const spec = attackSpec(att);
    const ang = Math.atan2(def.y - att.y, def.x - att.x);
    const mx = (att.x + def.x) / 2; const my = (att.y + def.y) / 2;
    if (def.state === 'dodging' && def.invulnerable) {
      if (!att.swingDodged) { att.swingDodged = true; bump(s.stats, def.id, 'Dodges'); effect(s, 'dodge', def.x, def.y, ang); audio.dodged(); }
      continue;
    }
    att.swingHit = true;
    const guarding = def.state === 'blocking' && facing(def, att.x, att.y) <= B.blockArc;
    if (guarding) {
      bump(s.stats, def.id, 'Blocks');
      if (def.blockT <= B.perfectBlockWindow) {
        // Perfect block: free, and the attacker is thrown off balance.
        transition(att, 'hitStun'); att.stateT = 0;
        att.stateT = -(B.perfectBlockStun - B.hitStun);
        applyKnockback(def, att, spec.knockback * 0.5);
        effect(s, 'perfect', mx, my, ang); burst(s, mx, my, 10, 150, '#9FE3FF'); audio.block(true);
        continue;
      }
      const cost = spec.damage * B.blockCostFactor * (att.attack === 'heavy' ? 1.2 : 1);
      if (def.stamina.can(cost)) {
        spendStamina(def, cost);
        applyKnockback(att, def, spec.knockback * B.blockKnockbackFactor);
        effect(s, 'block', mx, my, ang); burst(s, mx, my, 6, 110, '#DDE8FF'); audio.block(false);
        continue;
      }
      // Stamina gone: the guard breaks. Chip damage goes through and the defender is stunned.
      def.stamina.drain(def.stamina.value);
      def.sinceSpend = 0;
      transition(def, 'guardBreak');
      applyKnockback(att, def, spec.knockback * 0.5);
      const chip = spec.damage * B.guardBreakChipFactor * att.spec.attackMul * def.spec.takenMul;
      damage(s, att, def, chip, true);
      effect(s, 'guardBreak', def.x, def.y, ang); burst(s, def.x, def.y, 12, 150, '#FFD36B'); audio.guardBreak();
      continue;
    }
    // A clean hit.
    const dmg = spec.damage * att.spec.attackMul * def.spec.takenMul;
    const defeated = damage(s, att, def, dmg, false);
    if (!defeated) {
      if (def.state !== 'guardBreak') { transition(def, 'hitStun'); def.stateT = 0; if (att.attack === 'heavy') def.stateT = -(B.heavyHitStun - B.hitStun); }
      applyKnockback(att, def, spec.knockback);
    } else applyKnockback(att, def, spec.knockback * 0.6);
    effect(s, 'hit', def.x, def.y, ang); burst(s, def.x, def.y, att.attack === 'heavy' ? 12 : 7, att.attack === 'heavy' ? 190 : 130, '#FFE066'); audio.hit(att.attack);
  }
}

/** Applies damage. In sudden death the first damage taken is final. Returns whether the defender is now defeated. */
function damage(s: SwordState, att: Fighter, def: Fighter, amount: number, chip: boolean): boolean {
  const dealt = s.suddenDeath ? def.health.value : amount;
  const got = def.health.drain(dealt);
  addDamage(s.stats, att.id, got);
  if (!chip) bump(s.stats, att.id, 'Hits');
  s.stats[`${def.id}Health` as 'p1Health' | 'p2Health'] = def.health.value;
  if (def.health.empty) { def.state = 'defeated'; def.stateT = 0; def.invulnerable = false; return true; }
  return false;
}

/** Progress a fighter's state timers. */
export function advanceState(f: Fighter, dt: number): void {
  f.stateT += dt;
  switch (f.state) {
    case 'attackWindup': {
      const spec = attackSpec(f);
      if (f.stateT >= dur(f, spec.windup) && transition(f, 'attacking')) {
        const lx = Math.cos(f.face); const ly = Math.sin(f.face);
        f.vx += lx * spec.lunge * 3; f.vy += ly * spec.lunge * 3;
        f.swingFlash = 1;
      }
      break;
    }
    case 'attacking':
      if (f.stateT >= dur(f, attackSpec(f).active)) transition(f, 'attackRecovery');
      break;
    case 'attackRecovery':
      if (f.stateT >= dur(f, attackSpec(f).recovery)) transition(f, 'idle');
      break;
    case 'dodging':
      if (f.stateT >= B.dodgeDash) f.invulnerable = false;
      if (f.stateT >= B.dodgeDash + B.dodgeRecover) transition(f, 'idle');
      break;
    case 'hitStun':
      if (f.stateT >= B.hitStun) transition(f, 'idle');
      break;
    case 'guardBreak':
      if (f.stateT >= B.guardBreakTime) transition(f, 'idle');
      break;
    default:
  }
  if (f.state !== 'dodging') f.invulnerable = false;
}

export const createMeters = (): { health: Meter; stamina: Meter } => ({ health: new Meter(B.maxHealth), stamina: new Meter(B.maxStamina) });
export type { PlayerId };
