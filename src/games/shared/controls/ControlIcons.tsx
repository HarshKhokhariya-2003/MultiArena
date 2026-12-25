import React from 'react';
import { Circle, G, Path, Rect } from 'react-native-svg';

export type ControlIconName = 'bolt' | 'sword' | 'shield' | 'dodge' | 'flame' | 'brake' | 'gas' | 'charge' | 'left' | 'right' | 'swirl' | 'dot';

/** Icon art in a 24×24 box, drawn in one colour. Chosen from a button's label when no icon is given. */
export function iconFor(label: string): ControlIconName {
  const l = label.trim().toLowerCase();
  if (l.includes('boost')) return 'bolt';
  if (l.includes('attack') || l.includes('light') || l.includes('heavy') || l.includes('strike')) return 'sword';
  if (l.includes('block') || l.includes('guard') || l.includes('shield') || l.includes('defen')) return 'shield';
  if (l.includes('dodge') || l.includes('dash') || l.includes('roll')) return 'dodge';
  if (l.includes('nitro')) return 'flame';
  if (l.includes('brake')) return 'brake';
  if (l.includes('gas') || l.includes('accel')) return 'gas';
  if (l.includes('charge') || l.includes('slam') || l.includes('push')) return 'charge';
  if (l === '◀' || l.includes('left')) return 'left';
  if (l === '▶' || l.includes('right')) return 'right';
  return 'dot';
}

export function ControlGlyph({ name, color }: { name: ControlIconName; color: string }): React.ReactElement {
  switch (name) {
    case 'bolt': return <Path d="M13.5 2 5 13.5h5.6L9.5 22 19 9.8h-5.7z" fill={color} />;
    case 'sword': return (<G><Path d="M19 3h2v2L10.5 15.5l-2-2z" fill={color} /><Path d="M6.2 12.6l5.2 5.2-1.6 1.6-5.2-5.2z" fill={color} /><Path d="M4.4 16.4l3.2 3.2-2.2 2.2-1.6-.4-.4-1.6z" fill={color} /></G>);
    case 'shield': return <Path d="M12 2.5 19.5 5v6.2c0 5-3.2 8.3-7.5 10.3C7.7 19.5 4.5 16.2 4.5 11.2V5z" fill={color} />;
    case 'dodge': return (<G><Path d="M4 12h9" stroke={color} strokeWidth={2.6} strokeLinecap="round" /><Path d="M4 7.5h6M4 16.5h6" stroke={color} strokeWidth={2} strokeLinecap="round" opacity={0.65} /><Path d="M12.5 5.5 20 12l-7.5 6.5v-4.3L16 12l-3.5-2.2z" fill={color} /></G>);
    case 'flame': return <Path d="M12.5 2c.6 3.2-1.2 4.7-2.8 6.6C8.2 10.4 7 12 7 14.5A5 5 0 0 0 17 15c0-2-.9-3.3-1.8-4.4-.3 1.2-.9 2-1.7 2.4.9-3.7-.2-7.7-1-11z" fill={color} />;
    case 'brake': return (<G><Rect x={4.5} y={6} width={15} height={12} rx={3} fill="none" stroke={color} strokeWidth={2.4} /><Path d="M8.5 10v4M12 10v4M15.5 10v4" stroke={color} strokeWidth={2} strokeLinecap="round" /></G>);
    case 'gas': return (<G><Path d="M12 4 19 11.5h-4.3V20H9.3v-8.5H5z" fill={color} /></G>);
    case 'charge': return (<G><Path d="M3.5 6.5 12 12l-8.5 5.5z" fill={color} /><Path d="M12 6.5 20.5 12 12 17.5z" fill={color} /></G>);
    case 'left': return <Path d="M15.5 4.5 7 12l8.5 7.5v-4L11.5 12l4-3.5z" fill={color} />;
    case 'right': return <Path d="M8.5 4.5 17 12l-8.5 7.5v-4L12.5 12l-4-3.5z" fill={color} />;
    case 'swirl': return (<G><Circle cx={12} cy={12} r={7} fill="none" stroke={color} strokeWidth={2.4} /><Path d="M12 5v7l4 2.5" fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" /></G>);
    default: return <Circle cx={12} cy={12} r={5} fill={color} />;
  }
}
