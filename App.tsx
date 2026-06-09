// App "Thị Trường VN" — dashboard đầu tư hàng ngày (không cần server).
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Pressable,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { spacing, MAX_CONTENT_WIDTH, Palette, ThemeProvider, useTheme, useThemedStyles } from './src/theme';
import { useDashboard } from './src/hooks/useDashboard';
import { todayLabel } from './src/utils/format';
import OverviewScreen from './src/screens/OverviewScreen';
import StocksScreen from './src/screens/StocksScreen';
import RatesScreen from './src/screens/RatesScreen';
import FundsScreen from './src/screens/FundsScreen';
import NewsScreen from './src/screens/NewsScreen';
import ArticleViewer from './src/components/ArticleViewer';
import { NewsArticle } from './src/types';

const TABS = [
  { key: 'overview', label: 'Tổng quan', icon: 'grid' },
  { key: 'stocks', label: 'Thị trường', icon: 'stats-chart' },
  { key: 'rates', label: 'Lãi suất', icon: 'cash' },
  { key: 'funds', label: 'Quỹ', icon: 'briefcase' },
  { key: 'news', label: 'Tin tức', icon: 'newspaper' },
] as const;

function hhmm(ts: number): string {
  if (!ts) return '';
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export default function App() {
  return (
    <ThemeProvider>
      <AppInner />
    </ThemeProvider>
  );
}

function AppInner() {
  const d = useDashboard();
  const [tab, setTab] = useState<string>('overview');
  const [newsCat, setNewsCat] = useState('macro');
  const [article, setArticle] = useState<NewsArticle | null>(null); // tin đang đọc trong app (overlay)
  const { colors, scheme, toggle } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const topPad = Platform.OS === 'android' ? RNStatusBar.currentHeight || 0 : 44;
  const onRefresh = () => d.refresh(tab, newsCat);

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />

      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Thị Trường VN</Text>
          <Text style={styles.date}>{todayLabel()}</Text>
        </View>
        <Pressable onPress={toggle} hitSlop={10} style={styles.themeBtn}>
          <Ionicons
            name={scheme === 'dark' ? 'sunny-outline' : 'moon-outline'}
            size={20}
            color={colors.textDim}
          />
        </Pressable>
        <Pressable onPress={onRefresh} hitSlop={10} style={styles.refreshBtn}>
          <Ionicons name="refresh" size={18} color={colors.accent} />
          <Text style={styles.upd}>{d.lastUpdated ? `Cập nhật ${hhmm(d.lastUpdated)}` : '...'}</Text>
        </Pressable>
      </View>

      {d.coreStatus === 'error' && (
        <Pressable onPress={onRefresh} style={styles.banner}>
          <Ionicons name="warning-outline" size={14} color={colors.warn} />
          <Text style={styles.bannerText}>Không tải được dữ liệu — kiểm tra mạng & bấm để thử lại</Text>
        </Pressable>
      )}

      {tab === 'news' ? (
        // Tin tức dùng FlatList riêng (tự cuộn + tự kéo-làm-mới) để phân trang 20 bài/lần.
        <NewsScreen
          d={d}
          cat={newsCat}
          setCat={setNewsCat}
          onOpen={setArticle}
          onRefresh={onRefresh}
          refreshing={d.refreshing}
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={
            <RefreshControl
              refreshing={d.refreshing}
              onRefresh={onRefresh}
              tintColor={colors.accent}
              colors={[colors.accent]}
            />
          }
        >
          <View style={styles.page}>
            {tab === 'overview' && <OverviewScreen d={d} onOpen={setArticle} />}
            {tab === 'stocks' && <StocksScreen d={d} />}
            {tab === 'rates' && <RatesScreen d={d} />}
            {tab === 'funds' && <FundsScreen d={d} />}
          </View>
        </ScrollView>
      )}

      <View style={styles.tabbar}>
        {TABS.map((t) => {
          const on = t.key === tab;
          const c = on ? colors.accent : colors.textFaint;
          return (
            <Pressable key={t.key} style={styles.tab} onPress={() => setTab(t.key)}>
              <Ionicons name={t.icon as any} size={22} color={c} />
              <Text style={[styles.tabLabel, { color: c }]}>{t.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {/* Trình đọc tin trong app — phủ lên mọi thứ khi đang mở 1 bài */}
      {article && <ArticleViewer article={article} onClose={() => setArticle(null)} />}
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  title: { color: colors.text, fontSize: 22, fontWeight: '800' },
  date: { color: colors.textDim, fontSize: 12, marginTop: 1 },
  themeBtn: { padding: spacing.xs, marginRight: spacing.xs },
  refreshBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  upd: { color: colors.accent, fontSize: 12, fontWeight: '600' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.warnSoft,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  bannerText: { color: colors.warn, fontSize: 12, flex: 1 },
  // alignItems center + maxWidth ở `page` -> màn rộng (máy gập mở) dồn nội dung vào cột giữa cho đẹp.
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, alignItems: 'center' },
  page: { width: '100%', maxWidth: MAX_CONTENT_WIDTH },
  tabbar: {
    flexDirection: 'row',
    backgroundColor: colors.bgElevated,
    borderTopWidth: 1,
    borderTopColor: colors.cardBorder,
    paddingTop: spacing.sm,
    paddingBottom: Platform.OS === 'android' ? spacing.md : spacing.xl,
  },
  tab: { flex: 1, alignItems: 'center', gap: 2 },
  tabLabel: { fontSize: 11, fontWeight: '600' },
});
