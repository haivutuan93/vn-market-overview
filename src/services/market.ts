// Dữ liệu thị trường: top tăng/giảm & dòng tiền theo ngành theo NHIỀU khoảng thời gian.
// Nguồn: VNDirect finfo (api-finfo.vndirect.com.vn) — bảng giá toàn thị trường + phân ngành ICB.
// Chạy native (RN) nên KHÔNG bị CORS. (TCBS đã chết; host finfo-api cũ bị một số mạng chặn —
// host api-finfo này thì thông.)
//
// Hiệu suất theo kỳ (1 tuần…3 tháng) dùng giá ĐIỀU CHỈNH (adClose) để loại méo do cổ tức/chia tách.
// Mỗi kỳ chỉ tốn 1 request: lấy snapshot toàn sàn của phiên GD gần nhất ≤ mốc thời gian.
import {
  MarketTick,
  SectorFlow,
  PeriodData,
  MarketData,
  PeriodKey,
  ForeignTick,
  ForeignPeriodData,
  ForeignPeriodKey,
} from '../types';
import {
  VND_FINFO,
  MARKET_FLOORS,
  MIN_LIQUIDITY_VND,
  SECTOR_LEVEL,
  MARKET_PERIODS,
  SECTOR_EXCLUDE_SYMBOLS,
  SECTOR_AVG_MIN_VND,
  CUSTOM_SECTORS,
  MARKET_FETCH_TIMEOUT_MS,
  FOREIGN_TOP_N,
  FOREIGN_FETCH_SIZE,
} from '../config';
import { fetchJson } from './http';

const num = (x: any): number => {
  const n = typeof x === 'number' ? x : parseFloat(x);
  return isFinite(n) ? n : 0;
};

// Bản đồ mã -> ngành ĐẶC THÙ (đảo từ CUSTOM_SECTORS). Mã đầu tiên thắng nếu lỡ trùng nhóm.
const CUSTOM_SECTOR_MAP: Record<string, string> = (() => {
  const m: Record<string, string> = {};
  for (const [name, syms] of Object.entries(CUSTOM_SECTORS)) {
    for (const s of syms) {
      const sym = s.toUpperCase();
      if (!m[sym]) m[sym] = name;
    }
  }
  return m;
})();

interface PriceRow {
  code: string;
  floor: string;
  date: string;
  basicPrice: number;
  ceilingPrice: number;
  floorPrice: number;
  close: number;
  adClose: number;
  change: number;
  pctChange: number;
  nmVolume: number;
  nmValue: number;
}

// Tick nội bộ: như MarketTick nhưng kèm adClose (giá điều chỉnh) để tính hiệu suất theo kỳ.
interface BoardTick extends MarketTick {
  adClose: number;
}

// --- Bản đồ mã -> ngành (ICB cấp 2). Cache theo phiên vì ngành ít khi đổi. ---
let sectorMapCache: Record<string, string> | null = null;
export async function getSectorMap(): Promise<Record<string, string>> {
  if (sectorMapCache) return sectorMapCache;
  const url = `${VND_FINFO}/industry_classification?q=industryLevel:${SECTOR_LEVEL}&size=100`;
  const j = await fetchJson<{ data?: any[] }>(url);
  const map: Record<string, string> = {};
  for (const row of j?.data ?? []) {
    const name = String(row.vietnameseName || '').trim();
    if (!name) continue;
    for (const c of String(row.codeList || '').split(',')) {
      const sym = c.trim().toUpperCase();
      if (sym && !map[sym]) map[sym] = name;
    }
  }
  sectorMapCache = map;
  return map;
}

// Ngày giao dịch mới nhất có dữ liệu (tránh hardcode; xử lý cuối tuần/nghỉ lễ).
export async function getLatestTradingDate(): Promise<string> {
  const url = `${VND_FINFO}/stock_prices?q=floor:HOSE&sort=date:desc&size=1`;
  const j = await fetchJson<{ data?: { date?: string }[] }>(url);
  const d = j?.data?.[0]?.date;
  if (typeof d === 'string' && d.length >= 10) return d.slice(0, 10);
  throw new Error('no trading date');
}

