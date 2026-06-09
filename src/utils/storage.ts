// Lưu danh mục theo dõi vào bộ nhớ máy (không cần server).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_WATCHLIST } from '../config';
import { YieldSeries } from '../types';

const WATCHLIST_KEY = '@vnmarket/watchlist/v1';
const FXHIST_KEY = '@vnmarket/fxhist/v1';
const YIELD_KEY = '@vnmarket/yield/v1';
const DEPO_KEY = '@vnmarket/depo12m/v1';
const OGIMG_KEY = '@vnmarket/ogimg/v2'; // v2: bỏ qua link Google News (v1 lỡ cache logo GN)

export async function loadWatchlist(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(WATCHLIST_KEY);
    if (!raw) return [...DEFAULT_WATCHLIST];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.every((x) => typeof x === 'string')) {
      return parsed;
    }
    return [...DEFAULT_WATCHLIST];
  } catch {
    return [...DEFAULT_WATCHLIST];
  }
}

export async function saveWatchlist(list: string[]): Promise<void> {
  try {
    await AsyncStorage.setItem(WATCHLIST_KEY, JSON.stringify(list));
  } catch {
    // bỏ qua lỗi ghi (không chặn UI)
  }
}

// Cache tỷ giá USD/VND theo ngày: { 'YYYY-MM-DD': số VND/USD }.
// Ngày quá khứ là bất biến -> chỉ cần fetch ngày mới, phần còn lại đọc từ cache.
export async function loadFxCache(): Promise<Record<string, number>> {
  try {
    const raw = await AsyncStorage.getItem(FXHIST_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export async function saveFxCache(map: Record<string, number>): Promise<void> {
  try {
    await AsyncStorage.setItem(FXHIST_KEY, JSON.stringify(map));
  } catch {
    // bỏ qua lỗi ghi
  }
}

// Cache lợi suất live (VN10Y) — gộp theo key: { vn10y: YieldSeries, ... }.
// Giúp biểu đồ vẫn hiện ngay khi mở app/offline trong lúc chờ fetch mới.
export async function loadYieldCache(): Promise<Record<string, YieldSeries>> {
  try {
    const raw = await AsyncStorage.getItem(YIELD_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export async function saveYieldCache(map: Record<string, YieldSeries>): Promise<void> {
  try {
    await AsyncStorage.setItem(YIELD_KEY, JSON.stringify(map));
  } catch {
    // bỏ qua lỗi ghi
  }
}

// Lịch sử lãi suất huy động 12T TỰ TÍCH LUỸ: mỗi lần mở app lưu giá trị live theo ngày -> dựng xu hướng
// thật dần theo thời gian (kết hợp chuỗi nền nhập tay cho bối cảnh nhiều năm). [{date:'YYYY-MM-DD', value}].
export async function loadDepoSeries(): Promise<{ date: string; value: number }[]> {
  try {
    const raw = await AsyncStorage.getItem(DEPO_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveDepoSeries(points: { date: string; value: number }[]): Promise<void> {
  try {
    await AsyncStorage.setItem(DEPO_KEY, JSON.stringify(points));
  } catch {
    // bỏ qua lỗi ghi
  }
}

// Cache ảnh bài báo (og:image) theo link: { 'https://...': 'https://anh.jpg' }. Nhiều tin (nhất là
// Google News) KHÔNG kèm ảnh trong RSS -> lấy og:image từ trang bài rồi cache để khỏi fetch lại.
export async function loadOgCache(): Promise<Record<string, string>> {
  try {
    const raw = await AsyncStorage.getItem(OGIMG_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export async function saveOgCache(map: Record<string, string>): Promise<void> {
  try {
    // Giới hạn ~600 mục gần nhất để cache không phình vô hạn (mỗi mục ~120 ký tự).
    const entries = Object.entries(map);
    const trimmed = entries.length > 600 ? Object.fromEntries(entries.slice(-600)) : map;
    await AsyncStorage.setItem(OGIMG_KEY, JSON.stringify(trimmed));
  } catch {
    // bỏ qua lỗi ghi
  }
}
