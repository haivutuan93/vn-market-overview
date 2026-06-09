// Thẻ chỉ số (VN-Index...) cho dải cuộn ngang ở màn Tổng quan.
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Quote } from '../types';
import { radius, spacing, changeColor, Palette, useThemedStyles } from '../theme';
import { formatPrice, formatPct, formatChange } from '../utils/format';
import Sparkline from './Sparkline';

export default function IndexCard({ quote }: { quote: Quote }) {
  const styles = useThemedStyles(makeStyles);
  const c = changeColor(quote.change);
  return (
    <View style={styles.card}>
      <Text style={styles.name}>{quote.name || quote.symbol}</Text>
      {quote.error ? (
        <Text style={styles.err}>Không có dữ liệu</Text>
      ) : (
        <>
          <Text style={[styles.value, { color: c }]}>{formatPrice(quote.price)}</Text>
          <View style={styles.spark}>
            <Sparkline data={quote.history} color={c} width={120} height={32} />
          </View>
          <Text style={[styles.change, { color: c }]}>
            {formatChange(quote.change)} ({formatPct(quote.changePct)})
          </Text>
        </>
      )}
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    card: {
      width: 150,
      backgroundColor: colors.card,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      padding: spacing.md,
    },
    name: { color: colors.textDim, fontSize: 13, fontWeight: '600' },
    value: { fontSize: 22, fontWeight: '800', marginTop: 2 },
    spark: { marginVertical: spacing.xs },
    change: { fontSize: 12, fontWeight: '600' },
    err: { color: colors.textFaint, fontSize: 13, marginTop: spacing.md },
  });
