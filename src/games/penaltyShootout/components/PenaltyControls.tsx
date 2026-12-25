import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { ControlsProps } from '../../shared/core/GameTypes';
import { TutorialOverlay, type TutorialStep } from '../../shared/tutorial/TutorialOverlay';
import type { PenaltyEvent } from '../PenaltyShootoutEngine';

export const PENALTY_TUTORIAL_ID = 'penaltyShootout';

/** Each step waits for the real thing: a launched shot, a settled kick, a keeper dive. */
export const PENALTY_STEPS: readonly TutorialStep<PenaltyEvent>[] = [
  { text: 'Swipe up from the ball toward the goal.', hint: 'Aim at a corner. A longer, faster swipe is a harder shot.', done: e => e.type === 'launched' },
  { text: 'Nice! Wait for the result.', hint: 'Bend your swipe sideways to curl the ball round the keeper.', done: e => e.type === 'resolved' },
  { text: 'Now you are the keeper.', hint: 'Drag to move along the line, flick left or right to dive, tap to jump.', done: e => e.type === 'dive' || e.type === 'resolved' },
];

/** Overlay only: all play happens through the touch surface under it. */
export function PenaltyControls({ session }: ControlsProps) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none" testID="penalty-controls">
      <TutorialOverlay id={PENALTY_TUTORIAL_ID} session={session as never} steps={PENALTY_STEPS} />
    </View>
  );
}
