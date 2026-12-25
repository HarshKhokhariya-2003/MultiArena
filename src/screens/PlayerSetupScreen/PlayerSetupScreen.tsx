import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AppHeader } from '../../components/common/AppHeader';
import { ArcadeButton } from '../../components/common/ArcadeButton';
import { Icon } from '../../components/common/Icon';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { CategoryChip } from '../../components/arcade/CategoryChip';
import { DifficultySelector } from '../../components/arcade/DifficultySelector';
import { ArenaPreview } from '../../components/arcade/ArenaPreview';
import { ArenaPicker, RosterPicker } from '../../components/arcade/RosterPicker';
import { PlayerSetupCard } from '../../components/players/PlayerSetupCard';
import { getGame, isGamePlayable, sanitizeMatchOptions } from '../../games/registry/gameSelectors';
import type { Difficulty, GameMode, MatchOptions, MatchOptionValue } from '../../games/registry/gameTypes';
import type { RootScreenProps } from '../../navigation/types';
import { useGameStore } from '../../stores/useGameStore';
import { usePlayerStore } from '../../stores/usePlayerStore';
import { ROSTER_KEYS, arenaNoun, capitalize } from '../../games/shared/characters/Roster';
import { colors, radius, spacing, typography } from '../../theme';
import { normalizeName, validatePlayers, type PlayerConfig } from '../../utils/playerConfig';

