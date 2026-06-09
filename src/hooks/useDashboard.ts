// Quản lý toàn bộ dữ liệu của app: chỉ số, danh mục, tỷ giá, vàng, tin tức, thị trường.
import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Quote,
  FxRate,
  GoldPrice,
  NewsArticle,
  MarketData,
  UsdVndSeries,
  YieldSeries,
  FundsData,
  ForeignFlowData,
  ForeignPeriodKey,
  ProprietaryFlowData,
} from '../types';
import { getIndexQuotes, getWatchlistQuotes, getQuote } from '../services/stocks';
import {
  getFxRates,
  getGold,
  getUsdVndSeries,
  getGoldVndSeries,
  getDepositRates,
  DepositRateLive,
} from '../services/rates';
import { getYieldSeries } from '../services/yields';
import { getHeadlines, getNews, enrichOgImages } from '../services/news';
import { getMarketData, getForeignFlowForPeriod, getProprietaryFlowForPeriod } from '../services/market';
import { getFundsData } from '../services/funds';
import { YIELD_SOURCES } from '../config';
import {
  loadWatchlist,
  saveWatchlist,
  loadYieldCache,
  saveYieldCache,
  loadDepoSeries,
  saveDepoSeries,
  loadOgCache,
  saveOgCache,
} from '../utils/storage';

type Status = 'loading' | 'ok' | 'error';

export interface Dashboard {
  watchlist: string[];
  indices: Quote[];
  watch: Quote[];
  fx: FxRate[];
  gold: GoldPrice[];
  headlines: NewsArticle[];
  market: MarketData | null;
  funds: FundsData | null;
  foreign: ForeignFlowData | null;
  proprietary: ProprietaryFlowData | null;
  usdVnd: UsdVndSeries | null;
  goldVnd: UsdVndSeries | null;
  depositRates: DepositRateLive[];
  depoSeries: { date: string; value: number }[]; // lịch sử huy động 12T tự tích luỹ (xu hướng)
  yields: Record<string, YieldSeries | null>;
  coreStatus: Status;
  marketStatus: Status;
  fundsStatus: Status;
  foreignStatus: Status;
  proprietaryStatus: Status;
  usdStatus: Status;
  goldStatus: Status;
  depositStatus: Status;
  yieldStatus: Record<string, Status>;
  refreshing: boolean;
  lastUpdated: number;
  newsByCat: Record<string, NewsArticle[]>;
  newsStatus: Record<string, Status>;
  refresh: (tab?: string, currentNewsCat?: string) => Promise<void>;
  loadNews: (catKey: string, force?: boolean) => Promise<void>;
  enrichImages: (catKey: string, links: string[]) => Promise<void>;
  loadMarket: (force?: boolean) => Promise<void>;
  loadFunds: (force?: boolean) => Promise<void>;
  loadForeign: (periodKey?: ForeignPeriodKey, force?: boolean) => Promise<void>;
  loadProprietary: (periodKey?: ForeignPeriodKey, force?: boolean) => Promise<void>;
  loadUsdVnd: (range?: string, force?: boolean) => Promise<void>;
  loadGoldVnd: (range?: string, force?: boolean) => Promise<void>;
  loadDeposits: (force?: boolean) => Promise<void>;
  loadYields: (force?: boolean) => Promise<void>;
  addSymbol: (raw: string) => Promise<void>;
  removeSymbol: (sym: string) => void;
}

