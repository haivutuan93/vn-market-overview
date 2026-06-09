// Lợi suất trái phiếu chính phủ 10 năm LIVE — Việt Nam (investing.com, pairId 29379).
// Tải JSON OHLC theo NGÀY (~7-8 tháng, để THẤY cú nhảy trong ngày), TUẦN (~3 năm) và THÁNG (~10 năm).
// Màn hình tự cắt theo dải (1 ngày/1 tuần/2 tuần/1 tháng/3 tháng) -> đổi dải KHÔNG gọi mạng lại.
// ⚠️ pairId 29379 = VN10YT=RR (đối chiếu vn.investing.com). 23693 là trái phiếu ĐỨC — đừng nhầm.
import { YieldSeries } from '../types';
import { YIELD_SOURCES, OZ_TO_LUONG } from '../config';
import { fetchWithTimeout } from './http';

interface Point {
  date: string; // 'YYYY-MM-DD'
  value: number;
}

// ---- Tiện ích ngày (dùng UTC để tránh lệch ngày theo múi giờ) ----
function fmtUtc(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
    d.getUTCDate(),
  ).padStart(2, '0')}`;
}
function parseYmd(s: string): number {
  const [y, m, d] = s.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}
function monthsAgoYmd(n: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() - n);
  return fmtUtc(d.getTime());
}
function daysAgoYmd(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return fmtUtc(d.getTime());
}
function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

// % thay đổi TƯƠNG ĐỐI của `current` so với giá trị ~`daysAgo` ngày trước (điểm gần nhất <= mốc).
// vd 4,2% -> 4,5% = +7,14% (chứ KHÔNG phải +0,30 điểm). null nếu thiếu dữ liệu.
function relPctDaysAgo(points: Point[], current: number, daysAgo: number): number | null {
  const past = valueAsOf(points, parseYmd(daysAgoYmd(daysAgo)));
  if (past == null || past === 0) return null;
  return round2(((current - past) / past) * 100);
}

// Giá trị tại điểm gần nhất CÓ ngày <= mốc (giống rateAsOf ở signal.ts). null nếu chưa có điểm nào.
function valueAsOf(points: Point[], targetMs: number): number | null {
  let v: number | null = null;
  for (const p of points) {
    if (parseYmd(p.date) <= targetMs) v = p.value;
    else break;
  }
  return v;
}

// --- investing.com: OHLC. NGÀY (P1D,160 ~7-8 tháng, thấy cú nhảy) / TUẦN (P1W,160 ~3 năm) /
// THÁNG (P1M,120 ~10 năm). pointscount HỢP LỆ: 60/70/90/110/120/140/160.
// Lọc bỏ value <= 0/NaN (chặn dữ liệu lỗi như chuỗi tháng cũ của 1 số mã). ---
async function fetchInvesting(
  id: string,
  interval: 'P1D' | 'P1W' | 'P1M',
  pointscount: number,
): Promise<Point[]> {
  const url = `https://api.investing.com/api/financialdata/${id}/historical/chart/?interval=${interval}&pointscount=${pointscount}`;
  const res = await fetchWithTimeout(url, { headers: { 'domain-id': 'www' } });
  if (!res.ok) throw new Error(`investing HTTP ${res.status}`);
  const j: any = await res.json();
  const rows: any[] = j?.data || [];
  return rows
    .map((r) => ({ date: fmtUtc(r[0]), value: Number(r[4]) })) // r = [ts_ms, o, h, l, close, ...]
    .filter((p) => isFinite(p.value) && p.value > 0)
    .sort((a, b) => parseYmd(a.date) - parseYmd(b.date));
}

