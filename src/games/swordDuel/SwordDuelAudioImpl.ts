import type { SwordAudio } from './SwordDuelAudioFacade';
import { blockSound, clashSound, dodgeSound, guardBreakSound, hitSound, swingSound, type Sink } from './SwordDuelAudio';

export const createSwordAudio = (ctx: Sink): SwordAudio => ({
  swing: k => swingSound(ctx, k),
  hit: k => hitSound(ctx, k),
  block: p => blockSound(ctx, p),
  clash: () => clashSound(ctx),
  dodgeMove: () => dodgeSound(ctx),
  dodged: () => ctx.haptic('light'),
  guardBreak: () => guardBreakSound(ctx),
});
