// Tín hiệu vĩ mô "Giữ tiền ↔ Đầu tư" + sinh prompt cho AI. Hàm THUẦN (dễ kiểm thử).
// Quy ước điểm thành phần ∈ [-1, 1]: +1 = thiên về ĐẦU TƯ, -1 = thiên về GIỮ/RÚT tiền.
import { MacroSignal, RatePoint, UsdVndSeries, SignalComponent } from '../types';
import { SIGNAL } from '../config';
import { formatNum, formatPct } from '../utils/format';

const clamp = (v: number, lo = -1, hi = 1) => Math.max(lo, Math.min(hi, v));

function parseYmd(s: string): number {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
}

// Giá trị lãi suất tại 1 thời điểm = điểm gần nhất CÓ ngày <= target.
export function rateAsOf(points: RatePoint[], target: Date): number | null {
  const t = target.getTime();
  let val: number | null = null;
  for (const p of points) {
    if (parseYmd(p.date) <= t) val = p.value;
    else break;
  }
  return val;
}
export function rateLatest(points: RatePoint[]): number | null {
  return points.length ? points[points.length - 1].value : null;
}

export interface SignalInput {
  usdVnd: UsdVndSeries | null;
  vn10y: number | null; // lợi suất TPCP VN 10 năm hiện tại (%/năm)
  vn10yChange1y: number | null; // Δ điểm % so ~1 năm trước (tăng = +, bất lợi đầu tư)
  deposit12m: number | null; // lãi suất huy động 12T hiện tại (%/năm) — cho lãi suất thực
  cpi: number | null; // CPI/lạm phát so cùng kỳ (%/năm) — cho lãi suất thực
  indexHistory: number[]; // closes gần nhất của VN-Index
  indexChangePct: number; // % hôm nay (dự phòng nếu thiếu history)
}

export function computeSignal(inp: SignalInput): MacroSignal {
  const w = SIGNAL.weights;

  // 1) TRỤ CỘT — Lợi suất TPCP VN 10 năm: THẤP -> tiền rẻ, định giá tài sản cao -> ĐẦU TƯ (+);
  //    CAO -> tiền mặt/trái phiếu hấp dẫn -> GIỮ (-). Cộng xu hướng 1 năm (tăng = bất lợi).
  let vnScore = 0;
  let vnRaw = '—';
  if (inp.vn10y != null) {
    const level = clamp(
      1 - (2 * (inp.vn10y - SIGNAL.vn10yLow)) / (SIGNAL.vn10yHigh - SIGNAL.vn10yLow),
    );
    let trendAdj = 0;
    let trendTxt = '';
    if (inp.vn10yChange1y != null) {
      trendAdj = clamp(-inp.vn10yChange1y / SIGNAL.vn10yTrendPP, -0.3, 0.3); // tăng = bất lợi
      trendTxt =
        Math.abs(inp.vn10yChange1y) < 0.05
          ? ' · đi ngang'
          : inp.vn10yChange1y > 0
          ? ` · ↑${formatNum(inp.vn10yChange1y, 2)}đ/năm`
          : ` · ↓${formatNum(-inp.vn10yChange1y, 2)}đ/năm`;
    }
    vnScore = clamp(level + trendAdj);
    vnRaw = `${formatNum(inp.vn10y, 2)}%/năm${trendTxt}`;
  }
  const vn10y: SignalComponent = {
    key: 'vn10y',
    label: 'Lợi suất TPCP VN 10 năm',
    raw: vnRaw,
    score: vnScore,
    weight: w.vn10y,
  };

  // 1b) LÃI SUẤT THỰC = lãi gửi 12T − CPI. Dương CAO (gửi tiền lời thật so lạm phát) -> GIỮ tiền (−);
  //     ÂM (lạm phát ăn mòn tiền gửi) -> nắm tài sản thực/cổ phiếu hơn -> ĐẦU TƯ (+).
  let realScore = 0;
  let realRaw = '—';
  if (inp.deposit12m != null && inp.cpi != null) {
    const realYield = inp.deposit12m - inp.cpi; // điểm %/năm
    realScore = clamp(-realYield / SIGNAL.realRatePP);
    realRaw = `lãi thực ${realYield > 0 ? '+' : ''}${formatNum(realYield, 1)}đ/năm (gửi ${formatNum(
      inp.deposit12m,
      1,
    )}% − CPI ${formatNum(inp.cpi, 1)}%)`;
  }
  const realRate: SignalComponent = {
    key: 'realRate',
    label: 'Lãi suất thực (gửi − CPI)',
    raw: realRaw,
    score: realScore,
    weight: w.realRate,
  };

  // 2) Đà VN-Index: tăng -> điểm dương.
  let momPct = inp.indexChangePct;
  if (inp.indexHistory && inp.indexHistory.length >= 2) {
    const f = inp.indexHistory[0];
    const l = inp.indexHistory[inp.indexHistory.length - 1];
    if (f > 0) momPct = ((l - f) / f) * 100;
  }
  const momScore = clamp(momPct / SIGNAL.momentumPct);
  const momentum: SignalComponent = {
    key: 'momentum',
    label: 'Đà VN-Index',
    raw: `${formatPct(momPct)} (cửa sổ gần)`,
    score: momScore,
    weight: w.momentum,
  };

  // 3) Tỷ giá: USD/VND tăng (VND yếu) -> bất lợi đầu tư (điểm âm).
  const m = inp.usdVnd?.changeMonthPct ?? null;
  const fxScore = m == null ? 0 : clamp(-m / SIGNAL.fxMonthlyPct);
  const fx: SignalComponent = {
    key: 'fx',
    label: 'Tỷ giá USD/VND (tháng)',
    raw: m == null ? '—' : `${formatPct(m)}/tháng${m > 0 ? ' · VND yếu đi' : m < 0 ? ' · VND mạnh lên' : ''}`,
    score: fxScore,
    weight: w.fx,
  };

  const components = [vn10y, realRate, momentum, fx];
  const weighted = components.reduce((s, c) => s + c.score * c.weight, 0); // ∈ [-1,1]
  const score = Math.round((weighted + 1) * 50); // -> 0..100
  const verdict =
    score < 40
      ? 'Thiên về phòng thủ (giữ/rút tiền)'
      : score > 60
      ? 'Thiên về đầu tư'
      : 'Trung lập — quan sát';

  return { score, verdict, components };
}

