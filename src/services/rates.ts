// Tỷ giá (live, miễn phí), giá vàng (best-effort), và lãi suất (nhập tay từ config).
import { FxRate, GoldPrice, UsdVndSeries } from '../types';
import { FX_CURRENCIES, USDVND_RANGES, GOLD_RANGES, DEPOSIT_BANKS, OZ_TO_LUONG } from '../config';
import { fetchJson, fetchText } from './http';
import { loadFxCache, saveFxCache } from '../utils/storage';

// --- Tỷ giá: 2 nguồn miễn phí, không cần key ---
async function fxFromErApi(): Promise<Record<string, number>> {
  const j = await fetchJson<any>('https://open.er-api.com/v6/latest/USD');
  if (j?.result !== 'success' || !j.rates?.VND) throw new Error('er-api fail');
  return j.rates; // CODE -> số đơn vị / 1 USD
}

async function fxFromFawaz(): Promise<Record<string, number>> {
  const j = await fetchJson<any>(
    'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json',
  );
  const usd = j?.usd;
  if (!usd?.vnd) throw new Error('fawaz fail');
  const up: Record<string, number> = {};
  Object.keys(usd).forEach((k) => (up[k.toUpperCase()] = usd[k]));
  return up;
}

export async function getFxRates(): Promise<FxRate[]> {
  let rates: Record<string, number>;
  try {
    rates = await fxFromErApi();
  } catch {
    rates = await fxFromFawaz(); // nếu nguồn 1 lỗi
  }
  const vndPerUsd = rates.VND;
  return FX_CURRENCIES.filter((c) => rates[c.code]).map((c) => ({
    code: c.code,
    label: c.label,
    unit: c.unit,
    vnd: (vndPerUsd / rates[c.code]) * c.unit,
  }));
}

// --- Giá vàng: best-effort qua BTMC. Có bộ lọc hợp lý để tránh hiển thị sai. ---
// Nếu không lấy được, trả [] -> UI hiện link tới bảng giá SJC chính thức.
export async function getGold(): Promise<GoldPrice[]> {
  try {
    const j = await fetchJson<any>(
      'https://api.btmc.vn/api/BTMCAPI/getpricebtmc?key=3kd8ub1llcg9t45hnoh8hmn7t5kc2v',
    );
    const rows: any[] = j?.DataList?.Data || [];
    const out: GoldPrice[] = [];
    for (let i = 0; i < rows.length && out.length < 6; i++) {
      const r = rows[i];
      // các khoá có hậu tố theo số dòng, vd @n_1, @pb_1, @ps_1
      const idx = (prefix: string) =>
        Object.keys(r).find((k) => k.startsWith(prefix));
      const nKey = idx('@n_');
      const bKey = idx('@pb_');
      const sKey = idx('@ps_');
      if (!nKey || !sKey) continue;
      const name = String(r[nKey] || '').trim();
      const buy = bKey ? parseFloat(String(r[bKey] || '').replace(/[^\d.]/g, '')) : NaN;
      const sell = parseFloat(String(r[sKey] || '').replace(/[^\d.]/g, ''));
      const sane = (v: number) => isFinite(v) && v > 1_000_000 && v < 500_000_000;
      if (!name || !sane(sell)) continue;
      out.push({
        name,
        buy: sane(buy) ? buy : null,
        sell,
        unit: 'đ/lượng',
      });
    }
    return out;
  } catch {
    return [];
  }
}

// =============================================================
//  Tỷ giá USD/VND có LỊCH SỬ (live) — Fawaz currency-api qua jsDelivr.
//  Ghim theo ngày: .../currency-api@YYYY-MM-DD/v1/currencies/usd.json -> usd.vnd
//  Ngày quá khứ bất biến -> cache vào máy, chỉ fetch ngày còn thiếu.
// =============================================================

function fmtDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}
function addDays(d: Date, n: number): Date {
  const x = new Date(d.getTime());
  x.setDate(x.getDate() + n);
  return x;
}
function parseYmd(s: string): Date {
  const [y, m, dd] = s.split('-').map(Number);
  return new Date(y, m - 1, dd);
}

// Giá hiện tại của <code> theo VND: Fawaz @latest; riêng 'usd' có dự phòng open.er-api.
async function fxNow(code: string): Promise<number> {
  try {
    const j = await fetchJson<any>(
      `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/${code}.json`,
    );
    if (j?.[code]?.vnd) return j[code].vnd;
  } catch {
    // thử nguồn dự phòng
  }
  if (code === 'usd') {
    const j2 = await fetchJson<any>('https://open.er-api.com/v6/latest/USD');
    if (j2?.rates?.VND) return j2.rates.VND;
  }
  throw new Error(`no current ${code}/VND`);
}

// <code>/VND tại 1 ngày; 404/lỗi -> lùi tối đa 3 ngày (cuối tuần/nghỉ lễ).
async function fxOnDate(code: string, date: string): Promise<number | null> {
  for (let k = 0; k <= 3; k++) {
    const d = k === 0 ? date : fmtDate(addDays(parseYmd(date), -k));
    const urls = [
      `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${d}/v1/currencies/${code}.json`,
      `https://${d}.currency-api.pages.dev/v1/currencies/${code}.json`,
    ];
    for (const u of urls) {
      try {
        const j = await fetchJson<any>(u);
        if (j?.[code]?.vnd) return j[code].vnd;
      } catch {
        // thử URL/ngày khác
      }
    }
  }
  return null;
}

