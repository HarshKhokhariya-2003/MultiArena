import { useWindowDimensions } from 'react-native';

export const TABLET_BREAKPOINT = 600;
export const MAX_CONTENT_WIDTH = 1100;

export type LayoutInfo = {
  width: number;
  isTablet: boolean;
  /** Width of the centered content column. */
  contentWidth: number;
  /** Number of columns for game grids. */
  columns: number;
  gutter: number;
  cardWidth: number;
};

/** Pure so it can be unit tested. */
export function computeLayout(width: number): LayoutInfo {
  const isTablet = width >= TABLET_BREAKPOINT;
  const contentWidth = Math.min(width, MAX_CONTENT_WIDTH);
  const gutter = isTablet ? 16 : 12;
  const columns = width >= 1000 ? 5 : width >= 800 ? 4 : width >= TABLET_BREAKPOINT ? 3 : 2;
  const pad = isTablet ? 24 : 16;
  const cardWidth = Math.floor((contentWidth - pad * 2 - gutter * (columns - 1)) / columns);
  return { width, isTablet, contentWidth, columns, gutter, cardWidth };
}

export function useLayout(): LayoutInfo {
  const { width } = useWindowDimensions();
  return computeLayout(width);
}
