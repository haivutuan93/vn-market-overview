// Màn Tin tức: chọn danh mục + danh sách bài (FlatList).
// Hiển thị 20 bài, kéo xuống cuối thì lộ thêm 20 (lấy từ pool đã tải — KHÔNG gọi lại mạng;
// RSS không có phân trang nên pool được tải 1 lần ở loadNews/getNews rồi phân trang client-side).
import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, FlatList, RefreshControl, StyleSheet, ActivityIndicator } from 'react-native';
import { Dashboard } from '../hooks/useDashboard';
import { NewsArticle } from '../types';
import { NEWS_CATEGORIES } from '../config';
import { spacing, MAX_CONTENT_WIDTH, Palette, useTheme, useThemedStyles } from '../theme';
import { SegmentedTabs, Loading, ErrorBox } from '../components/common';
import NewsItem from '../components/NewsItem';

const PAGE = 20; // số bài mỗi lần lộ ra

export default function NewsScreen({
  d,
  cat,
  setCat,
  onOpen,
  onRefresh,
  refreshing,
}: {
  d: Dashboard;
  cat: string;
  setCat: (k: string) => void;
  onOpen: (a: NewsArticle) => void;
  onRefresh: () => void;
  refreshing: boolean;
}) {
  const { loadNews, enrichImages } = d;
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [visible, setVisible] = useState(PAGE);

  useEffect(() => {
    loadNews(cat);
  }, [cat, loadNews]);

  // Đổi danh mục -> quay lại 20 bài đầu.
  useEffect(() => {
    setVisible(PAGE);
  }, [cat]);

  const items = d.newsByCat[cat] || [];
  const status = d.newsStatus[cat];
  const shown = items.slice(0, visible);
  const hasMore = visible < items.length;

  // Nạp ảnh (og:image) cho các bài ĐANG HIỂN THỊ thiếu ảnh — khi mở danh mục hoặc lộ thêm bài (cuộn).
  // Deps theo (cat, visible, số bài) chứ không theo mảng -> enrichImages cập nhật ảnh KHÔNG tạo vòng lặp.
  useEffect(() => {
    if (shown.length) enrichImages(cat, shown.map((a) => a.link));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cat, visible, items.length, enrichImages]);

  // Kéo tới cuối -> lộ thêm PAGE bài (từ pool đã có sẵn).
  const loadMore = useCallback(() => {
    setVisible((v) => (v < items.length ? v + PAGE : v));
  }, [items.length]);

  return (
    <FlatList
      style={styles.list}
      data={shown}
      keyExtractor={(a) => a.link}
      renderItem={({ item }) => (
        <View style={styles.row}>
          <NewsItem article={item} onOpen={onOpen} />
        </View>
      )}
      ListHeaderComponent={
        <View style={styles.row}>
          <SegmentedTabs
            tabs={NEWS_CATEGORIES.map((c) => ({ key: c.key, label: c.label }))}
            active={cat}
            onChange={setCat}
          />
          <View style={{ height: spacing.sm }} />
        </View>
      }
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.accent}
          colors={[colors.accent]}
        />
      }
      onEndReached={loadMore}
      onEndReachedThreshold={0.6}
      ListEmptyComponent={
        status === 'loading' ? (
          <Loading text="Đang tải tin…" />
        ) : (
          <ErrorBox text="Không tải được tin lúc này." onRetry={() => loadNews(cat, true)} />
        )
      }
      ListFooterComponent={
        hasMore ? (
          <View style={styles.footer}>
            <ActivityIndicator color={colors.accent} />
            <Text style={styles.footerText}>
              Đang tải thêm… ({shown.length}/{items.length})
            </Text>
          </View>
        ) : items.length > 0 ? (
          <Text style={styles.footerEnd}>— Đã hết tin ({items.length} bài) —</Text>
        ) : null
      }
    />
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    list: { flex: 1 },
    // Căn cột giữa trên màn rộng (máy gập) qua alignSelf trên `row`, full trên màn hẹp.
    // ⚠️ KHÔNG đặt alignItems:'center' ở contentContainer của FlatList: cell trung gian sẽ co theo nội
    //    dung, mà item lại width:'100%' -> vòng lặp -> cell về 0, danh sách KHÔNG hiển thị. alignSelf thì
    //    cell vẫn stretch full-width (có chiều rộng xác định) nên width:'100%' cap maxWidth + căn giữa OK.
    content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
    row: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.lg,
    },
    footerText: { color: c.textDim, fontSize: 13 },
    footerEnd: { color: c.textFaint, fontSize: 12, textAlign: 'center', paddingVertical: spacing.lg },
  });
