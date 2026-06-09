// Biểu đồ mini (đường + vùng tô) vẽ bằng SVG.
import React from 'react';
import { View } from 'react-native';
import Svg, { Polyline, Path } from 'react-native-svg';

interface Props {
  data: number[];
  width?: number;
  height?: number;
  color: string;
}

export default function Sparkline({ data, width = 84, height = 34, color }: Props) {
  if (!data || data.length < 2) return <View style={{ width, height }} />;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const stepX = width / (data.length - 1);
  const pts = data.map((v, i) => {
    const x = i * stepX;
    const y = height - ((v - min) / range) * (height - 6) - 3;
    return [x, y] as const;
  });
  const line = pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const area =
    `M ${pts[0][0].toFixed(1)},${height} ` +
    `L ${pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' L ')} ` +
    `L ${pts[pts.length - 1][0].toFixed(1)},${height} Z`;
  return (
    <Svg width={width} height={height}>
      <Path d={area} fill={color} opacity={0.13} />
      <Polyline points={line} fill="none" stroke={color} strokeWidth={1.7} />
    </Svg>
  );
}
