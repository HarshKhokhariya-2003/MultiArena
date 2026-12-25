import React from 'react';
import { StyleSheet, View } from 'react-native';

/** Dotted aim line from a point along `angle` (radians). Pure presentation; ten small views at most. */
export const AimIndicator = React.memo(function AimIndicator({ x, y, angle, length, color = '#FFFFFF', dots = 8, dotSize = 7 }: { x: number; y: number; angle: number; length: number; color?: string; dots?: number; dotSize?: number }) {
  const items = [];
  for (let i = 1; i <= dots; i++) {
    const d = (length * i) / dots;
    items.push(
      <View
        key={i}
        style={[styles.dot, { width: dotSize, height: dotSize, borderRadius: dotSize / 2, backgroundColor: color, opacity: 1 - (i / (dots + 1)) * 0.6, left: x + Math.cos(angle) * d - dotSize / 2, top: y + Math.sin(angle) * d - dotSize / 2 }]}
      />,
    );
  }
  return <View style={StyleSheet.absoluteFill} pointerEvents="none">{items}</View>;
});

const styles = StyleSheet.create({ dot: { position: 'absolute' } });
