// Một dòng cổ phiếu trong các bảng xếp hạng thị trường (hút tiền / top tăng / giảm / ngành).
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MarketTick } from '../types';
import { spacing, changeColor, Palette, useThemedStyles } from '../theme';
import { formatPrice, formatTy } from '../utils/format';
import { ChangeBadge } from './common';

export default function MarketRow({ tick, rank }: { tick: MarketTick; rank?: number }) {
  const styles = useThemedStyles(makeStyles);
  const c = changeColor(tick.change);
  return (
    <View style={styles.row}>
      {rank != null && <Text style={styles.rank}>{rank}</Text>}
      <View style={styles.left}>
        <Text style={styles.symbol}>{tick.symbol}</Text>
        <Text style={styles.floor}>{tick.floor}</Text>
      </View>
      <Text style={styles.value}>{formatTy(tick.value)}</Text>
      <View style={styles.right}>
        <Text style={[styles.price, { color: c }]}>{formatPrice(tick.price)}</Text>
        <ChangeBadge change={tick.change} changePct={tick.changePct} />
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
    left: { flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs },
    symbol: { color: colors.text, fontSize: 16, fontWeight: '800' },
    floor: { color: colors.textFaint, fontSize: 10, fontWeight: '600' },
    value: { color: colors.textDim, fontSize: 12, width: 70, textAlign: 'right' },
    right: { width: 92, alignItems: 'flex-end' },
    price: { fontSize: 15, fontWeight: '700' },
  });