// Cắt chuỗi từ 1 mốc thời gian (ms) trở đi. Luôn đủ ≥2 điểm.
function sliceFromCutoff(
  points: { date: string; value: number }[],
  cutoffMs: number,
): { date: string; value: number }[] {
  if (points.length <= 2) return points;
  const idx = points.findIndex((p) => parseYmd(p.date) >= cutoffMs);
  if (idx === 0) return points; // tất cả đã trong dải -> giữ nguyên
  // Dải nằm SAU điểm cuối cùng (chuỗi thưa/cũ, vd dải "1 tháng" trên chuỗi THEO THÁNG mà điểm cuối
  // đã hơn 1 tháng) -> trả 2 điểm gần nhất thay vì cả chuỗi (nếu không sẽ hiện nhầm toàn bộ lịch sử).
  if (idx < 0) return points.slice(-2);
  // Kèm 1 điểm ngay TRƯỚC mốc để đường phủ đúng MỨC ở mép trái dải (quan trọng với chuỗi
  // thưa/bậc thang như lãi suất: nếu chỉ lọc >= mốc sẽ cắt mất giai đoạn ngay trước, nhìn sai).
  return points.slice(idx - 1);
}

// Cắt chuỗi theo số THÁNG lùi (vẽ biểu đồ theo dải). Hàm thuần — dùng ở màn hình.
export function sliceSeries(
  points: { date: string; value: number }[],
  months: number,
): { date: string; value: number }[] {
  return sliceFromCutoff(points, parseYmd(monthsAgoYmd(months)));
}

// Cắt chuỗi theo số NGÀY lùi (cho dải ngắn của lợi suất: 1 ngày/1 tuần/2 tuần/1 tháng/3 tháng).
export function sliceSeriesDays(
  points: { date: string; value: number }[],
  days: number,
): { date: string; value: number }[] {
  return sliceFromCutoff(points, parseYmd(daysAgoYmd(days)));
}

// % thay đổi của chuỗi ĐÃ CẮT theo dải đang xem (điểm ĐẦU → điểm CUỐI). Cho phép hiện %tăng/giảm
// KHỚP đúng khoảng thời gian người dùng chọn (vd chọn "3 tháng" → % của đúng 3 tháng đó), luôn nhất
// quán với đường biểu đồ. Tỷ lệ nên KHÔNG phụ thuộc đơn vị (chia 1e6 cho vàng không ảnh hưởng).
// null nếu < 2 điểm hoặc điểm đầu = 0/không hợp lệ.
export function rangeChangePct(points: { value: number }[]): number | null {
  if (!points || points.length < 2) return null;
  const first = points[0].value;
  const last = points[points.length - 1].value;
  if (!isFinite(first) || first === 0) return null;
  return ((last - first) / first) * 100;
}

// Quy đổi chuỗi vàng thế giới (XAU, USD/oz) sang VND/lượng: nhân tỷ giá USD/VND tại TỪNG mốc (as-of
// điểm gần nhất <= ngày) rồi đổi oz->lượng. Hai chuỗi cùng nguồn investing nên mốc tuần/tháng trùng
// ngày -> căn khớp tuyệt đối. Hàm thuần, dùng ở màn hình để dựng biểu đồ vàng lịch sử dài.
export function goldUsdToVnd(
  goldUsd: { date: string; value: number }[],
  usdVnd: { date: string; value: number }[],
): { date: string; value: number }[] {
  if (!goldUsd?.length || !usdVnd?.length) return [];
  const out: { date: string; value: number }[] = [];
  for (const g of goldUsd) {
    const rate = valueAsOf(usdVnd, parseYmd(g.date));
    if (rate != null && rate > 0) out.push({ date: g.date, value: g.value * rate * OZ_TO_LUONG });
  }
  return out;
}

function emptySeries(key: string, label: string): YieldSeries {
  return {
    key,
    label,
    current: null,
    asOf: Date.now(),
    change1y: null,
    pctDay: null,
    pctWeek: null,
    pctMonth: null,
    dailyPoints: [],
    points: [],
    monthlyPoints: [],
    error: true,
  };
}