// Fetch các ngày còn thiếu (theo lô), ghi vào cache với key `${code}:${date}` (raw, chưa nhân mult).
async function fillFxCache(code: string, dates: string[], cache: Record<string, number>): Promise<void> {
  const missing = dates.filter((d) => cache[`${code}:${d}`] == null);
  const BATCH = 8;
  for (let i = 0; i < missing.length; i += BATCH) {
    const slice = missing.slice(i, i + BATCH);
    const vals = await Promise.all(slice.map((d) => fxOnDate(code, d)));
    slice.forEach((d, j) => {
      if (vals[j] != null) cache[`${code}:${d}`] = vals[j] as number;
    });
  }
}

// Chuỗi <code>/VND có lịch sử (đầu mỗi tháng) + % đổi tuần/tháng/năm. mult: nhân giá trị (vd oz->lượng).
async function buildFxVndSeries(code: string, months: number, mult = 1): Promise<UsdVndSeries> {
  const now = new Date();
  const asOf = now.getTime();

  let current = 0;
  try {
    current = (await fxNow(code)) * mult;
  } catch {
    return { current: 0, asOf, changeWeekPct: null, changeMonthPct: null, changeYearPct: null, monthly: [], error: true };
  }

  // Mốc đầu mỗi tháng (months tháng gần nhất) + mốc tuần/tháng/năm cho % đổi.
  const anchors: string[] = [];
  for (let i = months; i >= 1; i--) {
    anchors.push(fmtDate(new Date(now.getFullYear(), now.getMonth() - i, 1)));
  }
  const d7 = fmtDate(addDays(now, -7));
  const d30 = fmtDate(addDays(now, -30));
  const d365 = fmtDate(addDays(now, -365));

  const cache = await loadFxCache();
  try {
    await fillFxCache(code, [...anchors, d7, d30, d365], cache);
    await saveFxCache(cache);
  } catch {
    // mạng lỗi -> dùng cache hiện có (có thể rỗng)
  }

  const at = (d: string) => {
    const v = cache[`${code}:${d}`];
    return typeof v === 'number' ? v * mult : undefined;
  };
  const pct = (past?: number) => (past && past > 0 ? ((current - past) / past) * 100 : null);

  const monthly = anchors
    .map((d) => ({ date: d, value: at(d) }))
    .filter((p): p is { date: string; value: number } => typeof p.value === 'number');
  monthly.push({ date: fmtDate(now), value: current }); // điểm cuối = hiện tại

  return {
    current,
    asOf,
    changeWeekPct: pct(at(d7)),
    changeMonthPct: pct(at(d30)),
    changeYearPct: pct(at(d365)),
    monthly,
  };
}

export function getUsdVndSeries(rangeKey = '1y'): Promise<UsdVndSeries> {
  const range = USDVND_RANGES.find((r) => r.key === rangeKey) || USDVND_RANGES[1];
  return buildFxVndSeries('usd', range.months, 1);
}

// Vàng THẾ GIỚI (XAU/oz) quy đổi VND/lượng — cùng cơ chế ghim-ngày như USD/VND (lịch sử ~2 năm).
export function getGoldVndSeries(rangeKey = '1y'): Promise<UsdVndSeries> {
  const range = GOLD_RANGES.find((r) => r.key === rangeKey) || GOLD_RANGES[1];
  return buildFxVndSeries('xau', range.months, OZ_TO_LUONG);
}

// =============================================================
//  Lãi suất HUY ĐỘNG 12 tháng LIVE — bóc từ trang nội dung vietnambiz (server-render bảng).
//  vietnambiz.vn/lai-suat-ngan-hang-<slug>.html chứa "12 [Tt]háng ... X%". Best-effort, mỗi bank độc lập.
// =============================================================
export interface DepositRateLive {
  label: string;
  rate: number | null; // %/năm; null nếu không bóc được
}

async function fetchBankRate12(slug: string): Promise<number | null> {
  try {
    const html = await fetchText(`https://vietnambiz.vn/lai-suat-ngan-hang-${slug}.html`);
    const t = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const re = /12\s*[Tt]h[aá]ng[^0-9]{0,8}([0-9]+[.,][0-9]+)\s*%/g; // "12 tháng [%] 5.90%"
    const vals: number[] = [];
    let m: RegExpExecArray | null;
    while ((m = re.exec(t)) !== null) {
      const v = parseFloat(m[1].replace(',', '.'));
      if (isFinite(v)) vals.push(v);
    }
    // Né match nhiễu (vd 1 dòng "3,5%" của bảng phụ): ưu tiên giá trị trong dải hợp lý cho 12T hiện thời.
    const v = vals.find((x) => x >= 4 && x <= 10) ?? vals[0];
    return v != null && v > 1 && v < 12 ? Math.round(v * 100) / 100 : null;
  } catch {
    return null;
  }
}

// Lấy lãi suất 12T của từng ngân hàng trong DEPOSIT_BANKS (song song). Bank lỗi -> rate=null.
export async function getDepositRates(): Promise<DepositRateLive[]> {
  return Promise.all(
    DEPOSIT_BANKS.map(async (b) => ({ label: b.label, rate: await fetchBankRate12(b.slug) })),
  );
}

// Lãi suất là dữ liệu nhập tay -> lấy trực tiếp từ config trong màn hình.
export { POLICY_RATES, RATES_UPDATED, SOURCE_LINKS, RATE_HISTORY, DEPOSIT_BENCHMARK_LABEL } from '../config';
