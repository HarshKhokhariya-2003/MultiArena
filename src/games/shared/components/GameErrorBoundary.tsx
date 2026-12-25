import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ArcadeButton } from '../../../components/common/ArcadeButton';
import { gameColors as colors, typography } from '../../../theme';

type Props = { children: React.ReactNode; onExit: () => void; onError?: (error: Error) => void };
type State = { error: Error | null };

/** Keeps a crashing game from taking the whole app down: shows a recovery screen instead. */
export class GameErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };
  static getDerivedStateFromError(error: Error): State { return { error }; }
  componentDidCatch(error: Error): void { this.props.onError?.(error); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <View style={styles.wrap} testID="game-error" accessibilityRole="alert">
        <Text style={styles.title}>This game hit a problem</Text>
        <Text style={styles.msg}>{this.state.error.message}</Text>
        <View style={styles.actions}>
          <ArcadeButton label="Try again" variant="secondary" onPress={() => this.setState({ error: null })} />
          <ArcadeButton label="Leave game" onPress={this.props.onExit} />
        </View>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  title: { ...typography.title, color: colors.text, textAlign: 'center' },
  msg: { ...typography.body, color: colors.textMuted, textAlign: 'center' },
  actions: { gap: 12, alignSelf: 'stretch', marginTop: 12 },
});
