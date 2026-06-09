// Màn Tổng quan: chỉ số, dòng tiền theo ngành (1 tuần), tỷ giá/vàng nhanh, biến động mạnh, tin mới.
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { Dashboard } from '../hooks/useDashboard';
import { NewsArticle } from '../types';
import { spacing, changeColor, Palette, useTheme, useThemedStyles } from '../theme';
import { formatPrice, formatPct, formatTy } from '../utils/format';
import { Card, SectionHeader, Loading, ChangeBadge } from '../components/common';
import IndexCard from '../components/IndexCard';
import Vn10yCard from '../components/Vn10yCard';
import NewsItem from '../components/NewsItem';
import MarketRow from '../components/MarketRow';
import { Ionicons } from '@expo/vector-icons';

export default function OverviewScreen({
  d,
  onOpen,
}: {
  d: Dashboard;
  onOpen: (a: NewsArticle) => void;
}) {
  // Tải dòng tiền theo ngành + lợi suất TPCP 10 năm (lazy, cache theo phiên) cho các mục tương ứng.
  useEffect(() => {
    d.loadMarket();
    d.loadYields();
  }, [d.loadMarket, d.loadYields]);

  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);

  // Mở/đóng từng ngành để xem cổ phiếu thành phần (giống tab Thị trường).
  const [openSectors, setOpenSectors] = useState<Set<string>>(() => new Set());
  const toggleSector = (name: string) =>
    setOpenSectors((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });

  if (d.coreStatus === 'loading' && d.indices.length === 0) return <Loading />;

  // Top 15 ngành theo dòng tiền, rồi sắp theo % thay đổi giảm dần (ngành tăng mạnh nhất lên đầu).
  // % = thay đổi 2 tuần (giúp thấy nhanh nên đầu tư vào đâu).
  const weekSectors = (d.market?.periods?.['2w']?.sectors ?? [])
    .slice(0, 15)
    .sort((a, b) => b.changePct - a.changePct);
  // Thanh = dòng tiền; sau khi sắp theo %, lấy max value thực để chuẩn hoá bề rộng thanh.
  const maxSectorVal = weekSectors.reduce((mx, s) => Math.max(mx, s.value), 0) || 1;

  const movers = [...d.watch]
    .filter((q) => !q.error)
    .sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct))
    .slice(0, 4);

  return (
    <View>
      <SectionHeader title="Chỉ số thị trường" />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: spacing.md, paddingVertical: spacing.xs }}
      >
        {d.indices.map((q) => (
          <IndexCard key={q.symbol} quote={q} />
        ))}
      </ScrollView>

      {/* Lợi suất TPCP 10 năm — thẻ DÙNG CHUNG với tab Lãi suất (giá trị + %đổi theo dải + biểu đồ) */}
      <Vn10yCard d={d} />

      {/* Dòng tiền theo ngành · 1 tuần — top 15 ngành, để thấy nhanh nên đầu tư vào đâu */}
      <SectionHeader title="Dòng tiền theo ngành · 2 tuần" />
      {weekSectors.length > 0 ? (
        <Card style={{ padding: 0 }}>
          <Text style={styles.secCap}>% = thay đổi 2 tuần · thanh = dòng tiền phiên gần nhất</Text>
          {weekSectors.map((s) => {
            const c = changeColor(s.changePct);
            const w = Math.max(4, Math.round((s.value / maxSectorVal) * 100));
            const open = openSectors.has(s.name);
            return (
              <View key={s.name}>
                <Pressable style={styles.secRow} onPress={() => toggleSector(s.name)}>
                  <View style={styles.secTop}>
                    <View style={styles.secNameWrap}>
                      <Ionicons
                        name={open ? 'chevron-down' : 'chevron-forward'}
                        size={13}
                        color={colors.textFaint}
                      />
                      <Text style={styles.secName} numberOfLines={1}>
                        {s.name}
                      </Text>
                    </View>
                    <Text style={styles.secVal}>{formatTy(s.value)}</Text>
                    <Text style={[styles.secPct, { color: c }]}>{formatPct(s.changePct)}</Text>
                  </View>
                  <View style={styles.barBg}>
                    <View style={[styles.barFill, { width: `${w}%`, backgroundColor: c }]} />
                  </View>
                </Pressable>
                {open && (
                  <View style={styles.secStocks}>
                    {[...s.stocks]
                      .sort((a, b) => b.changePct - a.changePct)
                      .map((t) => (
                        <MarketRow key={t.symbol} tick={t} />
                      ))}
                  </View>
                )}
              </View>
            );
          })}
        </Card>
      ) : (
        <Text style={styles.dim}>
          {d.marketStatus === 'error' && !d.market
            ? 'Không tải được dòng tiền theo ngành.'
            : 'Đang tải dòng tiền theo ngành…'}
        </Text>
      )}

      {movers.length > 0 && (
        <>
          <SectionHeader title="Biến động mạnh trong danh mục" />
          <Card style={{ padding: 0 }}>
            {movers.map((q) => (
              <View key={q.symbol} style={styles.moverRow}>
                <Text style={styles.moverSym}>{q.symbol}</Text>
                <Text style={styles.moverPrice}>{formatPrice(q.price)}</Text>
                <ChangeBadge change={q.change} changePct={q.changePct} />
              </View>
            ))}
          </Card>
        </>
      )}

      <SectionHeader title="Tin mới nhất" />
      {d.headlines.length === 0 ? (
        <Text style={styles.dim}>Chưa có tin. Kéo xuống để tải lại.</Text>
      ) : (
        d.headlines.map((a) => <NewsItem key={a.link} article={a} onOpen={onOpen} />)
      )}
      <View style={{ height: spacing.xl }} />
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
  dim: { color: colors.textDim, fontSize: 13, paddingVertical: spacing.sm },

  secCap: {
    color: colors.textFaint,
    fontSize: 11,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  secRow: {
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.cardBorder,
  },
  secTop: { flexDirection: 'row', alignItems: 'center' },
  secNameWrap: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 4, marginRight: spacing.sm },
  secName: { color: colors.text, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  secVal: { color: colors.textDim, fontSize: 12, fontWeight: '600', marginRight: spacing.md },
  secPct: { fontSize: 14, fontWeight: '800', width: 64, textAlign: 'right' },
  barBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.bgElevated,
    marginTop: 6,
    overflow: 'hidden',
  },
  barFill: { height: 6, borderRadius: 3 },
  secStocks: {
    backgroundColor: colors.bgElevated,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.cardBorder,
  },
  moverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.cardBorder,
  },
  moverSym: { color: colors.text, fontSize: 15, fontWeight: '800', flex: 1 },
  moverPrice: { color: colors.text, fontSize: 14, fontWeight: '600', width: 90, textAlign: 'right', marginRight: spacing.md },
});