// Lùi `days` ngày LỊCH từ một ngày ISO (YYYY-MM-DD).
export function minusDays(iso: string, days: number): string {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

const toTick = (r: PriceRow): BoardTick => ({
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
});

// Bảng giá toàn thị trường tại 1 ngày (1 request cho mọi sàn; lọc về các sàn quan tâm).
async function fetchBoard(date: string, timeout?: number): Promise<BoardTick[]> {
  const url = `${VND_FINFO}/stock_prices?q=date:${date}&size=2000`;
  const j = await fetchJson<{ data?: PriceRow[] }>(url, timeout);
  return (j?.data ?? [])
    .filter((r) => MARKET_FLOORS.includes(String(r.floor)))
    .map(toTick)
    .filter((t) => t.symbol && t.price > 0);
}

// Phiên GD THẬT gần nhất ≤ `target` (probe nhẹ: lọc floor:HOSE để khỏi vớ phải "phiên ma" ngày
// nghỉ lễ trên sàn BLOOMBERG, lấy đúng 1 dòng). Trả '' nếu không có.
export async function getSessionDate(target: string): Promise<string> {
  const url = `${VND_FINFO}/stock_prices?q=date:lte:${target}~floor:HOSE&sort=date:desc&size=1`;
  const j = await fetchJson<{ data?: { date?: string }[] }>(url);
  const d = j?.data?.[0]?.date;
  return typeof d === 'string' && d.length >= 10 ? d.slice(0, 10) : '';
}

// Map mã->adClose tại MỘT phiên chính xác. Lấy đúng 1 phiên (~0,6MB) thay vì cửa sổ date:lte lớn
// (~1,2MB) để tránh timeout khi nhiều kỳ tải song song trên mạng yếu (4G).
async function fetchAdCloseAt(sessionDate: string): Promise<Record<string, number>> {
  if (!sessionDate) return {};
  const url = `${VND_FINFO}/stock_prices?q=date:${sessionDate}&size=2000`;
  const j = await fetchJson<{ data?: PriceRow[] }>(url, MARKET_FETCH_TIMEOUT_MS);
  const map: Record<string, number> = {};
  for (const r of j?.data ?? []) {
    if (!MARKET_FLOORS.includes(String(r.floor))) continue;
    const sym = String(r.code || '').toUpperCase();
    const ad = num(r.adClose);
    if (sym && ad > 0) map[sym] = ad;
  }
  return map;
}

// Quy đổi bảng giá hiện tại sang biến động theo KỲ (so với adClose đầu kỳ).
// Giữ nguyên price/value phiên gần nhất; chỉ ghi đè change/changePct = biến động cả kỳ.
function toPeriodTicks(cur: BoardTick[], pastMap: Record<string, number>): MarketTick[] {
  const out: MarketTick[] = [];
  for (const t of cur) {
    const past = pastMap[t.symbol];
    if (!(past > 0) || !(t.adClose > 0)) continue; // thiếu giá đầu kỳ -> bỏ (mã mới niêm yết…)
    out.push({ ...t, change: t.adClose - past, changePct: (t.adClose / past - 1) * 100 });
  }
  return out;
}

// Từ danh sách tick (change/changePct ĐÃ theo kỳ) -> top tăng/giảm + dòng tiền theo ngành.
function buildPeriodData(
  ticks: MarketTick[],
  sectorMap: Record<string, string>,
  refDate: string,
): PeriodData {
  // Top tăng/giảm: lọc thanh khoản tối thiểu (theo giá trị phiên gần nhất) để bỏ hàng "rác".
  const liquid = ticks.filter((t) => t.value >= MIN_LIQUIDITY_VND);
  const gainers = [...liquid]
    .filter((t) => t.changePct > 0)
    .sort((a, b) => b.changePct - a.changePct)
    .slice(0, 15);
  const losers = [...liquid]
    .filter((t) => t.changePct < 0)
    .sort((a, b) => a.changePct - b.changePct)
    .slice(0, 15);

  // Dòng tiền theo ngành: % = TRUNG BÌNH CỘNG ĐƠN GIẢN của các mã ĐỦ THANH KHOẢN (mỗi mã 1 phiếu).
  // Ngành ưu tiên lấy theo CUSTOM_SECTORS (ngành đặc thù), không có thì rơi về phân ngành ICB.
  // Mã dưới ngưỡng SECTOR_AVG_MIN_VND bị bỏ để TB không bị nhiễu/pha loãng bởi mã nhỏ/không khớp.
  type Agg = { value: number; sumPct: number; up: number; down: number; count: number; stocks: MarketTick[] };
  const agg: Record<string, Agg> = {};
  for (const t of ticks) {
    if (SECTOR_EXCLUDE_SYMBOLS.includes(t.symbol)) continue; // vd bỏ VHM/VIC khỏi ngành BĐS
    if (t.value < SECTOR_AVG_MIN_VND) continue; // chỉ tính mã đủ thanh khoản vào % ngành
    const name = CUSTOM_SECTOR_MAP[t.symbol] || sectorMap[t.symbol];
    if (!name) continue;
    const s = (agg[name] ??= { value: 0, sumPct: 0, up: 0, down: 0, count: 0, stocks: [] });
    s.value += t.value;
    s.sumPct += t.changePct;
    if (t.changePct > 0) s.up++;
    else if (t.changePct < 0) s.down++;
    s.count++;
    s.stocks.push(t);
  }
  const sectors: SectorFlow[] = Object.entries(agg)
    .map(([name, s]) => ({
      name,
      value: s.value,
      changePct: s.count > 0 ? s.sumPct / s.count : 0, // trung bình cộng đơn giản
      up: s.up,
      down: s.down,
      count: s.count,
      stocks: s.stocks.sort((a, b) => b.value - a.value).slice(0, 25),
    }))
    .filter((s) => s.value > 0)
    .sort((a, b) => b.value - a.value);

  return { refDate, gainers, losers, sectors };
}

// Lấy & tổng hợp toàn bộ dữ liệu thị trường. Throw nếu hỏng hoàn toàn (UI cho thử lại).
export async function getMarketData(): Promise<MarketData> {
  const date = await getLatestTradingDate();
  const pastPeriods = MARKET_PERIODS.filter((p) => p.days > 0);
  // Tìm phiên đầu mỗi kỳ trước (probe nhẹ, song song) để rồi lấy đúng phiên đó.
  const sessionDates = await Promise.all(
    pastPeriods.map((p) => getSessionDate(minusDays(date, p.days)).catch(() => '')),
  );
  // Bảng giá hiện tại + bản đồ ngành + snapshot adClose từng phiên — chạy song song (payload nhỏ).
  const [cur, sectorMap, pastMaps] = await Promise.all([
    fetchBoard(date, MARKET_FETCH_TIMEOUT_MS),
    getSectorMap().catch(() => ({} as Record<string, string>)),
    Promise.all(
      sessionDates.map((sd) => fetchAdCloseAt(sd).catch(() => ({} as Record<string, number>))),
    ),
  ]);
  if (cur.length === 0) throw new Error('empty board');

  // Hút tiền nhất: theo giá trị giao dịch phiên gần nhất (không phụ thuộc kỳ).
  const active = [...cur].sort((a, b) => b.value - a.value).slice(0, 15);

  // Độ rộng thị trường phiên gần nhất (số mã tăng/giảm/đứng giá).
  let up = 0;
  let down = 0;
  let flat = 0;
  for (const t of cur) {
    if (t.changePct > 0) up++;
    else if (t.changePct < 0) down++;
    else flat++;
  }

  // Dữ liệu từng kỳ. "Ngày" dùng thẳng biến động phiên gần nhất; kỳ dài so với adClose đầu kỳ.
  const periods = {} as Record<PeriodKey, PeriodData>;
  periods.day = buildPeriodData(cur, sectorMap, date);
  pastPeriods.forEach((p, i) => {
    periods[p.key] = buildPeriodData(toPeriodTicks(cur, pastMaps[i]), sectorMap, sessionDates[i]);
  });

  return { date, active, breadth: { up, down, flat }, periods };
}

// =============================================================
//  DÒNG TIỀN KHỐI NGOẠI (mua/bán ròng) — VNDirect /v4/foreigns.
//  type:STOCK lọc sạch mã chỉ số (VN30/VNINDEX…) ngay ở server. netVal = mua ròng (VND).
//  "Phiên gần nhất" = 1 request; kỳ dài = LŨY KẾ net theo ngày (cộng client).
// =============================================================
interface ForeignRow {
  code: string;
  netVal: number;
  buyVal: number;
  sellVal: number;
}

async function fetchForeignRows(q: string, size: number, sort?: string): Promise<ForeignRow[]> {
  const url = `${VND_FINFO}/foreigns?q=${q}${sort ? `&sort=${sort}` : ''}&size=${size}`;
  const j = await fetchJson<{ data?: any[] }>(url, MARKET_FETCH_TIMEOUT_MS);
  return (j?.data ?? [])
    .map((r) => ({
      code: String(r.code || '').toUpperCase(),
      netVal: num(r.netVal),
      buyVal: num(r.buyVal),
      sellVal: num(r.sellVal),
    }))
    .filter((r) => r.code);
}

// Ngày khối ngoại mới nhất (có thể lệch ngày so với bảng giá lúc trong phiên).
async function getForeignLatestDate(): Promise<string> {
  const url = `${VND_FINFO}/foreigns?q=floor:HOSE~type:STOCK&sort=tradingDate:desc&size=1`;
  const j = await fetchJson<{ data?: { tradingDate?: string }[] }>(url);
  const d = j?.data?.[0]?.tradingDate;
  return typeof d === 'string' && d.length >= 10 ? d.slice(0, 10) : '';
}

// Từ danh sách tick (đã gộp theo mã) -> top mua ròng / bán ròng / theo ngành.
function buildForeignPeriod(
  ticks: ForeignTick[],
  sectorMap: Record<string, string>,
): ForeignPeriodData {
  const buy = ticks
    .filter((t) => t.netVal > 0)
    .sort((a, b) => b.netVal - a.netVal)
    .slice(0, FOREIGN_TOP_N);
  const sell = ticks
    .filter((t) => t.netVal < 0)
    .sort((a, b) => a.netVal - b.netVal)
    .slice(0, FOREIGN_TOP_N);
  // Mua ròng theo ngành = TỔNG net của các mã trong ngành (KHÔNG loại VHM/VIC — đây là dòng tiền thật).
  const agg: Record<string, number> = {};
  for (const t of ticks) {
    const name = CUSTOM_SECTOR_MAP[t.symbol] || sectorMap[t.symbol];
    if (!name) continue;
    agg[name] = (agg[name] ?? 0) + t.netVal;
  }
  const sectors = Object.entries(agg)
    .map(([name, net]) => ({ name, net }))
    .sort((a, b) => Math.abs(b.net) - Math.abs(a.net))
    .slice(0, FOREIGN_TOP_N);
  return { buy, sell, sectors };
}

// Dòng tiền khối ngoại cho MỘT kỳ (TẢI LƯỜI — kỳ dài rất nặng nên chỉ fetch khi người dùng chọn).
// `knownDate` để khỏi probe lại ngày mới nhất mỗi lần đổi kỳ.
export async function getForeignFlowForPeriod(
  periodKey: ForeignPeriodKey,
  knownDate?: string,
): Promise<{ date: string; period: ForeignPeriodData }> {
  const date = knownDate || (await getForeignLatestDate());
  if (!date) throw new Error('no foreign date');
  const sectorMap = await getSectorMap().catch(() => ({} as Record<string, string>));

  // Phiên gần nhất: 1 request, mỗi mã 1 dòng.
  if (periodKey === 'day') {
    const rows = await fetchForeignRows(`tradingDate:${date}~floor:HOSE~type:STOCK`, 600, 'netVal:desc');
    const ticks = rows.map((r) => ({
      symbol: r.code,
      netVal: r.netVal,
      buyVal: r.buyVal,
      sellVal: r.sellVal,
    }));
    return { date, period: buildForeignPeriod(ticks, sectorMap) };
  }

  // Kỳ dài: lũy kế net theo mã trong [phiên đầu kỳ .. nay].
  const days = MARKET_PERIODS.find((p) => p.key === periodKey)?.days ?? 0;
  const start = await getSessionDate(minusDays(date, days)).catch(() => '');
  if (!start) return { date, period: { buy: [], sell: [], sectors: [] } };
  const rows = await fetchForeignRows(
    `tradingDate:gte:${start}~floor:HOSE~type:STOCK`,
    FOREIGN_FETCH_SIZE,
  );
  const m: Record<string, ForeignTick> = {};
  for (const r of rows) {
    const t = (m[r.code] ??= { symbol: r.code, netVal: 0, buyVal: 0, sellVal: 0 });
    t.netVal += r.netVal;
    t.buyVal += r.buyVal;
    t.sellVal += r.sellVal;
  }
  return { date, period: buildForeignPeriod(Object.values(m), sectorMap) };
}

// =============================================================
//  DÒNG TIỀN TỰ DOANH (CTCK tự mua/bán) — VNDirect /v4/proprietary_trading.
//  Cùng DẠNG khối ngoại nhưng KHÁC field: tiền mua/bán = buyingVal/sellingVal, ngày = `date`
//  (foreigns dùng buyVal/sellVal + tradingDate). type:STOCK lọc sạch mã chỉ số/CW/ETF ngay ở server.
//  Dùng lại buildForeignPeriod + cùng các kỳ (MARKET_PERIODS); TẢI LƯỜI từng kỳ như khối ngoại.
//  Chỉ sàn HOSE (như khối ngoại); tự doanh chỉ ~66 mã/phiên nên payload rất nhẹ.
// =============================================================
async function fetchPropRows(q: string, size: number, sort?: string): Promise<ForeignRow[]> {
  const url = `${VND_FINFO}/proprietary_trading?q=${q}${sort ? `&sort=${sort}` : ''}&size=${size}`;
  const j = await fetchJson<{ data?: any[] }>(url, MARKET_FETCH_TIMEOUT_MS);
  return (j?.data ?? [])
    .map((r) => ({
      code: String(r.code || '').toUpperCase(),
      netVal: num(r.netVal),
      buyVal: num(r.buyingVal), // tự doanh: field tên buyingVal/sellingVal (KHÁC foreigns: buyVal/sellVal)
      sellVal: num(r.sellingVal),
    }))
    .filter((r) => r.code);
}

// Ngày tự doanh mới nhất — field ngày của endpoint này là `date` (KHÔNG phải tradingDate như foreigns).
async function getPropLatestDate(): Promise<string> {
  const url = `${VND_FINFO}/proprietary_trading?q=floor:HOSE~type:STOCK&sort=date:desc&size=1`;
  const j = await fetchJson<{ data?: { date?: string }[] }>(url);
  const d = j?.data?.[0]?.date;
  return typeof d === 'string' && d.length >= 10 ? d.slice(0, 10) : '';
}

// Dòng tiền tự doanh cho MỘT kỳ (TẢI LƯỜI). `knownDate` để khỏi probe lại ngày mới nhất mỗi lần đổi kỳ.
export async function getProprietaryFlowForPeriod(
  periodKey: ForeignPeriodKey,
  knownDate?: string,
): Promise<{ date: string; period: ForeignPeriodData }> {
  const date = knownDate || (await getPropLatestDate());
  if (!date) throw new Error('no proprietary date');
  const sectorMap = await getSectorMap().catch(() => ({} as Record<string, string>));

  // Phiên gần nhất: 1 request, mỗi mã 1 dòng.
  if (periodKey === 'day') {
    const rows = await fetchPropRows(`date:${date}~floor:HOSE~type:STOCK`, 600, 'netVal:desc');
    const ticks = rows.map((r) => ({
      symbol: r.code,
      netVal: r.netVal,
      buyVal: r.buyVal,
      sellVal: r.sellVal,
    }));
    return { date, period: buildForeignPeriod(ticks, sectorMap) };
  }

  // Kỳ dài: lũy kế net theo mã trong [phiên đầu kỳ .. nay].
  const days = MARKET_PERIODS.find((p) => p.key === periodKey)?.days ?? 0;
  const start = await getSessionDate(minusDays(date, days)).catch(() => '');
  if (!start) return { date, period: { buy: [], sell: [], sectors: [] } };
  const rows = await fetchPropRows(`date:gte:${start}~floor:HOSE~type:STOCK`, FOREIGN_FETCH_SIZE);
  const m: Record<string, ForeignTick> = {};
  for (const r of rows) {
    const t = (m[r.code] ??= { symbol: r.code, netVal: 0, buyVal: 0, sellVal: 0 });
    t.netVal += r.netVal;
    t.buyVal += r.buyVal;
    t.sellVal += r.sellVal;
  }
  return { date, period: buildForeignPeriod(Object.values(m), sectorMap) };
}
