import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { gameColors as colors, typography } from '../../../theme';
import { formatClock } from '../utils/timeUtils';

/** Match clock. Shows remaining time when a limit exists; urgent colour under ten seconds. */
export const GameTimer = React.memo(function GameTimer({ seconds, overtime }: { seconds: number | null; overtime?: boolean }) {
  if (seconds === null) return null;
  const urgent = seconds <= 10;
  return (
    <View style={[styles.pill, urgent && styles.urgent]} accessible accessibilityRole="timer" accessibilityLabel={`${overtime ? 'Overtime, ' : ''}${seconds} seconds left`}>
      <Text style={[styles.text, urgent && styles.textUrgent]}>{overtime ? `OT ${formatClock(seconds)}` : formatClock(seconds)}</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  pill: { paddingHorizontal: 12, height: 30, borderRadius: 15, backgroundColor: colors.ink, justifyContent: 'center', borderWidth: 2, borderColor: colors.ink },
  urgent: { backgroundColor: colors.danger },
  text: { ...typography.heading, fontSize: 16, color: colors.text },
  textUrgent: { color: colors.text },
});
