import { useCallback, useMemo, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { fitViewport, type Insets, type Size, type Viewport } from '../utils/coordinateUtils';

/** Measures its container and fits the game's logical size into it (letterboxed, aspect preserved). */
export function useGameViewport(logical: Size, insets?: Partial<Insets>): { viewport: Viewport | null; size: Size; onLayout: (e: LayoutChangeEvent) => void } {
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize(prev => (prev.width === width && prev.height === height ? prev : { width, height }));
  }, []);
  const lw = logical.width;
  const lh = logical.height;
  const top = insets?.top;
  const right = insets?.right;
  const bottom = insets?.bottom;
  const left = insets?.left;
  const viewport = useMemo(
    () => (size.width > 0 && size.height > 0 ? fitViewport(size, { width: lw, height: lh }, { top, right, bottom, left }) : null),
    [size, lw, lh, top, right, bottom, left],
  );
  return { viewport, size, onLayout };
}
