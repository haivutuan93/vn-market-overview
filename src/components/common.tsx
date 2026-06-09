// Các thành phần UI dùng chung.
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  ScrollView,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { radius, spacing, changeColor, Palette, useTheme, useThemedStyles } from '../theme';
import { formatChange, formatPct } from '../utils/format';

export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useThemedStyles(makeStyles);
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionHeader({ title, right }: { title: string; right?: React.ReactNode }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {right}
    </View>
  );
}

// Thanh chọn tab/danh mục (cuộn ngang được).
export function SegmentedTabs({
  tabs,
  active,
  onChange,
}: {
  tabs: { key: string; label: string }[];
  active: string;
  onChange: (key: string) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.segWrap}
    >
      {tabs.map((t) => {
        const on = t.key === active;
        return (
          <Pressable
            key={t.key}
            onPress={() => onChange(t.key)}
            style={[styles.seg, on && styles.segOn]}
          >
            <Text style={[styles.segText, on && styles.segTextOn]}>{t.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

// Nhãn "LIVE" nhỏ (chấm xanh + chữ) cho tiêu đề các mục dữ liệu thời gian thực.
export function LiveTag() {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.liveTag}>
      <View style={styles.liveDot} />
      <Text style={styles.liveTxt}>LIVE</Text>
    </View>
  );
}

// Nhãn biến động: mũi tên + thay đổi + %.
export function ChangeBadge({
  change,
  changePct,
  align = 'flex-end',
}: {
  change: number;
  changePct: number;
  align?: 'flex-end' | 'flex-start';
}) {
  const styles = useThemedStyles(makeStyles);
  const c = changeColor(change);
  const icon = change > 0 ? 'caret-up' : change < 0 ? 'caret-down' : 'remove';
  return (
    <View style={{ alignItems: align }}>
      <View style={styles.changeRow}>
        <Ionicons name={icon as any} size={12} color={c} />
        <Text style={[styles.changePct, { color: c }]}>{formatPct(changePct)}</Text>
      </View>
      <Text style={[styles.changeAbs, { color: c }]}>{formatChange(change)}</Text>
    </View>
  );
}

export function Loading({ text = 'Đang tải dữ liệu…' }: { text?: string }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.accent} />
      <Text style={styles.dim}>{text}</Text>
    </View>
  );
}

export function ErrorBox({ text, onRetry }: { text: string; onRetry?: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.center}>
      <Ionicons name="cloud-offline-outline" size={26} color={colors.textFaint} />
      <Text style={styles.dim}>{text}</Text>
      {onRetry && (
        <Pressable onPress={onRetry} style={styles.retryBtn}>
          <Text style={styles.retryText}>Thử lại</Text>
        </Pressable>
      )}
    </View>
  );
}

export function EmptyHint({ text }: { text: string }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.center}>
      <Text style={styles.dim}>{text}</Text>
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.card,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      padding: spacing.md,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: spacing.lg,
      marginBottom: spacing.sm,
    },
    sectionTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
    segWrap: { gap: spacing.sm, paddingVertical: spacing.xs },
    seg: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: 999,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.cardBorder,
    },
    segOn: { backgroundColor: colors.accent, borderColor: colors.accent },
    segText: { color: colors.textDim, fontWeight: '600', fontSize: 13 },
    segTextOn: { color: '#fff' },
    liveTag: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.up },
    liveTxt: { color: colors.textFaint, fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
    changeRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
    changePct: { fontSize: 14, fontWeight: '700' },
    changeAbs: { fontSize: 11, fontWeight: '600', marginTop: 1 },
    center: { alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.sm },
    dim: { color: colors.textDim, fontSize: 13, textAlign: 'center' },
    retryBtn: {
      marginTop: spacing.sm,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      backgroundColor: colors.accentSoft,
      borderRadius: radius.sm,
    },
    retryText: { color: colors.accent, fontWeight: '700' },
  });