// ---- Prompt cho AI (copy & dán sang ChatGPT/Claude) ----
export interface PromptInput {
  usdVnd: UsdVndSeries | null;
  policyRefi: number | null;
  deposit12m: number | null;
  deposit12mLabel: string;
  rateTrendNote: string;
  cpi?: number | null; // CPI/lạm phát so cùng kỳ (%/năm)
  fed?: number | null; // lãi suất điều hành FED (%/năm)
  vn10y?: number | null; // lợi suất TPCP VN 10 năm (%/năm)
  index?: { name: string; price: number; changePct: number } | null;
  gold?: { name: string; sell: number | null } | null;
  signal: MacroSignal;
}

function todayDdMmYyyy(): string {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

export function buildAiPrompt(p: PromptInput): string {
  const fx = p.usdVnd;
  const L: string[] = [];
  L.push(`Tôi là nhà đầu tư cá nhân ở Việt Nam. Số liệu vĩ mô hiện tại (ngày ${todayDdMmYyyy()}):`);
  L.push('');
  if (fx && !fx.error) {
    const w = fx.changeWeekPct == null ? '—' : formatPct(fx.changeWeekPct);
    const mo = fx.changeMonthPct == null ? '—' : formatPct(fx.changeMonthPct);
    const y = fx.changeYearPct == null ? '—' : formatPct(fx.changeYearPct);
    L.push(`• Tỷ giá USD/VND: ${formatNum(fx.current, 0)} đồng (tuần ${w}, tháng ${mo}, năm ${y}).`);
  }
  if (p.policyRefi != null) L.push(`• Lãi suất điều hành (tái cấp vốn): ${formatNum(p.policyRefi, 2)}%/năm.`);
  if (p.deposit12m != null)
    L.push(`• ${p.deposit12mLabel}: ${formatNum(p.deposit12m, 1)}%/năm (${p.rateTrendNote}).`);
  if (p.cpi != null) {
    L.push(`• CPI (lạm phát) so cùng kỳ: ${formatNum(p.cpi, 1)}%/năm.`);
    if (p.deposit12m != null)
      L.push(`  (Lãi suất thực gửi 12T − CPI: ${formatNum(p.deposit12m - p.cpi, 1)} điểm %/năm.)`);
  }
  if (p.fed != null) L.push(`• Lãi suất điều hành FED: ${formatNum(p.fed, 2)}%/năm.`);
  if (p.vn10y != null) L.push(`• Lợi suất TPCP Việt Nam 10 năm: ${formatNum(p.vn10y, 2)}%/năm.`);
  if (p.index) L.push(`• ${p.index.name}: ${formatNum(p.index.price, 2)} điểm (${formatPct(p.index.changePct)} hôm nay).`);
  if (p.gold && p.gold.sell) L.push(`• Vàng ${p.gold.name}: ${formatNum(p.gold.sell, 0)} đ/lượng (bán ra).`);
  L.push('');
  L.push(`• Tín hiệu tham khảo của tôi (0 = giữ tiền mặt, 100 = đầu tư): ${p.signal.score}/100 — ${p.signal.verdict}.`);
  L.push(`  Thành phần: ${p.signal.components.map((c) => `${c.label} ${c.raw}`).join('; ')}.`);
  L.push('');
  L.push(
    'Câu hỏi: Trong 1–3 tháng tới tôi nên thiên về (a) nắm giữ tiền mặt/gửi tiết kiệm hay ' +
      '(b) giải ngân vào cổ phiếu/bất động sản? Hãy phân tích ưu/nhược, rủi ro chính, mức phân bổ ' +
      'gợi ý theo từng kịch bản, và các chỉ báo cần theo dõi. Lập luận ngắn gọn, rõ ràng.',
  );
  return L.join('\n');
}
