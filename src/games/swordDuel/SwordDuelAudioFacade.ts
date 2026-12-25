import type { AttackKind } from './SwordDuelConfig';

/** What the combat rules tell the outside world. The engine implements it with real sound and haptics; tests can fake it. */
export interface SwordAudio {
  swing(kind: AttackKind): void;
  hit(kind: AttackKind): void;
  block(perfect: boolean): void;
  clash(): void;
  dodgeMove(): void;
  dodged(): void;
  guardBreak(): void;
}
