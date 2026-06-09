// Thẻ "chuỗi live" dùng chung cho tab Lãi suất: giá trị hiện tại + delta + dải thời gian + biểu đồ.
// Render thuần (không tự fetch) — dùng cho VN 10Y, US 10Y và tỷ giá USD/VND để giao diện nhất quán.
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { spacing, radius, Palette, useThemedStyles } from '../theme';
import { formatPct } from '../utils/format';
import { Card, SegmentedTabs } from './common';
import TrendChart from './TrendChart';

export interface SeriesDelta {
  label: string; // 'Tuần' | '1 tháng' | '1 năm' ...
  text: string; // đã định dạng sẵn (vd '+0,15đ' / '+1,2%')
  color: string;
  icon: 'caret-up' | 'caret-down' | 'remove';
}

// Mũi tên theo DẤU của giá trị (màu do nơi gọi quyết định theo ngữ nghĩa từng chuỗi).
export const caretOf = (v: number | null): SeriesDelta['icon'] =>
  v == null ? 'remove' : v > 0 ? 'caret-up' : v < 0 ? 'caret-down' : 'remove';

// Tạo delta "%đổi theo DẢI đang chọn" (từ rangeChangePct). `color` = hàm màu theo ngữ nghĩa chuỗi
// (lợi suất: tăng→đỏ; vàng: tăng→xanh; tỷ giá: USD tăng→đỏ). Dùng cho prop `rangeDelta` của SeriesCard.
export function rangeDeltaOf(
  pct: number | null,
  rangeLabel: string,
  color: (v: number | null) => string,
): SeriesDelta {
  return {
    label: `Thay đổi · ${rangeLabel}`,
    text: pct == null ? '—' : formatPct(pct),
    color: color(pct),
    icon: caretOf(pct),
  };
}

interface Props {
  bigValue: string; // giá trị hiện tại đã định dạng (vd '2,95')
  bigUnit: string; // '%' | 'đ / USD'
  asOf?: number; // ms -> "Cập nhật hh:mm"
  deltas?: SeriesDelta[];
  rangeDelta?: SeriesDelta | null; // %đổi KHỚP dải đang chọn — hiện ngay trên biểu đồ (null = ẩn)
  extra?: { label: string; value: string } | null; // số phụ (vd lãi suất Fed)
  ranges: { key: string; label: string }[];
  activeRange: string;
  onRange: (key: string) => void;
  chartPoints: { date: string; value: number }[]; // đã cắt theo dải đang chọn
  chartWidth: number;
  chartColor: string;
  chartDecimals?: number;
  status: 'loading' | 'ok' | 'error';
  loadingText?: string;
  emptyText?: string;
  footnote?: string;
}

const hhmm = (ts?: number) => {
  if (!ts) return '';
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export default function SeriesCard({
  bigValue,
  bigUnit,
  asOf,
  deltas = [],
  rangeDelta,
  extra,
  ranges,
  activeRange,
  onRange,
  chartPoints,
  chartWidth,
  chartColor,
  chartDecimals = 2,
  status,
  loadingText = 'Đang tải biểu đồ lịch sử…',
  emptyText = 'Chưa tải được biểu đồ (mạng có thể chặn nguồn).',
  footnote,
}: Props) {
  const styles = useThemedStyles(makeStyles);
  return (
    <Card>
      <Text style={styles.big}>
        {bigValue} <Text style={styles.unit}>{bigUnit}</Text>
      </Text>
      {asOf ? <Text style={styles.sub}>Cập nhật {hhmm(asOf)}</Text> : null}

      {deltas.length > 0 && (
        <View style={styles.deltaRow}>
          {deltas.map((d) => (
            <View key={d.label} style={styles.delta}>
              <Text style={styles.deltaLab}>{d.label}</Text>
              <View style={styles.deltaValRow}>
                <Ionicons name={d.icon as any} size={12} color={d.color} />
                <Text style={[styles.deltaVal, { color: d.color }]}>{d.text}</Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {extra ? (
        <View style={styles.extraRow}>
          <Text style={styles.extraLab}>{extra.label}</Text>
          <Text style={styles.extraVal}>{extra.value}</Text>
        </View>
      ) : null}

      <SegmentedTabs tabs={ranges} active={activeRange} onChange={onRange} />

      {rangeDelta ? (
        <View style={styles.rangeDeltaRow}>
          <Text style={styles.rangeDeltaLab}>{rangeDelta.label}</Text>
          <View style={styles.rangeDeltaValRow}>
            <Ionicons name={rangeDelta.icon as any} size={14} color={rangeDelta.color} />
            <Text style={[styles.rangeDeltaVal, { color: rangeDelta.color }]}>{rangeDelta.text}</Text>
          </View>
        </View>
      ) : null}

      {chartPoints.length >= 2 ? (
        <View style={{ marginTop: spacing.sm }}>
          <TrendChart points={chartPoints} width={chartWidth} color={chartColor} decimals={chartDecimals} />
        </View>
      ) : status === 'loading' ? (
        <Text style={styles.note}>{loadingText}</Text>
      ) : (
        <Text style={styles.note}>{emptyText}</Text>
      )}

      {footnote ? <Text style={styles.note}>{footnote}</Text> : null}
    </Card>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    big: { color: colors.text, fontSize: 30, fontWeight: '800' },
    unit: { color: colors.textDim, fontSize: 14, fontWeight: '600' },
    sub: { color: colors.textFaint, fontSize: 11, marginTop: 1 },
    deltaRow: { flexDirection: 'row', marginTop: spacing.md, marginBottom: spacing.sm },
    delta: { flex: 1 },
    deltaLab: { color: colors.textFaint, fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
    deltaValRow: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 2 },
    deltaVal: { fontSize: 15, fontWeight: '800' },
    // Hàng "%đổi theo dải đang chọn" — nổi bật ngay trên biểu đồ, khớp tab thời gian.
    rangeDeltaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: spacing.sm,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      backgroundColor: colors.bgElevated,
      borderRadius: radius.sm,
    },
    rangeDeltaLab: { color: colors.textDim, fontSize: 12, fontWeight: '700' },
    rangeDeltaValRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
    rangeDeltaVal: { fontSize: 16, fontWeight: '800' },
    extraRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: spacing.sm,
      paddingTop: spacing.sm,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.cardBorder,
    },
    extraLab: { color: colors.textDim, fontSize: 13 },
    extraVal: { color: colors.text, fontSize: 14, fontWeight: '700' },
    note: { color: colors.textFaint, fontSize: 11, marginTop: spacing.xs, lineHeight: 16 },
  });
