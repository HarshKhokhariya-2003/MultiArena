import React, { useEffect, useState } from 'react';
import { StatusBar, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArcadeButton } from '../../../components/common/ArcadeButton';
import { gameColors as colors, typography } from '../../../theme';
import type { GameSession } from '../core/GameSession';
import type { GameDefinition, RoundOutcome, SessionSnapshot } from '../core/GameTypes';
import { CountdownOverlay, GoFlash } from './CountdownOverlay';
import { GameHUD } from './GameHUD';
import { GameLoadingOverlay } from './GameLoadingOverlay';
import { PauseModal } from './PauseModal';
import { RoundResultOverlay } from './RoundResultOverlay';

type Props = {
  session: GameSession<any, any, any, any> | null;
  snapshot: SessionSnapshot;
  title: string;
  definition?: GameDefinition;
  onExit: () => void;
  /** Whether to show round pips under each player (best-of formats). */
  children: React.ReactNode;
};

/**
 * The shared match screen: HUD, the game's own content, and the overlays for loading, countdown, pause, round
 * results and errors. Games decide what goes inside; the container decides how a match is presented.
 */
export function GameplayContainer({ session, snapshot, title, definition, onExit, children }: Props) {
  const insets = useSafeAreaInsets();
  const [outcome, setOutcome] = useState<RoundOutcome | null>(null);

  useEffect(() => {
    if (!session) return undefined;
    return session.events.on('roundOver', e => setOutcome(e.outcome));
  }, [session]);

  const status = snapshot.status;
  const showRounds = (session?.config.format.bestOf ?? 1) > 1;
  const players = session?.config.players;
  const canPause = status === 'playing' || status === 'countdown';

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom }]} testID="gameplay-container">
      <StatusBar barStyle="light-content" />
      {session && players ? (
        <GameHUD title={title} players={players} snapshot={snapshot} showRounds={showRounds} canPause={canPause} onPause={() => session.pause()} />
      ) : null}
      <View style={styles.body}>
        {session && status !== 'idle' && status !== 'loading' && status !== 'error' ? children : null}
        {session && players ? (
          <>
            {status === 'countdown' ? <CountdownOverlay value={snapshot.countdown} round={snapshot.round} showRound={showRounds} resuming={snapshot.elapsed > 0 && snapshot.scores[0] + snapshot.scores[1] > 0} /> : null}
            <GoFlash counting={status === 'countdown'} playing={status === 'playing'} />
            {status === 'roundOver' ? <RoundResultOverlay outcome={outcome} players={players} round={snapshot.round} /> : null}
          </>
        ) : null}
        {!session || status === 'idle' || status === 'loading' ? <GameLoadingOverlay /> : null}
        {status === 'error' ? (
          <View style={styles.error} testID="session-error" accessibilityRole="alert">
            <Text style={styles.errorTitle}>Can’t start this game</Text>
            <Text style={styles.errorMsg}>{session?.error ?? 'Something went wrong.'}</Text>
            <ArcadeButton label="Go back" onPress={onExit} />
          </View>
        ) : null}
      </View>
      <PauseModal
        visible={status === 'paused'}
        gameTitle={title}
        instructions={definition?.instructions ?? []}
        onResume={() => session?.resume()}
        onRestart={() => session?.restart()}
        onExit={() => { session?.exit(); onExit(); }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  body: { flex: 1 },
  error: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12, backgroundColor: colors.background },
  errorTitle: { ...typography.title, color: colors.text },
  errorMsg: { ...typography.body, color: colors.textMuted, textAlign: 'center' },
});
