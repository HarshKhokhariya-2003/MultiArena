import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { ControlsProps } from '../../shared/core/GameTypes';
import { TutorialOverlay, type TutorialStep } from '../../shared/tutorial/TutorialOverlay';
import type { BasketballEvent } from '../BasketballEngine';

export const BASKETBALL_TUTORIAL_ID = 'basketball';

export const BASKETBALL_STEPS: readonly TutorialStep<BasketballEvent>[] = [
  { text: 'Swipe up on the court to shoot.', hint: 'Start near the ball and swipe up: straight up aims at the hoop. The dotted line shows where the shot will go.', done: e => e.type === 'launched' },
  { text: 'A longer, faster swipe is a stronger throw.', hint: 'A slower swipe gives a higher arc. Short of the rim? Swipe a little further.', done: e => e.type === 'resolved' },
  { text: 'Swishes and combos score extra in arcade modes.', hint: 'Three-point positions are worth 3. Keep your streak alive!', done: e => e.type === 'resolved' },
];

export function BasketballControls({ session }: ControlsProps) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none" testID="basketball-controls">
      <TutorialOverlay id={BASKETBALL_TUTORIAL_ID} session={session as never} steps={BASKETBALL_STEPS} top={84} />
    </View>
  );
}
