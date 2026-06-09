// Trình đọc tin TRONG APP: mở nguyên trang báo bằng WebView (không cần trình duyệt/app ngoài).
// Phủ toàn màn hình; header có: quay lại · nguồn · tải lại · mở ngoài. Nút back cứng (Android) = đóng.
import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  Platform,
  StatusBar as RNStatusBar,
  BackHandler,
  Linking,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { NewsArticle } from '../types';
import { spacing, radius, Palette, useTheme, useThemedStyles } from '../theme';

export default function ArticleViewer({
  article,
  onClose,
}: {
  article: NewsArticle;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const webRef = useRef<WebView>(null);
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(false);

  // Nút back cứng của Android -> đóng trình đọc (thay vì thoát app).
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);

  const topPad = Platform.OS === 'android' ? RNStatusBar.currentHeight || 0 : 44;
  const openExternal = () => Linking.openURL(article.link).catch(() => {});
  const reload = () => {
    setError(false);
    setLoading(true);
    webRef.current?.reload();
  };

  return (
    <View style={[styles.fill, { paddingTop: topPad }]}>
      <View style={styles.header}>
        <Pressable onPress={onClose} hitSlop={8} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
          <Text style={styles.backText}>Quay lại</Text>
        </Pressable>
        <Text style={styles.source} numberOfLines={1}>
          {article.source}
        </Text>
        <View style={styles.actions}>
          <Pressable onPress={reload} hitSlop={8} style={styles.iconBtn}>
            <Ionicons name="refresh" size={20} color={colors.textDim} />
          </Pressable>
          <Pressable onPress={openExternal} hitSlop={8} style={styles.iconBtn}>
            <Ionicons name="open-outline" size={20} color={colors.textDim} />
          </Pressable>
        </View>
      </View>

      {/* Thanh tiến trình tải mỏng dưới header */}
      {loading && !error && (
        <View style={styles.progressTrack}>
          <View style={[styles.progressBar, { width: `${Math.max(5, progress * 100)}%` }]} />
        </View>
      )}

      {error ? (
        <View style={styles.center}>
          <Ionicons name="cloud-offline-outline" size={28} color={colors.textFaint} />
          <Text style={styles.errText}>Không mở được trang này.</Text>
          <View style={styles.errActions}>
            <Pressable onPress={reload} style={styles.errBtn}>
              <Text style={styles.errBtnText}>Thử lại</Text>
            </Pressable>
            <Pressable onPress={openExternal} style={[styles.errBtn, styles.errBtnAlt]}>
              <Text style={styles.errBtnText}>Mở trình duyệt ›</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.webWrap}>
          <WebView
            ref={webRef}
            source={{ uri: article.link }}
            originWhitelist={['*']}
            style={styles.web}
            onLoadStart={() => setLoading(true)}
            onLoadProgress={({ nativeEvent }) => {
              setProgress(nativeEvent.progress);
              if (nativeEvent.progress >= 1) setLoading(false);
            }}
            onLoadEnd={() => setLoading(false)}
            onError={() => {
              setError(true);
              setLoading(false);
            }}
            onHttpError={({ nativeEvent }) => {
              // Chỉ coi là lỗi nếu chính trang gốc trả mã >= 400 (bỏ qua lỗi tài nguyên phụ).
              if (nativeEvent.statusCode >= 400 && nativeEvent.url === article.link) {
                setError(true);
                setLoading(false);
              }
            }}
            allowsBackForwardNavigationGestures
            setSupportMultipleWindows={false}
          />
          {loading && (
            <View style={styles.loadingOverlay} pointerEvents="none">
              <ActivityIndicator color={colors.accent} size="large" />
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    fill: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: colors.bg,
      zIndex: 50,
      elevation: 50,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.cardBorder,
      backgroundColor: colors.bgElevated,
    },
    backBtn: { flexDirection: 'row', alignItems: 'center' },
    backText: { color: colors.text, fontSize: 15, fontWeight: '600', marginLeft: -2 },
    source: {
      flex: 1,
      textAlign: 'center',
      color: colors.textDim,
      fontSize: 13,
      fontWeight: '600',
      marginHorizontal: spacing.sm,
    },
    actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    iconBtn: { padding: 2 },
    progressTrack: { height: 2, backgroundColor: colors.bgElevated },
    progressBar: { height: 2, backgroundColor: colors.accent },
    webWrap: { flex: 1, backgroundColor: colors.bg },
    web: { flex: 1, backgroundColor: colors.bg },
    loadingOverlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.bg,
    },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
      gap: spacing.md,
    },
    errText: { color: colors.textDim, fontSize: 14, textAlign: 'center' },
    errActions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm },
    errBtn: {
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      backgroundColor: colors.accentSoft,
      borderRadius: radius.sm,
    },
    errBtnAlt: { backgroundColor: colors.accent },
    errBtnText: { color: colors.text, fontWeight: '700' },
  });
