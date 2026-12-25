import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps, NavigatorScreenParams } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { CategoryFilter, Difficulty, GameId, GameMode, MatchOptions } from '../games/registry/gameTypes';

export type LibraryFilter = 'favorites' | 'recent';

export type TabParamList = {
  Home: undefined;
  GameCollection: { category?: CategoryFilter; filter?: LibraryFilter; mode?: GameMode } | undefined;
  Tournament: undefined;
  Profile: undefined;
};

/** Only ids and primitives travel through navigation; screens look data up from the registry/stores. */
export type RootStackParamList = {
  Splash: undefined;
  Main: NavigatorScreenParams<TabParamList> | undefined;
  GameDetails: { gameId: GameId; mode?: GameMode };
  /** `options`/`difficulty` carry the last match's settings back in; `section` shows only that part (result-screen shortcuts). */
  PlayerSetup: { gameId: GameId; mode: GameMode; options?: MatchOptions; difficulty?: Difficulty; section?: 'character' | 'arena' };
  QuickPlay: undefined;
  Gameplay: { gameId: GameId; mode: GameMode; difficulty: Difficulty; options: MatchOptions };
  GameResult: { gameId: GameId; outcome: 'p1' | 'p2' | 'draw' };
  MatchReplay: { gameId: GameId };
  Settings: undefined;
  /** Developer-only. Registered only when __DEV__ is true. */
  EnginePlayground: undefined;
};

export type RootScreenProps<T extends keyof RootStackParamList> = NativeStackScreenProps<RootStackParamList, T>;
export type TabScreenProps<T extends keyof TabParamList> = CompositeScreenProps<
  BottomTabScreenProps<TabParamList, T>,
  NativeStackScreenProps<RootStackParamList>
>;
