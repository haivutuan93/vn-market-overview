// Một dòng cổ phiếu trong danh mục theo dõi.
import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Quote } from '../types';
import { spacing, changeColor, Palette, useTheme, useThemedStyles } from '../theme';
import { formatPrice, formatVolume } from '../utils/format';
import Sparkline from './Sparkline';
import { ChangeBadge } from './common';

export default function StockRow({
  quote,
  editing,
  onRemove,
}: {
  quote: Quote;
  editing?: boolean;
  onRemove?: (symbol: string) => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const c = changeColor(quote.change);
  return (
    <View style={styles.row}>
      {editing && (
        <Pressable onPress={() => onRemove?.(quote.symbol)} hitSlop={8} style={styles.del}>
          <Ionicons name="remove-circle" size={22} color={colors.down} />
        </Pressable>
      )}
      <View style={styles.left}>
        <Text style={styles.symbol}>{quote.symbol}</Text>
        <Text style={styles.vol}>KL {formatVolume(quote.volume)}</Text>
      </View>

      {quote.error ? (
        <Text style={styles.err}>—</Text>
      ) : (
        <>
          <Sparkline data={quote.history} color={c} width={70} height={28} />
          <View style={styles.right}>
            <Text style={[styles.price, { color: c }]}>{formatPrice(quote.price)}</Text>
            <ChangeBadge change={quote.change} changePct={quote.changePct} />
          </View>
        </>
      )}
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
      gap: spacing.md,
    },
    del: { marginRight: 2 },
    left: { flex: 1 },
    symbol: { color: colors.text, fontSize: 16, fontWeight: '800' },
    vol: { color: colors.textFaint, fontSize: 11, marginTop: 2 },
    right: { width: 92, alignItems: 'flex-end' },
    price: { fontSize: 15, fontWeight: '700' },
    err: { color: colors.textFaint, width: 120, textAlign: 'right' },
  });
