// Bảng màu, spacing & theme (Sáng/Tối) dùng chung cho toàn app.
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Màu NGỮ NGHĨA — giống nhau ở cả 2 theme (hợp cả nền sáng lẫn tối) nên changeColor() không phụ thuộc theme.
const semantic = {
  up: '#21C77A', // tăng giá (xanh)
  down: '#FF5C72', // giảm giá (đỏ)
  flat: '#C2A93E', // tham chiếu (vàng)
  accent: '#3D7BFF',
  warn: '#F2A33C',
};

// Giao diện TỐI (mặc định).
export const darkColors = {
  bg: '#0B1020',
  bgElevated: '#141B2E',
  card: '#161E33',
  cardBorder: '#23304D',
  text: '#E8ECF6',
  textDim: '#94A0BC',
  textFaint: '#5E6B88',
  accentSoft: '#1E2A47',
  warnSoft: '#2A2113',
  ...semantic,
};

// Giao diện SÁNG — tông xám nhẹ, dịu mắt (KHÔNG dùng trắng tinh #FFF để đỡ chói).
export const lightColors: typeof darkColors = {
  bg: '#E7EBF2', // nền xám xanh nhẹ (thay vì trắng) — giảm chói
  bgElevated: '#EEF1F7', // bề mặt nâng nhẹ (pill, nền biểu đồ, ô nhập)
  card: '#F3F5FA', // thẻ trắng DỊU (không phải #FFF)
  cardBorder: '#D3DBE8',
  text: '#1C2434', // chữ xám đậm (không đen tuyền)
  textDim: '#586176',
  textFaint: '#828BA0',
  accentSoft: '#DEE7FB',
  warnSoft: '#F4E8D2',
  ...semantic,
};

export type Palette = typeof darkColors;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
};

// Giới hạn chiều rộng cột nội dung để hiển thị ĐẸP trên màn rộng (máy gập khi MỞ ra): nội dung dồn
// vào cột giữa thay vì kéo giãn toàn bộ. Màn HẸP (gập lại) thì co vừa khít vì lấy min với bề ngang thật.
export const MAX_CONTENT_WIDTH = 600;

// Bề ngang vùng nội dung THỰC TẾ (đã trừ lề ngang trang spacing.lg ×2), co theo màn hình hiện tại.
// Dùng useWindowDimensions -> TỰ render lại khi gập/mở máy (không bị đóng băng như Dimensions.get).
export function useContentWidth(): number {
  const { width } = useWindowDimensions();
  return Math.min(width - 2 * spacing.lg, MAX_CONTENT_WIDTH);
}

// Màu theo chiều biến động giá (dùng màu ngữ nghĩa — không đổi theo theme).
export function changeColor(change: number): string {
  if (change > 0) return semantic.up;
  if (change < 0) return semantic.down;
  return semantic.flat;
}

// ===================== Theme context (Sáng/Tối) =====================
export type Scheme = 'dark' | 'light';
const THEME_KEY = 'app.theme';

interface ThemeCtx {
  colors: Palette;
  scheme: Scheme;
  setScheme: (s: Scheme) => void;
  toggle: () => void;
}

const ThemeContext = createContext<ThemeCtx>({
  colors: darkColors,
  scheme: 'dark',
  setScheme: () => {},
  toggle: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [scheme, setSchemeState] = useState<Scheme>('dark');

  // Nạp lựa chọn đã lưu (mặc định: tối).
  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY)
      .then((v) => {
        if (v === 'light' || v === 'dark') setSchemeState(v);
      })
      .catch(() => {});
  }, []);

  const setScheme = (s: Scheme) => {
    setSchemeState(s);
    AsyncStorage.setItem(THEME_KEY, s).catch(() => {});
  };

  const value = useMemo<ThemeCtx>(
    () => ({
      colors: scheme === 'dark' ? darkColors : lightColors,
      scheme,
      setScheme,
      toggle: () => setScheme(scheme === 'dark' ? 'light' : 'dark'),
    }),
    [scheme],
  );

  return React.createElement(ThemeContext.Provider, { value }, children);
}

export const useTheme = () => useContext(ThemeContext);

// Tạo StyleSheet phụ thuộc theme: truyền hàm makeStyles(colors) -> styles được tạo lại khi đổi theme.
export function useThemedStyles<T>(factory: (c: Palette) => T): T {
  const { colors } = useTheme();
  return useMemo(() => factory(colors), [colors]);
}

// Lưới an toàn cho code cũ còn `import { colors }` (mặc định = tối). Code mới nên dùng useTheme()/useThemedStyles().
export const colors = darkColors;
