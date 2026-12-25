import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../../theme';

type Props = { title: string; items: readonly string[]; numbered?: boolean; accent: string };

export const GameRulesCard = React.memo(function GameRulesCard({ title, items, numbered, accent }: Props) {
  return (
    <View style={styles.card}>
      <Text style={styles.title} accessibilityRole="header">{title}</Text>
      {items.map((t, i) => (
        <View key={t} style={styles.row}>
          <View style={[styles.bullet, { backgroundColor: accent }]}>
            {numbered ? <Text style={styles.num}>{i + 1}</Text> : null}
          </View>
          <Text style={styles.text}>{t}</Text>
        </View>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 3, borderColor: colors.ink, padding: spacing.lg, marginTop: spacing.md },
  title: { ...typography.title, fontSize: 22, color: colors.text, marginBottom: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'flex-start', marginTop: spacing.sm },
  bullet: { width: 22, height: 22, borderRadius: 11, borderWidth: 2.5, borderColor: colors.ink, marginTop: 1, alignItems: 'center', justifyContent: 'center' },
  num: { ...typography.caption, fontSize: 11, color: colors.background, letterSpacing: 0 },
  text: { ...typography.body, flex: 1, marginLeft: spacing.md, color: colors.text, lineHeight: 21 },
});
