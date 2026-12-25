import { createContext } from 'react';
import type { SharedValue } from 'react-native-reanimated';

/** 0 = resting, 1 = fully pressed. AnimatedPressable provides it; StickerSurface sinks its face into the plate. */
export const PressContext = createContext<SharedValue<number> | null>(null);
