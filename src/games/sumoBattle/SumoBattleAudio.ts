import type { EngineContext } from '../shared/core/GameTypes';

type Sink = Pick<EngineContext<never>, 'sound' | 'haptic'>;
export const stepSound = (c: Sink, v: number): void => c.sound('sumoStep', v);
export const chargeSound = (c: Sink): void => { c.sound('sumoCharge', 1); c.haptic('light'); };
export const bodyHitSound = (c: Sink, closing: number): void => { c.sound('sumoBody', Math.min(1, closing / 400)); c.haptic(closing > 220 ? 'heavy' : 'medium'); };
export const guardHitSound = (c: Sink): void => { c.sound('sumoGuard', 1); c.haptic('light'); };
export const ringOutSound = (c: Sink): void => { c.sound('ringOut', 1); c.haptic('heavy'); };