export function PlayerSetupScreen({ navigation, route }: RootScreenProps<'PlayerSetup'>) {
  const game = getGame(route.params.gameId);
  const saved1 = usePlayerStore(s => s.player1);
  const saved2 = usePlayerStore(s => s.player2);
  const savedDifficulty = usePlayerStore(s => s.difficulty);
  const savePlayers = usePlayerStore(s => s.savePlayers);
  const setDifficulty = usePlayerStore(s => s.setDifficulty);
  const setPending = useGameStore(s => s.setPending);

  const [mode, setMode] = useState<GameMode>(route.params.mode);
  const [p1, setP1] = useState<PlayerConfig>(saved1);
  const [p2, setP2] = useState<PlayerConfig>(saved2);
  const [difficulty, setLocalDifficulty] = useState<Difficulty>(() => {
    const wanted = route.params.difficulty ?? savedDifficulty;
    return game.difficulties.includes(wanted) ? wanted : game.difficulties[0];
  });
  const [options, setOptions] = useState<MatchOptions>(() => sanitizeMatchOptions(game, route.params.options));
  const section = game.roster ? route.params.section : undefined;
  const [savedNote, setSavedNote] = useState(false);

  const playable = isGamePlayable(game);
  const validation = useMemo(() => validatePlayers(mode, p1, p2), [mode, p1, p2]);
  const touch = <T,>(setter: (v: T) => void) => (v: T) => { setSavedNote(false); setter(v); };

  const persist = useCallback(() => {
    const c1 = { ...p1, name: normalizeName(p1.name) };
    const c2 = { ...p2, name: normalizeName(p2.name) };
    // In AI mode player 2 is the AI, so keep whatever was previously saved for the human second player.
    savePlayers(c1, mode === 'local' ? c2 : saved2);
    setDifficulty(difficulty);
    return { c1, c2 };
  }, [p1, p2, mode, saved2, difficulty, savePlayers, setDifficulty]);

  const onSave = () => {
    if (!validation.valid) return;
    persist();
    setSavedNote(true);
  };

  const onStart = () => {
    if (!validation.valid || !playable) return;
    const { c1, c2 } = persist();
    const aiOpponent: PlayerConfig = { name: 'CPU', avatar: 'robot', color: c1.color === 'blue' ? 'coral' : 'blue' };
    setPending({ gameId: game.id, mode, difficulty, options, player1: c1, player2: mode === 'ai' ? aiOpponent : c2 });
    navigation.navigate('Gameplay', { gameId: game.id, mode, difficulty, options });
  };

  const setOption = (key: string, value: MatchOptionValue) => { setSavedNote(false); setOptions(o => ({ ...o, [key]: value })); };

  return (
    <ScreenContainer scroll testID="player-setup-screen">
      <AppHeader title="Match setup" onBack={navigation.goBack} />
      <Text style={styles.gameName}>{section === 'character' ? `${game.title} · Change ${game.roster?.noun.toLowerCase()}` : section === 'arena' ? `${game.title} · Change ${game.roster ? arenaNoun(game.roster.kind) : 'arena'}` : game.title}</Text>

      {!section && game.modes.length > 1 ? (
        <View style={styles.modeRow}>
          {game.modes.map(m => (
            <CategoryChip key={m} testID={`mode-${m}`} label={m === 'ai' ? 'Single player' : 'Two players'} selected={mode === m} onPress={() => touch(setMode)(m)} />
          ))}
        </View>
      ) : null}

      {!section ? <PlayerSetupCard
        idPrefix="p1"
        title={mode === 'ai' ? 'You' : 'Player 1'}
        value={p1}
        onChange={touch(setP1)}
        error={validation.errors.p1}
        takenColor={mode === 'local' ? p2.color : undefined}
      /> : null}
      {!section && mode === 'local' ? (
        <PlayerSetupCard idPrefix="p2" title="Player 2" value={p2} onChange={touch(setP2)} error={validation.errors.p2} takenColor={p1.color} />
      ) : null}
      {!section && validation.errors.colors ? <Text style={styles.error} testID="color-error">{validation.errors.colors}</Text> : null}

      {!section && mode === 'ai' ? (
        <View style={styles.block}>
          <Text style={styles.label}>AI difficulty</Text>
          <DifficultySelector value={difficulty} options={game.difficulties} onChange={touch(setLocalDifficulty)} />
        </View>
      ) : null}

      {game.roster ? (
        <>
          {section !== 'arena' ? <RosterPicker idPrefix="p1" roster={game.roster} title={game.roster.shared ? game.roster.noun : mode === 'ai' ? `You · ${game.roster.noun}` : `Player 1 · ${game.roster.noun}`} tint={colors.playerOne}
            value={String(options[ROSTER_KEYS.p1])} onChange={id => setOption(ROSTER_KEYS.p1, id)} /> : null}
          {section !== 'arena' && !game.roster.shared ? <RosterPicker idPrefix="p2" roster={game.roster} title={mode === 'ai' ? `Opponent · ${game.roster.noun}` : `Player 2 · ${game.roster.noun}`} tint={colors.playerTwo}
            value={String(options[ROSTER_KEYS.p2])} onChange={id => setOption(ROSTER_KEYS.p2, id)} /> : null}
          {section !== 'character' ? <ArenaPicker arenas={game.roster.arenas} value={String(options[ROSTER_KEYS.arena])} onChange={id => setOption(ROSTER_KEYS.arena, id)} title={capitalize(arenaNoun(game.roster.kind))} preview={<ArenaPreview kind={game.roster.kind} id={String(options[ROSTER_KEYS.arena])} />} /> : null}
        </>
      ) : null}

      {!section ? game.matchOptions.filter(opt => !(game.roster && (Object.values(ROSTER_KEYS) as string[]).includes(opt.key))).map(opt => (
        <View key={opt.key} style={styles.block}>
          <Text style={styles.label}>{opt.label}</Text>
          <View style={styles.chips}>
            {opt.choices.map(c => (
              <CategoryChip key={String(c.value)} testID={`opt-${opt.key}-${c.value}`} label={c.label} selected={options[opt.key] === c.value} onPress={() => setOption(opt.key, c.value)} />
            ))}
          </View>
        </View>
      )) : null}

      {!playable ? (
        <View style={styles.banner} testID="setup-dev-banner">
          <Icon name="lock" size={18} color={colors.accent} />
          <Text style={styles.bannerText}>{game.title} can’t be started yet. Save your settings and they’ll be ready when gameplay ships.</Text>
        </View>
      ) : null}

      <View style={styles.actions}>
        {playable ? (
          <ArcadeButton testID="btn-start" label="Start match" icon="play" onPress={onStart} disabled={!validation.valid} />
        ) : (
          <ArcadeButton testID="btn-save" label="Save settings" icon="check" onPress={onSave} disabled={!validation.valid} />
        )}
        {savedNote ? <Text style={styles.saved} testID="saved-note">Settings saved</Text> : null}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  gameName: { ...typography.title, color: colors.text, textAlign: 'center', marginBottom: spacing.lg },
  modeRow: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm, marginBottom: spacing.lg },
  block: { marginTop: spacing.md, marginBottom: spacing.sm },
  label: { ...typography.caption, fontSize: 12, color: colors.accent, textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  error: { ...typography.body, fontSize: 13, color: colors.danger, marginBottom: spacing.sm },
  banner: { flexDirection: 'row', gap: spacing.md, padding: spacing.lg, marginTop: spacing.lg, borderRadius: radius.md, backgroundColor: 'rgba(232,184,92,0.1)', borderWidth: 1, borderColor: colors.accentDark },
  bannerText: { ...typography.body, flex: 1, fontSize: 13, color: colors.text, lineHeight: 19 },
  actions: { marginTop: spacing.xl, alignItems: 'stretch' },
  saved: { ...typography.caption, color: colors.success, textAlign: 'center', marginTop: spacing.md, textTransform: 'uppercase' },
});
