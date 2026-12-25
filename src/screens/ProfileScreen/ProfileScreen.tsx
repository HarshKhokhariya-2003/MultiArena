import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ArcadeButton } from '../../components/common/ArcadeButton';
import { CoinBadge } from '../../components/common/CoinBadge';
import { AnimatedPressable } from '../../components/common/AnimatedPressable';
import { Icon } from '../../components/common/Icon';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { TAB_BAR_HEIGHT } from '../../components/common/CustomTabBar';
import { PlayerAvatar } from '../../components/players/PlayerAvatar';
import { PlayerSetupCard } from '../../components/players/PlayerSetupCard';
import type { TabScreenProps } from '../../navigation/types';
import { useFavoritesStore } from '../../stores/useFavoritesStore';
import { usePlayerStore } from '../../stores/usePlayerStore';
import { colors, radius, spacing, typography } from '../../theme';
import { normalizeName, validatePlayers, type PlayerConfig } from '../../utils/playerConfig';

export function ProfileScreen({ navigation }: TabScreenProps<'Profile'>) {
  const profile = usePlayerStore(s => s.player1);
  const coins = usePlayerStore(s => s.coins);
  const updateProfile = usePlayerStore(s => s.updateProfile);
  const favoriteCount = useFavoritesStore(s => s.favorites.length);
  const recentCount = useFavoritesStore(s => s.recent.length);
  const [draft, setDraft] = useState<PlayerConfig>(profile);
  const [saved, setSaved] = useState(false);

  const validation = validatePlayers('ai', draft, draft);
  const dirty = draft.name !== profile.name || draft.avatar !== profile.avatar || draft.color !== profile.color;

  const save = () => {
    if (!validation.valid) return;
    updateProfile({ ...draft, name: normalizeName(draft.name) });
    setSaved(true);
  };

  return (
    <ScreenContainer scroll testID="profile-screen" edges={['top']} bottomInset={TAB_BAR_HEIGHT}>
      <View style={styles.top}>
        <Text style={styles.title} accessibilityRole="header">Profile</Text>
        <AnimatedPressable testID="profile-settings" onPress={() => navigation.navigate('Settings')} accessibilityLabel="Open settings" style={styles.iconBtn}>
          <Icon name="settings" size={20} color={colors.text} />
        </AnimatedPressable>
      </View>

      <View style={styles.hero}>
        <PlayerAvatar avatar={profile.avatar} color={profile.color} size={84} />
        <Text style={styles.name}>{profile.name}</Text>
        <CoinBadge amount={coins} />
      </View>

      <View style={styles.stats}>
        <Stat label="Favorites" value={favoriteCount} />
        <Stat label="Recent games" value={recentCount} />
      </View>

      <PlayerSetupCard idPrefix="profile" title="Your profile" value={draft} onChange={d => { setSaved(false); setDraft(d); }} error={validation.errors.p1} />
      <ArcadeButton testID="profile-save" label="Save profile" icon="check" onPress={save} disabled={!validation.valid || !dirty} />
      {saved ? <Text style={styles.saved}>Profile saved</Text> : null}
    </ScreenContainer>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { ...typography.title, color: colors.text, textTransform: 'uppercase', letterSpacing: 2 },
  iconBtn: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 3, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  hero: { alignItems: 'center', gap: spacing.sm, marginVertical: spacing.xl },
  name: { ...typography.title, color: colors.text },
  stats: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.lg },
  stat: { flex: 1, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 3, borderColor: colors.ink, padding: spacing.lg, alignItems: 'center' },
  statValue: { ...typography.title, color: colors.accent },
  statLabel: { ...typography.caption, fontSize: 11, color: colors.textMuted, textTransform: 'uppercase', marginTop: 2 },
  saved: { ...typography.caption, color: colors.success, textAlign: 'center', marginTop: spacing.md, textTransform: 'uppercase' },
});