// --- FRED (Federal Reserve, St. Louis) CSV: chuỗi theo THÁNG (vd FEDFUNDS ~70 năm). Không cần key.
// Trả page chặn bot (HTML) khi id sai/bị chặn -> ném lỗi để rơi về cache/empty. value=0 hợp lệ (Fed ~0%).
async function fetchFred(id: string): Promise<Point[]> {
  const res = await fetchWithTimeout(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}`);
  if (!res.ok) throw new Error(`FRED HTTP ${res.status}`);
  const txt = await res.text();
  if (/<html|<!doctype|<script/i.test(txt)) throw new Error('FRED blocked (html)');
  const out: Point[] = [];
  for (const line of txt.split('\n')) {
    const [d, v] = line.split(',');
    if (!d || v == null) continue;
    const date = d.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue; // bỏ dòng tiêu đề
    const value = Number(v.trim()); // '.' (thiếu) -> NaN -> bỏ
    if (isFinite(value) && value >= 0) out.push({ date, value });
  }
  return out.sort((a, b) => parseYmd(a.date) - parseYmd(b.date));
}

// Dựng YieldSeries từ FRED (chuỗi tháng): dùng làm cả points & monthlyPoints; dailyPoints rỗng.
async function buildFredSeries(
  key: string,
  label: string,
  id: string,
): Promise<YieldSeries> {
  const monthly = await fetchFred(id);
  if (monthly.length < 2) throw new Error('FRED too few points');
  const current = monthly[monthly.length - 1].value;
  const past1y = valueAsOf(monthly, parseYmd(monthsAgoYmd(12)));
  return {
    key,
    label,
    current,
    asOf: Date.now(),
    change1y: past1y == null ? null : round2(current - past1y),
    pctDay: null,
    pctWeek: null,
    pctMonth: relPctDaysAgo(monthly, current, 30),
    dailyPoints: [],
    points: monthly,
    monthlyPoints: monthly,
  };
}

// Lấy 1 chuỗi lợi suất (current + deltas điểm %). `cached` là dự phòng khi mạng/nguồn lỗi.
// KHÔNG tự ghi cache (tránh đua ghi khi gọi song song) — useDashboard gộp & ghi 1 lần.
export async function getYieldSeries(
  key: string,
  cached?: YieldSeries | null,
): Promise<YieldSeries> {
  const src = YIELD_SOURCES.find((s) => s.key === key);
  if (!src) return emptySeries(key, key);

  try {
    if (src.source === 'fred') return await buildFredSeries(src.key, src.label, src.id);
    // investing.com (mặc định): NGÀY (~7-8 tháng) + TUẦN (~3 năm, tính change1y) + THÁNG (~10 năm).
    const [dailyPoints, points, monthlyPoints] = await Promise.all([
      fetchInvesting(src.id, 'P1D', 160).catch(() => [] as Point[]),
      fetchInvesting(src.id, 'P1W', 160),
      fetchInvesting(src.id, 'P1M', 120).catch(() => [] as Point[]),
    ]);
    if (points.length < 2) throw new Error('too few points');

    // % TƯƠNG ĐỐI cửa sổ ngắn tính từ chuỗi NGÀY (chính xác cho ngày/tuần); thiếu thì dùng tuần.
    const pctSrc = dailyPoints.length >= 2 ? dailyPoints : points;
    // `current` lấy từ nguồn MỚI NHẤT (ngày nếu có) để khớp với pctDay/pctWeek.
    const current = pctSrc[pctSrc.length - 1].value;
    // change1y (điểm %) tính từ chuỗi TUẦN (đủ dài ~3 năm) — dành cho TÍN HIỆU, không hiển thị.
    const past1y = valueAsOf(points, parseYmd(monthsAgoYmd(12)));

    return {
      key,
      label: src.label,
      current,
      asOf: Date.now(),
      change1y: past1y == null ? null : round2(current - past1y),
      pctDay: relPctDaysAgo(pctSrc, current, 1),
      pctWeek: relPctDaysAgo(pctSrc, current, 7),
      pctMonth: relPctDaysAgo(pctSrc, current, 30),
      dailyPoints,
      points,
      monthlyPoints,
    };
  } catch {
    return cached ?? emptySeries(key, src.label);
  }
}
