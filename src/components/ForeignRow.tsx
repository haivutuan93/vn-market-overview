// Một dòng "dòng tiền khối ngoại" (tab Thị trường): mã + mua ròng (tỷ, tô màu) + tổng mua/bán.
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { ForeignTick } from '../types';
import { spacing, changeColor, Palette, useThemedStyles } from '../theme';
import { formatNum, formatTy } from '../utils/format';

// Mua ròng kèm dấu, theo tỷ đồng (vd "+272,3 tỷ" / "−55,9 tỷ"). Export để dùng chung (vd dòng ngành).
export function netTy(v: number): string {
  const ty = v / 1e9;
  const sign = v > 0 ? '+' : v < 0 ? '−' : '';
  return `${sign}${formatNum(Math.abs(ty), Math.abs(ty) >= 100 ? 0 : 1)} tỷ`;
}

export default function ForeignRow({ tick, rank }: { tick: ForeignTick; rank?: number }) {
  const styles = useThemedStyles(makeStyles);
  const c = changeColor(tick.netVal); // mua ròng (>0) xanh · bán ròng (<0) đỏ
  return (
    <View style={styles.row}>
      {rank != null && <Text style={styles.rank}>{rank}</Text>}
      <Text style={styles.sym}>{tick.symbol}</Text>
      <View style={styles.right}>
        <Text style={[styles.net, { color: c }]}>{netTy(tick.netVal)}</Text>
        <Text style={styles.bs}>
          Mua {formatTy(tick.buyVal)} · Bán {formatTy(tick.sellVal)}
        </Text>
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
    sym: { color: colors.text, fontSize: 16, fontWeight: '800', flex: 1 },
    right: { alignItems: 'flex-end' },
    net: { fontSize: 15, fontWeight: '800' },
    bs: { color: colors.textFaint, fontSize: 11, marginTop: 1 },
  });
