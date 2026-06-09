// Thước đo "Giữ tiền mặt ↔ Đầu tư": thanh ngang 3 vùng (đỏ/vàng/xanh) + chấm vị trí theo score (0..100).
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { spacing, Palette, useTheme, useThemedStyles } from '../theme';

export default function SignalMeter({ score, verdict }: { score: number; verdict: string }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const pos = Math.max(0, Math.min(100, score));
  const c = score < 40 ? colors.down : score > 60 ? colors.up : colors.flat;
  return (
    <View>
      <View style={styles.head}>
        <Text style={[styles.score, { color: c }]}>
          {score}
          <Text style={styles.scoreMax}>/100</Text>
        </Text>
        <Text style={[styles.verdict, { color: c }]}>{verdict}</Text>
      </View>

      <View style={styles.wrap}>
        <View style={styles.track}>
          {/* Vùng theo ngưỡng kết luận: <40 / 40–60 / >60 */}
          <View style={[styles.zone, { flex: 40, backgroundColor: colors.down }]} />
          <View style={[styles.zone, { flex: 20, backgroundColor: colors.flat }]} />
          <View style={[styles.zone, { flex: 40, backgroundColor: colors.up }]} />
        </View>
        <View style={[styles.marker, { left: `${pos}%` }]} />
      </View>

      <View style={styles.labels}>
        <Text style={styles.lab}>Giữ / rút tiền</Text>
        <Text style={[styles.lab, styles.labMid]}>Trung lập</Text>
        <Text style={[styles.lab, styles.labRight]}>Nên đầu tư</Text>
      </View>
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
    score: { fontSize: 26, fontWeight: '800' },
    scoreMax: { fontSize: 13, fontWeight: '700', color: colors.textFaint },
    verdict: { fontSize: 14, fontWeight: '700', flexShrink: 1, textAlign: 'right', marginLeft: spacing.sm },

    wrap: { height: 18, justifyContent: 'center', marginTop: spacing.sm },
    track: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden' },
    zone: { height: 10, opacity: 0.45 },
    marker: {
      position: 'absolute',
      width: 14,
      height: 14,
      borderRadius: 7,
      marginLeft: -7, // căn giữa chấm vào đúng vị trí
      backgroundColor: '#fff',
      borderWidth: 2,
      borderColor: colors.bg,
    },

    labels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.xs },
    lab: { color: colors.textFaint, fontSize: 10, flex: 1 },
    labMid: { textAlign: 'center' },
    labRight: { textAlign: 'right' },
  });
