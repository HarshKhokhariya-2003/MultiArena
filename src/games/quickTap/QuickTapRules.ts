import type { QtMode } from './QuickTapTypes';

/** Short rules shown in the pause menu. */
export const QT_RULES: Record<QtMode, readonly string[]> = {
  duel: ['Wait for the green GO signal, then tap your pad as fast as you can.', 'Tapping before GO is a false start. Faster tap wins the round.', 'Times within 8 ms are a tie and the round is replayed.'],
  speed: ['Tap your pad as many times as you can before time runs out.', 'Every finger press counts once. Holding does not count.', 'Most taps wins.'],
  target: ['Tap targets before they vanish. Gold stars are worth more.', 'Do not tap the red X discs. Missing the board costs points.', 'Chain hits for a combo multiplier.'],
  color: ['A colour and shape is shown. Wait for GO, then tap the item that matches both.', 'A wrong tap locks you out for a moment. Tapping early is a false start.', 'The first correct tap wins the round.'],
  precision: ['A marker sweeps the bar. Tap when it is inside the gold zone.', 'Closer to the centre scores more: Perfect, Great, Good, Miss.', 'Each round is faster with a smaller zone.'],
  challenge: ['Play the 40 solo levels in order. Each level has a goal and up to three stars.', 'Beat the goal to unlock the next level.', 'Levels with several stages must be cleared in a row.'],
};
