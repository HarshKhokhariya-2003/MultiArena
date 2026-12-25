import React from 'react';
import { StyleSheet, View } from 'react-native';
import { C4_THEMES } from '../../games/connectFour/ConnectFourConfig';
import { GOMOKU_THEMES } from '../../games/fiveInARow/GomokuConfig';
import type { BoardTheme } from '../../games/shared/board/BoardTheme';
import { TTT_THEMES } from '../../games/ticTacToe/TicTacToeConfig';

type Kind = 'tictactoe' | 'connect4' | 'gomoku';
const LISTS: Record<Kind, readonly BoardTheme[]> = { tictactoe: TTT_THEMES, connect4: C4_THEMES, gomoku: GOMOKU_THEMES };

/** A small picture of the chosen theme: its backdrop, the board and one piece for each player. */
export const BoardThemePreview = React.memo(function BoardThemePreview({ kind, id }: { kind: Kind; id: string }) {
  const th = LISTS[kind].find(t => t.id === id) ?? LISTS[kind][0];
  const n = kind === 'tictactoe' ? 3 : kind === 'connect4' ? 5 : 6;
  const pieces: Array<[number, number, 1 | 2]> = kind === 'connect4' ? [[4, 0, 1], [4, 1, 2], [3, 0, 2], [3, 1, 1], [4, 2, 1]] : [[1, 1, 1], [0, 0, 2], [2, 2, 1], [0, 2, 2]];
  return (
    <View style={[styles.wrap, { backgroundColor: th.bgBottom }]} testID={`theme-preview-${th.id}`} accessibilityLabel={`${th.name} preview`}>
      <View style={[styles.board, { backgroundColor: th.surface, borderColor: th.edge }]}>
        {Array.from({ length: n * n }, (_, i) => {
          const r = Math.floor(i / n); const c = i % n;
          const piece = pieces.find(([pr, pc]) => pr === r && pc === c);
          return (
            <View key={i} style={[styles.cell, { width: `${100 / n}%`, borderColor: kind === 'connect4' ? 'transparent' : th.grid, borderWidth: kind === 'connect4' ? 0 : StyleSheet.hairlineWidth * 2 }]}>
              {kind === 'connect4' ? <View style={[styles.hole, { backgroundColor: piece ? (piece[2] === 1 ? th.p1 : th.p2) : th.grid }]} />
                : piece ? <View style={[styles.stone, { backgroundColor: piece[2] === 1 ? th.p1 : th.p2, borderRadius: kind === 'gomoku' ? 99 : 3 }]} /> : null}
            </View>
          );
        })}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { height: 120, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  board: { width: 104, height: 104, borderRadius: 10, borderWidth: 3, flexDirection: 'row', flexWrap: 'wrap', overflow: 'hidden' },
  cell: { aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  hole: { width: '74%', height: '74%', borderRadius: 99 },
  stone: { width: '62%', height: '62%' },
});
