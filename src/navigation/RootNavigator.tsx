import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DarkTheme, NavigationContainer, Theme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { CustomTabBar } from '../components/common/CustomTabBar';
import { GameCollectionScreen } from '../screens/GameCollectionScreen/GameCollectionScreen';
import { GameDetailsScreen } from '../screens/GameDetailsScreen/GameDetailsScreen';
import { GameplayScreen } from '../screens/GameplayScreen/GameplayScreen';
import { GameResultScreen } from '../screens/GameResultScreen/GameResultScreen';
import { MatchReplayScreen } from '../screens/MatchReplayScreen/MatchReplayScreen';
import { HomeScreen } from '../screens/HomeScreen/HomeScreen';
import { PlayerSetupScreen } from '../screens/PlayerSetupScreen/PlayerSetupScreen';
import { ProfileScreen } from '../screens/ProfileScreen/ProfileScreen';
import { QuickPlayScreen } from '../screens/QuickPlayScreen/QuickPlayScreen';
import { SettingsScreen } from '../screens/SettingsScreen/SettingsScreen';
import { SplashScreen } from '../screens/SplashScreen/SplashScreen';
import { TournamentScreen } from '../screens/TournamentScreen/TournamentScreen';
import { colors } from '../theme';
import type { RootStackParamList, TabParamList } from './types';

// The playground is loaded lazily and only in development builds, so it never ships in production bundles.
const EnginePlaygroundScreen: React.ComponentType<any> | null = __DEV__
  ? require('../games/playground/EnginePlaygroundScreen').EnginePlaygroundScreen
  : null;

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tabs = createBottomTabNavigator<TabParamList>();

export const navTheme: Theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.background, card: colors.background, text: colors.text, primary: colors.accent, border: colors.border },
};

const renderTabBar = (props: React.ComponentProps<typeof CustomTabBar>) => <CustomTabBar {...props} />;

export function MainTabs() {
  return (
    <Tabs.Navigator
      initialRouteName="Home"
      tabBar={renderTabBar}
      backBehavior="firstRoute"
      screenOptions={{ headerShown: false, lazy: true, sceneStyle: { backgroundColor: colors.background } }}>
      <Tabs.Screen name="Home" component={HomeScreen} />
      <Tabs.Screen name="GameCollection" component={GameCollectionScreen} />
      <Tabs.Screen name="Tournament" component={TournamentScreen} />
      <Tabs.Screen name="Profile" component={ProfileScreen} />
    </Tabs.Navigator>
  );
}

export function AppStack() {
  return (
    <Stack.Navigator initialRouteName="Splash" screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="Splash" component={SplashScreen} options={{ animation: 'fade' }} />
      <Stack.Screen name="Main" component={MainTabs} options={{ animation: 'fade', gestureEnabled: false }} />
      <Stack.Screen name="GameDetails" component={GameDetailsScreen} options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="PlayerSetup" component={PlayerSetupScreen} options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="QuickPlay" component={QuickPlayScreen} options={{ animation: 'slide_from_bottom' }} />
      <Stack.Screen name="Gameplay" component={GameplayScreen} options={{ animation: 'fade', gestureEnabled: false }} />
      <Stack.Screen name="GameResult" component={GameResultScreen} options={{ animation: 'fade', gestureEnabled: false }} />
      <Stack.Screen name="MatchReplay" component={MatchReplayScreen} options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="Settings" component={SettingsScreen} options={{ animation: 'slide_from_right' }} />
      {EnginePlaygroundScreen ? <Stack.Screen name="EnginePlayground" component={EnginePlaygroundScreen} options={{ animation: 'slide_from_right', gestureEnabled: false }} /> : null}
    </Stack.Navigator>
  );
}

export function RootNavigator() {
  return (
    <NavigationContainer theme={navTheme}>
      <AppStack />
    </NavigationContainer>
  );
}
