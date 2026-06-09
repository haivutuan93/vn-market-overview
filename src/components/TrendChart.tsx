// Biểu đồ xu hướng (đường + vùng tô) có MỐC SO SÁNH: đường mờ min/max + nhãn giá trị + nhãn ngày
// đầu/cuối + chấm điểm cuối. Trục X theo NGÀY thật (điểm thưa/đều đều đúng vị trí thời gian).
// Hỗ trợ 1 chuỗi (`points`) hoặc NHIỀU chuỗi (`series`, vd LS điều hành + huy động chung 1 chart).
import React from 'react';
import { View } from 'react-native';
import Svg, { Polyline, Path, Circle, Line, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../theme';
import { formatNum } from '../utils/format';

type Pt = { date: string; value: number };
interface Props {
  points?: Pt[]; // 1 chuỗi
  series?: { points: Pt[]; color: string }[]; // nhiều chuỗi
  width: number;
  height?: number;
  color?: string; // màu khi dùng `points`
  decimals?: number; // số chữ số thập phân cho nhãn min/max
}

const parseYmd = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};
const monLabelMs = (ms: number) => {
  const d = new Date(ms);
  return `${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
};
// Nhãn NGÀY (DD/MM) cho dải ngắn — dải dài vẫn dùng MM/YYYY.
const dayLabelMs = (ms: number) => {
  const d = new Date(ms);
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};
const DAY_MS = 86400000;

export default function TrendChart({ points, series, width, height = 120, color, decimals = 2 }: Props) {
  const { colors } = useTheme();
  const lineColor = color ?? colors.accent;
  const lines = (series && series.length ? series : points ? [{ points, color: lineColor }] : []).filter(
    (l) => l.points && l.points.length >= 2,
  ) as { points: Pt[]; color: string }[];
  if (!lines.length) return <View style={{ width, height }} />;
  const single = lines.length === 1;

  const RP = 44; // lề phải cho nhãn min/max (đủ cho số lớn)
  const BP = 16; // lề đáy cho nhãn ngày
  const TP = 8; // lề trên
  const plotW = width - RP;
  const plotH = height - BP - TP;

  const all = lines.flatMap((l) => l.points);
  const vals = all.map((p) => p.value);
  const minV = Math.min(...vals);
  const maxV = Math.max(...vals);
  const rangeV = maxV - minV || 1;
  const ds = all.map((p) => parseYmd(p.date));
  const minD = Math.min(...ds);
  const maxD = Math.max(...ds);
  const rangeD = maxD - minD || 1;
  // Dải ≤ ~4 tháng -> nhãn trục theo NGÀY (DD/MM); dài hơn -> theo THÁNG (MM/YYYY).
  const axisLabel = rangeD <= 120 * DAY_MS ? dayLabelMs : monLabelMs;
  const x = (d: string) => ((parseYmd(d) - minD) / rangeD) * plotW;
  const y = (v: number) => TP + (1 - (v - minV) / rangeV) * plotH;
  const baseY = TP + plotH;

  return (
    <Svg width={width} height={height}>
      {/* đường mờ min/max — biết hiện tại ở đâu trong dải */}
      <Line x1={0} y1={y(maxV)} x2={plotW} y2={y(maxV)} stroke={colors.cardBorder} strokeWidth={1} strokeDasharray="3 3" />
      <Line x1={0} y1={y(minV)} x2={plotW} y2={y(minV)} stroke={colors.cardBorder} strokeWidth={1} strokeDasharray="3 3" />
      {lines.map((l, idx) => {
        const pts = l.points.map((p) => [x(p.date), y(p.value)] as const);
        const lineStr = pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
        const last = pts[pts.length - 1];
        return (
          <React.Fragment key={idx}>
            {single && (
              <Path
                d={
                  `M ${pts[0][0].toFixed(1)},${baseY} ` +
                  `L ${pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' L ')} ` +
                  `L ${last[0].toFixed(1)},${baseY} Z`
                }
                fill={l.color}
                opacity={0.14}
              />
            )}
            <Polyline points={lineStr} fill="none" stroke={l.color} strokeWidth={2} />
            <Circle cx={last[0]} cy={last[1]} r={3.2} fill={l.color} />
          </React.Fragment>
        );
      })}
      {/* nhãn giá trị đỉnh/đáy */}
      <SvgText x={plotW + 4} y={y(maxV) + 3} fill={colors.textFaint} fontSize={9}>
        {formatNum(maxV, decimals)}
      </SvgText>
      <SvgText x={plotW + 4} y={y(minV) + 3} fill={colors.textFaint} fontSize={9}>
        {formatNum(minV, decimals)}
      </SvgText>
      {/* nhãn mốc thời gian đầu/cuối */}
      <SvgText x={0} y={height - 3} fill={colors.textFaint} fontSize={9}>
        {axisLabel(minD)}
      </SvgText>
      <SvgText x={plotW} y={height - 3} fill={colors.textFaint} fontSize={9} textAnchor="end">
        {axisLabel(maxD)}
      </SvgText>
    </Svg>
  );
}
