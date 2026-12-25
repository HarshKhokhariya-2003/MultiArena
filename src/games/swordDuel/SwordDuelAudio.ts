import type { EngineContext } from '../shared/core/GameTypes';
import type { AttackKind } from './SwordDuelConfig';

export type Sink = Pick<EngineContext<never>, 'sound' | 'haptic'>;
export const swingSound = (c: Sink, k: AttackKind): void => { c.sound(k === 'heavy' ? 'swordHeavy' : 'swordLight', 1); };
export const blockSound = (c: Sink, perfect: boolean): void => { c.sound('swordBlock', perfect ? 1 : 0.75); c.haptic(perfect ? 'medium' : 'light'); };
export const clashSound = (c: Sink): void => { c.sound('swordClash', 1); c.haptic('medium'); };
export const dodgeSound = (c: Sink): void => { c.sound('swordDodge', 0.9); };
export const guardBreakSound = (c: Sink): void => { c.sound('guardBreak', 1); c.haptic('heavy'); };
export const hitSound = (c: Sink, k: AttackKind): void => { c.sound(k === 'heavy' ? 'spinHitHeavy' : 'spinHitLight', 0.9); c.haptic(k === 'heavy' ? 'heavy' : 'medium'); };
