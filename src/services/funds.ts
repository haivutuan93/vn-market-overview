// TAB QUỸ: hiệu suất ETF (sàn) + quỹ mở/tổ chức (Fmarket).
//  • ETF: từ board VNDirect (type:ETF), tính biến động theo KỲ giống tab Thị trường (giá điều chỉnh adClose).
//  • Quỹ mở: POST Fmarket /res/products/filter — trả NAV + lợi nhuận theo kỳ (productNavChange) + loại quỹ + công ty QL.
// Chạy native (RN) nên KHÔNG bị CORS. Mỗi nhánh catch riêng để 1 nguồn lỗi không kéo sập cả tab.
import { MarketTick, FundRow, FundReturns, FundsData } from '../types';
import {
  VND_FINFO,
  ETF_PERIODS,
  MARKET_FETCH_TIMEOUT_MS,
  ETF_QUERY_FLOORS,
  FMARKET_URL,
  FUND_PERIODS,
} from '../config';
import { fetchJson, fetchWithTimeout } from './http';
import { getLatestTradingDate, getSessionDate, minusDays } from './market';

const num = (x: any): number => {
  const n = typeof x === 'number' ? x : parseFloat(x);
  return isFinite(n) ? n : 0;
};

// ---- ETF (giao dịch trên sàn) ----
interface EtfTick extends MarketTick {
  adClose: number; // giá điều chỉnh — tính hiệu suất theo kỳ
}

// Bảng ETF tại 1 ngày (chỉ ~19 mã -> payload nhỏ).
async function fetchEtfBoard(date: string): Promise<EtfTick[]> {
  const url = `${VND_FINFO}/stock_prices?q=date:${date}~type:ETF&size=300`;
  const j = await fetchJson<{ data?: any[] }>(url, MARKET_FETCH_TIMEOUT_MS);
  return (j?.data ?? [])
    .filter((r) => ETF_QUERY_FLOORS.includes(String(r.floor)))
    .map((r) => ({
      symbol: String(r.code || '').toUpperCase(),
      floor: String(r.floor || ''),
      price: num(r.close),
      ref: num(r.basicPrice),
      ceiling: num(r.ceilingPrice),
      floorPrice: num(r.floorPrice),
      change: num(r.change),
      changePct: num(r.pctChange),
      value: num(r.nmValue),
      volume: num(r.nmVolume),
      adClose: num(r.adClose),
    }))
    .filter((t) => t.symbol && t.price > 0);
}

// Map mã->adClose của ETF tại MỘT phiên (đầu kỳ) để tính biến động cả kỳ.
async function fetchEtfAdCloseAt(sessionDate: string): Promise<Record<string, number>> {
  if (!sessionDate) return {};
  const url = `${VND_FINFO}/stock_prices?q=date:${sessionDate}~type:ETF&size=300`;
  const j = await fetchJson<{ data?: any[] }>(url, MARKET_FETCH_TIMEOUT_MS);
  const map: Record<string, number> = {};
  for (const r of j?.data ?? []) {
    if (!ETF_QUERY_FLOORS.includes(String(r.floor))) continue;
    const sym = String(r.code || '').toUpperCase();
    const ad = num(r.adClose);
    if (sym && ad > 0) map[sym] = ad;
  }
  return map;
}

function emptyEtfPeriods(): Record<string, MarketTick[]> {
  const o: Record<string, MarketTick[]> = {};
  for (const p of ETF_PERIODS) o[p.key] = [];
  return o;
}

// Hiệu suất ETF theo từng kỳ (sắp xếp lãi giảm dần). "Ngày" = biến động phiên gần nhất.
async function getEtfPerformance(): Promise<{ date: string; etfPeriods: Record<string, MarketTick[]> }> {
  const date = await getLatestTradingDate();
  const cur = await fetchEtfBoard(date);
  if (cur.length === 0) throw new Error('empty ETF board');

  const pastPeriods = ETF_PERIODS.filter((p) => p.days > 0);
  const sessionDates = await Promise.all(
    pastPeriods.map((p) => getSessionDate(minusDays(date, p.days)).catch(() => '')),
  );
  const pastMaps = await Promise.all(
    sessionDates.map((sd) => fetchEtfAdCloseAt(sd).catch(() => ({} as Record<string, number>))),
  );

  const etfPeriods = emptyEtfPeriods();
  etfPeriods.day = [...cur].sort((a, b) => b.changePct - a.changePct);
  pastPeriods.forEach((p, i) => {
    const pm = pastMaps[i];
    etfPeriods[p.key] = cur
      .filter((t) => pm[t.symbol] > 0 && t.adClose > 0)
      .map((t) => ({
        ...t,
        change: t.adClose - pm[t.symbol],
        changePct: (t.adClose / pm[t.symbol] - 1) * 100,
      }))
      .sort((a, b) => b.changePct - a.changePct);
  });
  return { date, etfPeriods };
}

// ---- Quỹ mở / tổ chức (Fmarket) ----
async function getMutualFunds(): Promise<FundRow[]> {
  const body = {
    types: ['NEW_FUND', 'TRADING_FUND'],
    issuerIds: [],
    sortOrder: 'DESC',
    sortField: 'navTo12Months',
    page: 1,
    pageSize: 100,
    isIpo: false,
    fundAssetTypes: [],
    bondRemainPeriods: [],
    searchField: '',
    isBuyByReward: false,
    thirdAppIds: [],
  };
  const res = await fetchWithTimeout(
    FMARKET_URL,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
    MARKET_FETCH_TIMEOUT_MS,
  );
  if (!res.ok) throw new Error(`Fmarket HTTP ${res.status}`);
  const j: any = await res.json();
  const rows: any[] = j?.data?.rows ?? [];
  return rows
    .map((r) => {
      const nc = r.productNavChange || {};
      const returns: FundReturns = {};
      for (const p of FUND_PERIODS) {
        const v = nc[p.field];
        returns[p.key] = typeof v === 'number' ? v : null;
      }
      const at = r.dataFundAssetType || {};
      const owner = r.owner || {};
      return {
        code: String(r.code || ''),
        shortName: String(r.shortName || r.code || ''),
        name: String(r.name || ''),
        owner: String(owner.shortName || ''),
        assetCode: String(at.code || ''),
        assetName: String(at.name || ''),
        nav: num(r.nav),
        returns,
      } as FundRow;
    })
    .filter((f) => f.code);
}

// Gộp ETF + quỹ mở. Mỗi nhánh catch riêng; chỉ throw khi CẢ HAI rỗng (UI cho thử lại).
export async function getFundsData(): Promise<FundsData> {
  const [etf, funds] = await Promise.all([
    getEtfPerformance().catch(() => null),
    getMutualFunds().catch(() => [] as FundRow[]),
  ]);
  if (!etf && funds.length === 0) throw new Error('funds empty');
  return {
    date: etf?.date ?? '',
    etfPeriods: etf?.etfPeriods ?? emptyEtfPeriods(),
    funds,
  };
}
