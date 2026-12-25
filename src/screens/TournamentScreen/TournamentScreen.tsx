import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { TAB_BAR_HEIGHT } from '../../components/common/CustomTabBar';
import { PlayCardArt } from '../../components/arcade/PlayCardArt';
import { colors, radius, spacing, typography } from '../../theme';

const FORMATS = [
  { n: 3, text: 'Best of 3', sub: 'Quick showdown' },
  { n: 5, text: 'Best of 5', sub: 'Balanced match' },
  { n: 7, text: 'Best of 7', sub: 'Full championship' },
];

/** Informational only: tournament logic is planned for a later phase, so there are no start buttons here. */
export function TournamentScreen() {
  return (
    <ScreenContainer scroll testID="tournament-screen" edges={['top']} bottomInset={TAB_BAR_HEIGHT}>
      <Text style={styles.title} accessibilityRole="header">Tournament</Text>
      <View style={styles.hero}>
        <PlayCardArt kind="tournament" size={120} />
        <Text style={styles.heroTitle}>Championship mode</Text>
        <Text style={styles.heroText}>Play a rotation of mini-games, collect points and crown a champion.</Text>
        <View style={styles.soon}><Text style={styles.soonText}>Coming soon</Text></View>
      </View>
      <Text style={styles.section}>Planned formats</Text>
      {FORMATS.map(f => (
        <View key={f.n} style={styles.row}>
          <View style={styles.num}><Text style={styles.numText}>{f.n}</Text></View>
          <View>
            <Text style={styles.rowTitle}>{f.text}</Text>
            <Text style={styles.rowSub}>{f.sub}</Text>
          </View>
        </View>
      ))}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.title, color: colors.text, textTransform: 'uppercase', letterSpacing: 2 },
  hero: { alignItems: 'center', backgroundColor: '#2E2A52', borderRadius: radius.lg, padding: spacing.xl, marginTop: spacing.lg },
  heroTitle: { ...typography.title, color: colors.text, marginTop: spacing.md },
  heroText: { ...typography.body, color: colors.textMuted, textAlign: 'center', marginTop: spacing.xs, lineHeight: 21 },
  soon: { marginTop: spacing.lg, paddingHorizontal: spacing.lg, height: 30, borderRadius: radius.pill, backgroundColor: colors.accent, justifyContent: 'center' },
  soonText: { ...typography.caption, color: colors.background, textTransform: 'uppercase' },
  section: { ...typography.caption, fontSize: 13, color: colors.accent, textTransform: 'uppercase', letterSpacing: 2, marginTop: spacing.xl, marginBottom: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 3, borderColor: colors.ink, padding: spacing.lg, marginBottom: spacing.sm },
  num: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.backgroundDeep, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md },
  numText: { ...typography.title, color: colors.accent },
  rowTitle: { ...typography.heading, color: colors.text },
  rowSub: { ...typography.body, fontSize: 13, color: colors.textMuted },
});
