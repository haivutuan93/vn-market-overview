// Một dòng quỹ mở trong bảng xếp hạng (tab Quỹ): mã + công ty QL + lợi nhuận kỳ đang chọn + NAV.
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FundRow as Fund } from '../types';
import { spacing, changeColor, Palette, useTheme, useThemedStyles } from '../theme';
import { formatNum, formatPct } from '../utils/format';

export default function FundRow({
  fund,
  periodKey,
  rank,
}: {
  fund: Fund;
  periodKey: string;
  rank?: number;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const ret = fund.returns[periodKey];
  const c = ret == null ? colors.textFaint : changeColor(ret);
  const icon = ret == null ? 'remove' : ret > 0 ? 'caret-up' : ret < 0 ? 'caret-down' : 'remove';
  return (
    <View style={styles.row}>
      {rank != null && <Text style={styles.rank}>{rank}</Text>}
      <View style={styles.left}>
        <Text style={styles.sym}>{fund.shortName}</Text>
        <Text style={styles.owner} numberOfLines={1}>
          {fund.owner}
        </Text>
      </View>
      <View style={styles.right}>
        <View style={styles.retRow}>
          <Ionicons name={icon as any} size={12} color={c} />
          <Text style={[styles.ret, { color: c }]}>{ret == null ? '—' : formatPct(ret)}</Text>
        </View>
        <Text style={styles.nav}>NAV {formatNum(fund.nav, 0)}</Text>
      </View>
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.cardBorder,
      gap: spacing.sm,
    },
    rank: { color: colors.textFaint, fontSize: 12, fontWeight: '700', width: 18, textAlign: 'center' },
    left: { flex: 1 },
    sym: { color: colors.text, fontSize: 15, fontWeight: '800' },
    owner: { color: colors.textFaint, fontSize: 11, marginTop: 1 },
    right: { alignItems: 'flex-end' },
    retRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
    ret: { fontSize: 16, fontWeight: '800' },
    nav: { color: colors.textDim, fontSize: 11, marginTop: 1 },
  });
