import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconName =
  | 'home' | 'grid' | 'trophy' | 'user' | 'settings' | 'heart' | 'heartFilled' | 'coin' | 'search'
  | 'close' | 'back' | 'play' | 'bolt' | 'users' | 'robot' | 'check' | 'lock' | 'clock' | 'chevron' | 'pause' | 'refresh' | 'help' | 'exit';

type Props = { name: IconName; size?: number; color: string };

/** Small original icon set. All icons are drawn on a 24px grid. */
export const Icon = React.memo(function Icon({ name, size = 24, color }: Props) {
  const stroke = { stroke: color, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'home' && <Path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" {...stroke} />}
      {name === 'grid' && (
        <>
          <Rect x="4" y="4" width="6.5" height="6.5" rx="1.6" {...stroke} />
          <Rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" {...stroke} />
          <Rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" {...stroke} />
          <Rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6" {...stroke} />
        </>
      )}
      {name === 'trophy' && <Path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8M10 17h4" {...stroke} />}
      {name === 'user' && (
        <>
          <Circle cx="12" cy="8" r="4" {...stroke} />
          <Path d="M4.5 20a7.5 7.5 0 0 1 15 0" {...stroke} />
        </>
      )}
      {name === 'settings' && (
        <>
          <Circle cx="12" cy="12" r="3" {...stroke} />
          <Path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" {...stroke} />
        </>
      )}
      {(name === 'heart' || name === 'heartFilled') && (
        <Path
          d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"
          {...stroke}
          fill={name === 'heartFilled' ? color : 'none'}
        />
      )}
      {name === 'coin' && (
        <>
          <Circle cx="12" cy="12" r="8.5" {...stroke} />
          <Path d="M12 7.5v9M9.5 10a2.5 1.8 0 0 1 5 0c0 2-5 1.4-5 4a2.5 1.8 0 0 0 5 0" {...stroke} strokeWidth={1.6} />
        </>
      )}
      {name === 'search' && (
        <>
          <Circle cx="11" cy="11" r="6.5" {...stroke} />
          <Path d="M16 16l4 4" {...stroke} />
        </>
      )}
      {name === 'close' && <Path d="M6 6l12 12M18 6L6 18" {...stroke} />}
      {name === 'back' && <Path d="M15 5l-7 7 7 7" {...stroke} />}
      {name === 'chevron' && <Path d="M9 5l7 7-7 7" {...stroke} />}
      {name === 'pause' && <Path d="M8 5v14M16 5v14" {...stroke} strokeWidth={3} />}
      {name === 'refresh' && <Path d="M19 12a7 7 0 1 1-2.1-5M19 4v4h-4" {...stroke} />}
      {name === 'help' && (
        <>
          <Circle cx="12" cy="12" r="8.5" {...stroke} />
          <Path d="M9.8 9.5a2.3 2.3 0 0 1 4.4 1c0 1.6-2.2 1.8-2.2 3.2M12 16.8v.2" {...stroke} />
        </>
      )}
      {name === 'exit' && <Path d="M10 5H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h4M14 8l4 4-4 4M18 12H9" {...stroke} />}
      {name === 'play' && <Path d="M8 5l11 7-11 7z" {...stroke} fill={color} />}
      {name === 'bolt' && <Path d="M13 3L5 13.5h6L10 21l8-10.5h-6z" {...stroke} fill={color} />}
      {name === 'users' && (
        <>
          <Circle cx="9" cy="9" r="3.2" {...stroke} />
          <Circle cx="17" cy="10" r="2.6" {...stroke} />
          <Path d="M3 19a6 6 0 0 1 12 0M15.5 15.2A5 5 0 0 1 21 19" {...stroke} />
        </>
      )}
      {name === 'robot' && (
        <>
          <Rect x="5" y="8" width="14" height="11" rx="3" {...stroke} />
          <Path d="M12 8V4.5M9.5 13h.01M14.5 13h.01M9.5 16.5h5" {...stroke} />
        </>
      )}
      {name === 'check' && <Path d="M5 12.5l4.5 4.5L19 7.5" {...stroke} />}
      {name === 'lock' && (
        <>
          <Rect x="5" y="11" width="14" height="9" rx="2.5" {...stroke} />
          <Path d="M8 11V8a4 4 0 0 1 8 0v3" {...stroke} />
        </>
      )}
      {name === 'clock' && (
        <>
          <Circle cx="12" cy="12" r="8.5" {...stroke} />
          <Path d="M12 7.5V12l3 2" {...stroke} />
        </>
      )}
    </Svg>
  );
});