export function useDashboard(): Dashboard {
  const [watchlist, setWatchlist] = useState<string[]>([]);
  const [indices, setIndices] = useState<Quote[]>([]);
  const [watch, setWatch] = useState<Quote[]>([]);
  const [fx, setFx] = useState<FxRate[]>([]);
  const [gold, setGold] = useState<GoldPrice[]>([]);
  const [headlines, setHeadlines] = useState<NewsArticle[]>([]);
  const [market, setMarket] = useState<MarketData | null>(null);
  const [funds, setFunds] = useState<FundsData | null>(null);
  const [foreign, setForeign] = useState<ForeignFlowData | null>(null);
  const [proprietary, setProprietary] = useState<ProprietaryFlowData | null>(null);
  const [usdVnd, setUsdVnd] = useState<UsdVndSeries | null>(null);
  const [goldVnd, setGoldVnd] = useState<UsdVndSeries | null>(null);
  const [depositRates, setDepositRates] = useState<DepositRateLive[]>([]);
  const [depoSeries, setDepoSeries] = useState<{ date: string; value: number }[]>([]);
  const [yields, setYields] = useState<Record<string, YieldSeries | null>>({});
  const [coreStatus, setCoreStatus] = useState<Status>('loading');
  const [marketStatus, setMarketStatus] = useState<Status>('loading');
  const [fundsStatus, setFundsStatus] = useState<Status>('loading');
  const [foreignStatus, setForeignStatus] = useState<Status>('loading');
  const [proprietaryStatus, setProprietaryStatus] = useState<Status>('loading');
  const [usdStatus, setUsdStatus] = useState<Status>('loading');
  const [goldStatus, setGoldStatus] = useState<Status>('loading');
  const [depositStatus, setDepositStatus] = useState<Status>('loading');
  const [yieldStatus, setYieldStatus] = useState<Record<string, Status>>({});
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(0);
  const [newsByCat, setNewsByCat] = useState<Record<string, NewsArticle[]>>({});
  const [newsStatus, setNewsStatus] = useState<Record<string, Status>>({});

  const wlRef = useRef<string[]>([]);
  const newsCacheRef = useRef<Record<string, NewsArticle[]>>({});
  const ogCacheRef = useRef<Record<string, string>>({}); // link -> og:image (cache máy)
  const ogInflightRef = useRef<Set<string>>(new Set()); // link đang fetch og:image (tránh trùng)
  const marketRef = useRef<MarketData | null>(null);
  const fundsRef = useRef<FundsData | null>(null);
  const foreignRef = useRef<ForeignFlowData | null>(null);
  const proprietaryRef = useRef<ForeignFlowData | null>(null);
  const usdRef = useRef<UsdVndSeries | null>(null);
  const usdRangeRef = useRef('1y');
  const goldRef = useRef<UsdVndSeries | null>(null);
  const goldRangeRef = useRef('1y');
  const depositRef = useRef<DepositRateLive[] | null>(null);
  const yieldRef = useRef<Record<string, YieldSeries>>({});

  const loadCore = useCallback(async (wl?: string[]) => {
    const list = wl ?? wlRef.current;
    const [idx, w, f, g, h] = await Promise.all([
      getIndexQuotes(),
      getWatchlistQuotes(list),
      getFxRates().catch(() => [] as FxRate[]),
      getGold().catch(() => [] as GoldPrice[]),
      getHeadlines(6).catch(() => [] as NewsArticle[]),
    ]);
    setIndices(idx);
    setWatch(w);
    setFx(f);
    setGold(g);
    setHeadlines(h);
    const ok = idx.some((q) => !q.error) || f.length > 0 || h.length > 0;
    setCoreStatus(ok ? 'ok' : 'error');
    setLastUpdated(Date.now());
  }, []);

  const loadNews = useCallback(async (catKey: string, force = false) => {
    if (!force && newsCacheRef.current[catKey]?.length) return;
    setNewsStatus((s) => ({ ...s, [catKey]: 'loading' }));
    const items = await getNews(catKey);
    // Áp ngay ảnh đã cache (nếu có) để tin hiện ảnh tức thì; phần thiếu sẽ nạp dần qua enrichImages.
    const withImg = items.map((a) =>
      !a.image && ogCacheRef.current[a.link] ? { ...a, image: ogCacheRef.current[a.link] } : a,
    );
    newsCacheRef.current = { ...newsCacheRef.current, [catKey]: withImg };
    setNewsByCat({ ...newsCacheRef.current });
    setNewsStatus((s) => ({ ...s, [catKey]: items.length ? 'ok' : 'error' }));
  }, []);

  // Bổ sung ẢNH cho các bài ĐANG HIỂN THỊ thiếu ảnh (chủ yếu tin Google News): lấy og:image từ trang
  // bài, cache vào máy, cập nhật DẦN vào newsByCat. Khử trùng theo cache + đang-fetch; gọi lại an toàn.
  const enrichImages = useCallback(async (catKey: string, links: string[]) => {
    const arr = newsCacheRef.current[catKey];
    if (!arr) return;
    const apply = (link: string, url: string) => {
      const cur = newsCacheRef.current[catKey];
      if (!cur) return;
      let changed = false;
      const next = cur.map((a) => {
        if (a.link === link && !a.image) {
          changed = true;
          return { ...a, image: url };
        }
        return a;
      });
      if (!changed) return;
      newsCacheRef.current = { ...newsCacheRef.current, [catKey]: next };
      setNewsByCat({ ...newsCacheRef.current });
    };
    // Áp ảnh đã cache trước (không cần mạng).
    const noImg = new Set(arr.filter((a) => !a.image).map((a) => a.link));
    links.forEach((l) => {
      if (noImg.has(l) && ogCacheRef.current[l]) apply(l, ogCacheRef.current[l]);
    });
    // Còn thiếu, chưa cache, chưa đang fetch -> fetch og:image.
    // Link Google News được fetchOgImage tự GIẢI MÃ về URL báo gốc rồi mới lấy og:image (ảnh THẬT
    // của bài). Nếu giải mã thất bại -> không có ảnh -> NewsItem hiện logo báo gốc (favicon) như trước.
    const need = [...new Set(links)].filter(
      (l) =>
        noImg.has(l) &&
        !ogCacheRef.current[l] &&
        !ogInflightRef.current.has(l),
    );
    if (!need.length) return;
    need.forEach((l) => ogInflightRef.current.add(l));
    let any = false;
    try {
      await enrichOgImages(need, (link, url) => {
        ogCacheRef.current[link] = url;
        any = true;
        apply(link, url);
      });
    } finally {
      need.forEach((l) => ogInflightRef.current.delete(l));
      if (any) saveOgCache(ogCacheRef.current);
    }
  }, []);

  // Tải dữ liệu thị trường (lazy: chỉ tải khi mở tab; có cache theo phiên).
  const loadMarket = useCallback(async (force = false) => {
    if (!force && marketRef.current) return;
    if (!marketRef.current) setMarketStatus('loading');
    try {
      const m = await getMarketData();
      marketRef.current = m;
      setMarket(m);
      setMarketStatus('ok');
    } catch {
      setMarketStatus(marketRef.current ? 'ok' : 'error');
    }
  }, []);

  // Tab Quỹ: ETF + quỹ mở Fmarket (lazy: tải khi mở tab; cache theo phiên).
  const loadFunds = useCallback(async (force = false) => {
    if (!force && fundsRef.current) return;
    if (!fundsRef.current) setFundsStatus('loading');
    try {
      const f = await getFundsData();
      fundsRef.current = f;
      setFunds(f);
      setFundsStatus('ok');
    } catch {
      setFundsStatus(fundsRef.current ? 'ok' : 'error');
    }
  }, []);

  // Dòng tiền khối ngoại — TẢI LƯỜI TỪNG KỲ (kỳ dài rất nặng). Mỗi kỳ fetch & cache riêng theo phiên.
  const loadForeign = useCallback(async (periodKey: ForeignPeriodKey = 'day', force = false) => {
    if (!force && foreignRef.current?.periods?.[periodKey]) return; // kỳ này đã có
    if (!foreignRef.current) setForeignStatus('loading');
    try {
      const { date, period } = await getForeignFlowForPeriod(periodKey, foreignRef.current?.date);
      const prev = foreignRef.current;
      const next: ForeignFlowData = {
        date: date || prev?.date || '',
        periods: { ...(prev?.periods ?? {}), [periodKey]: period },
      };
      foreignRef.current = next;
      setForeign(next);
      setForeignStatus('ok');
    } catch {
      setForeignStatus(foreignRef.current ? 'ok' : 'error');
    }
  }, []);

  // Dòng tiền TỰ DOANH (CTCK) — TẢI LƯỜI TỪNG KỲ, hệt khối ngoại nhưng nguồn proprietary_trading.
  const loadProprietary = useCallback(async (periodKey: ForeignPeriodKey = 'day', force = false) => {
    if (!force && proprietaryRef.current?.periods?.[periodKey]) return; // kỳ này đã có
    if (!proprietaryRef.current) setProprietaryStatus('loading');
    try {
      const { date, period } = await getProprietaryFlowForPeriod(periodKey, proprietaryRef.current?.date);
      const prev = proprietaryRef.current;
      const next: ProprietaryFlowData = {
        date: date || prev?.date || '',
        periods: { ...(prev?.periods ?? {}), [periodKey]: period },
      };
      proprietaryRef.current = next;
      setProprietary(next);
      setProprietaryStatus('ok');
    } catch {
      setProprietaryStatus(proprietaryRef.current ? 'ok' : 'error');
    }
  }, []);

  // Tỷ giá USD/VND có lịch sử (lazy: tải khi mở tab Lãi suất; đổi range -> fetch lại).
  const loadUsdVnd = useCallback(async (range = '1y', force = false) => {
    if (!force && usdRef.current && usdRangeRef.current === range) return;
    usdRangeRef.current = range;
    if (!usdRef.current) setUsdStatus('loading');
    try {
      const s = await getUsdVndSeries(range);
      if (usdRangeRef.current !== range) return; // người dùng đã đổi range khác
      usdRef.current = s;
      setUsdVnd(s);
      setUsdStatus(s.error ? 'error' : 'ok');
    } catch {
      setUsdStatus(usdRef.current ? 'ok' : 'error');
    }
  }, []);

  // Giá vàng thế giới quy đổi VND (lazy: tải khi mở tab Lãi suất; đổi range -> fetch lại).
  const loadGoldVnd = useCallback(async (range = '1y', force = false) => {
    if (!force && goldRef.current && goldRangeRef.current === range) return;
    goldRangeRef.current = range;
    if (!goldRef.current) setGoldStatus('loading');
    try {
      const s = await getGoldVndSeries(range);
      if (goldRangeRef.current !== range) return; // người dùng đã đổi range khác
      goldRef.current = s;
      setGoldVnd(s);
      setGoldStatus(s.error ? 'error' : 'ok');
    } catch {
      setGoldStatus(goldRef.current ? 'ok' : 'error');
    }
  }, []);

  // Lãi suất huy động 12T LIVE per-bank (vietnambiz). Lazy: tải khi mở tab Lãi suất; cache theo phiên.
  const loadDeposits = useCallback(async (force = false) => {
    if (!force && depositRef.current) return;
    if (!depositRef.current) setDepositStatus('loading');
    try {
      const r = await getDepositRates();
      depositRef.current = r;
      setDepositRates(r);
      setDepositStatus(r.some((x) => x.rate != null) ? 'ok' : 'error');
      // Tích luỹ giá trị live theo NGÀY -> dựng lịch sử huy động thật dần theo thời gian.
      const rep = r.find((x) => x.rate != null)?.rate ?? null;
      const prev = await loadDepoSeries();
      if (rep != null) {
        const t = new Date();
        const today = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(
          t.getDate(),
        ).padStart(2, '0')}`;
        const next = [...prev.filter((p) => p.date !== today), { date: today, value: rep }]
          .sort((a, b) => (a.date < b.date ? -1 : 1))
          .slice(-500);
        await saveDepoSeries(next);
        setDepoSeries(next);
      } else {
        setDepoSeries(prev);
      }
    } catch {
      setDepositStatus(depositRef.current ? 'ok' : 'error');
    }
  }, []);

  // Lợi suất 10 năm (VN/US): tải toàn bộ chuỗi 1 lần khi mở tab Lãi suất; màn hình tự cắt theo dải.
  // Cache theo phiên (yieldRef) + AsyncStorage (dự phòng offline). Ghi cache 1 lần để tránh đua ghi.
  const loadYields = useCallback(async (force = false) => {
    if (!force && Object.keys(yieldRef.current).length) return;
    setYieldStatus((s) => {
      const next = { ...s };
      YIELD_SOURCES.forEach((src) => {
        if (!yieldRef.current[src.key]) next[src.key] = 'loading';
      });
      return next;
    });
    const cache = await loadYieldCache();
    const results = await Promise.all(
      YIELD_SOURCES.map((src) => getYieldSeries(src.key, yieldRef.current[src.key] ?? cache[src.key])),
    );
    const map: Record<string, YieldSeries> = {};
    const statusMap: Record<string, Status> = {};
    results.forEach((r) => {
      map[r.key] = r;
      statusMap[r.key] = r.error && r.points.length === 0 ? 'error' : 'ok';
    });
    yieldRef.current = map;
    setYields(map);
    setYieldStatus((s) => ({ ...s, ...statusMap }));
    // Lưu các chuỗi lấy được (có điểm), gộp với cache cũ để không mất key khi 1 nguồn lỗi.
    const toSave = { ...cache };
    results.forEach((r) => {
      if (!r.error && r.points.length) toSave[r.key] = r;
    });
    saveYieldCache(toSave);
  }, []);

  useEffect(() => {
    (async () => {
      const wl = await loadWatchlist();
      wlRef.current = wl;
      setWatchlist(wl);
      loadOgCache().then((c) => { ogCacheRef.current = c; }).catch(() => {}); // ảnh bài đã cache
      await loadCore(wl);
    })();
  }, [loadCore]);

  const refresh = useCallback(
    async (tab?: string, currentNewsCat?: string) => {
      setRefreshing(true);
      try {
        await loadCore();
        if (tab === 'news' && currentNewsCat) await loadNews(currentNewsCat, true);
        // Thị trường: dòng tiền ngành + dòng tiền khối ngoại (làm mới các kỳ đã xem, mặc định 'day').
        if (tab === 'stocks') {
          const fKeys = foreignRef.current
            ? (Object.keys(foreignRef.current.periods) as ForeignPeriodKey[])
            : [];
          const pKeys = proprietaryRef.current
            ? (Object.keys(proprietaryRef.current.periods) as ForeignPeriodKey[])
            : [];
          const fRefresh = fKeys.length ? fKeys : (['day'] as ForeignPeriodKey[]);
          const pRefresh = pKeys.length ? pKeys : (['day'] as ForeignPeriodKey[]);
          await Promise.all([
            loadMarket(true),
            ...fRefresh.map((k) => loadForeign(k, true)),
            ...pRefresh.map((k) => loadProprietary(k, true)),
          ]);
        }
        if (tab === 'funds') await loadFunds(true);
        // Tổng quan: dòng tiền ngành + lợi suất TPCP 10 năm (thẻ dùng chung với tab Lãi suất).
        if (tab === 'overview') await Promise.all([loadMarket(true), loadYields(true)]);
        if (tab === 'rates')
          await Promise.all([
            loadUsdVnd(usdRangeRef.current, true),
            loadGoldVnd(goldRangeRef.current, true),
            loadDeposits(true),
            loadYields(true),
          ]);
      } finally {
        setRefreshing(false);
      }
    },
    [loadCore, loadNews, loadMarket, loadFunds, loadForeign, loadProprietary, loadUsdVnd, loadGoldVnd, loadDeposits, loadYields],
  );

  const addSymbol = useCallback(async (raw: string) => {
    const sym = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!sym || wlRef.current.includes(sym)) return;
    const next = [...wlRef.current, sym];
    wlRef.current = next;
    setWatchlist(next);
    saveWatchlist(next);
    const q = await getQuote(sym, false);
    setWatch((prev) => (prev.some((x) => x.symbol === sym) ? prev : [...prev, q]));
  }, []);

  const removeSymbol = useCallback((sym: string) => {
    const next = wlRef.current.filter((s) => s !== sym);
    wlRef.current = next;
    setWatchlist(next);
    saveWatchlist(next);
    setWatch((prev) => prev.filter((q) => q.symbol !== sym));
  }, []);

  return {
    watchlist,
    indices,
    watch,
    fx,
    gold,
    headlines,
    market,
    funds,
    foreign,
    proprietary,
    usdVnd,
    goldVnd,
    depositRates,
    depoSeries,
    yields,
    coreStatus,
    marketStatus,
    fundsStatus,
    foreignStatus,
    proprietaryStatus,
    usdStatus,
    goldStatus,
    depositStatus,
    yieldStatus,
    refreshing,
    lastUpdated,
    newsByCat,
    newsStatus,
    refresh,
    loadNews,
    enrichImages,
    loadMarket,
    loadFunds,
    loadForeign,
    loadProprietary,
    loadUsdVnd,
    loadGoldVnd,
    loadDeposits,
    loadYields,
    addSymbol,
    removeSymbol,
  };
}
