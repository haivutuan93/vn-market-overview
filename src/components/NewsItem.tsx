// Một tin trong danh sách. Bấm để mở bài NGAY TRONG APP (ArticleViewer / WebView).
import React from 'react';
import { View, Text, StyleSheet, Pressable, Image } from 'react-native';
import { NewsArticle } from '../types';
import { radius, spacing, Palette, useThemedStyles } from '../theme';
import { timeAgo } from '../utils/format';

// Domain báo gốc -> URL logo/favicon (dịch vụ Google, sz=128 cho nét). Dùng cho tin KHÔNG có ảnh bài
// (chủ yếu Google News): thay vì ô trống, hiện logo báo. Lỗi tải -> còn chữ cái nguồn phía dưới.
function faviconFor(sourceUrl?: string): string | undefined {
  if (!sourceUrl) return undefined;
  const host = sourceUrl.replace(/^https?:\/\//i, '').split('/')[0].trim();
  return host ? `https://www.google.com/s2/favicons?sz=128&domain=${host}` : undefined;
}
function initialOf(source: string): string {
  const s = (source || '?').trim();
  return s ? s[0].toUpperCase() : '?';
}

export default function NewsItem({
  article,
  onOpen,
}: {
  article: NewsArticle;
  onOpen: (a: NewsArticle) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const favicon = faviconFor(article.sourceUrl);
  return (
    <Pressable onPress={() => onOpen(article)} style={styles.row}>
      {article.image ? (
        <Image source={{ uri: article.image }} style={styles.thumb} />
      ) : (
        // Không có ảnh bài: chữ cái nguồn (nền) + ĐÈ logo báo gốc nếu lấy được (favicon lỗi -> còn chữ cái).
        <View style={[styles.thumb, styles.thumbFallback]}>
          <Text style={styles.thumbInitial}>{initialOf(article.source)}</Text>
          {favicon ? (
            <Image source={{ uri: favicon }} style={styles.favicon} resizeMode="contain" />
          ) : null}
        </View>
      )}
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={3}>
          {article.title}
        </Text>
        <Text style={styles.meta}>
          {article.source} · {article.category} · {timeAgo(article.pubTs)}
        </Text>
      </View>
    </Pressable>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      gap: spacing.md,
      paddingVertical: spacing.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.cardBorder,
    },
    thumb: { width: 96, height: 72, borderRadius: radius.sm, backgroundColor: colors.bgElevated },
    // Ô thay ảnh khi tin không có ảnh bài: nền sáng (favicon hợp nền sáng), chữ cái nguồn ở giữa + logo đè lên.
    thumbFallback: {
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      backgroundColor: '#F2F4F8',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.cardBorder,
    },
    thumbInitial: { color: '#8A93A6', fontSize: 30, fontWeight: '800' },
    favicon: { position: 'absolute', width: 46, height: 46 },
    body: { flex: 1, justifyContent: 'space-between' },
    title: { color: colors.text, fontSize: 14, fontWeight: '600', lineHeight: 19 },
    meta: { color: colors.textFaint, fontSize: 11, marginTop: spacing.xs },
  });
