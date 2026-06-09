// Màn Lãi suất & Vĩ mô (tập trung nhà đầu tư cá nhân) — tất cả có BIỂU ĐỒ + dải thời gian:
//  • Lợi suất TPCP VN 10 năm (LIVE, investing.com) — QUAN TRỌNG NHẤT, trên cùng.
//  • Giá vàng thế giới quy đổi VND/lượng — NGAY DƯỚI TPCP. Giá & %đổi: currency-api; biểu đồ dài
//    (6T → Tất cả ~10 năm): investing.com XAU/USD × USD/VND quy đổi.
//  • Tỷ giá USD/VND (LIVE) — biểu đồ + đổi tuần/tháng/năm.
//  • Huy động 12T LIVE từng ngân hàng (vietnambiz) — số live + biểu đồ xu hướng (tự tích luỹ theo ngày).
//  • Tín hiệu Giữ tiền ↔ Đầu tư + prompt AI.
// Bề ngang biểu đồ co theo màn hình (useContentWidth) -> hiển thị đúng trên máy gập (gập/mở).
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Linking } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { Dashboard } from '../hooks/useDashboard';
import { UsdVndSeries } from '../types';
import { colors, spacing, radius, Palette, useThemedStyles, useContentWidth } from '../theme';
import { formatNum, formatPct } from '../utils/format';
import {
  DEPOSIT_BENCHMARK_LABEL,
  RATES_UPDATED,
  SOURCE_LINKS,
  USDVND_RANGES,
  RATE_RANGES,
  GOLD_RANGES,
  CPI_HISTORY,
  CPI_UPDATED,
  CPI_RANGES,
  FED_RANGES,
  FED_RATE_FALLBACK,
} from '../config';
import { computeSignal, buildAiPrompt, rateAsOf, rateLatest } from '../services/signal';
import { sliceSeries, goldUsdToVnd, rangeChangePct } from '../services/yields';
import { Card, SectionHeader, Loading, SegmentedTabs, LiveTag } from '../components/common';
import TrendChart from '../components/TrendChart';
import SeriesCard, { SeriesDelta, caretOf, rangeDeltaOf } from '../components/SeriesCard';
import Vn10yCard, { yieldColor } from '../components/Vn10yCard';
import SignalMeter from '../components/SignalMeter';

const monthsOf = (key: string, ranges: { key: string; months: number }[]) =>
  ranges.find((r) => r.key === key)?.months ?? 12;
const labelOf = (key: string, ranges: { key: string; label: string }[]) =>
  ranges.find((r) => r.key === key)?.label ?? '';

// ----- Delta cho tỷ giá: USD tăng = VND yếu -> tô đỏ; VND mạnh -> xanh. -----
const fxColor = (pct: number | null) =>
  pct == null ? colors.textFaint : pct > 0 ? colors.down : pct < 0 ? colors.up : colors.flat;

function fxDeltas(fx: UsdVndSeries): SeriesDelta[] {
  return [
    { label: 'Tuần', pct: fx.changeWeekPct },
    { label: 'Tháng', pct: fx.changeMonthPct },
    { label: 'Năm', pct: fx.changeYearPct },
  ].map((d) => ({
    label: d.label,
    text: d.pct == null ? '—' : formatPct(d.pct),
    color: fxColor(d.pct),
    icon: caretOf(d.pct),
  }));
}

// ----- Delta cho vàng (giá): tăng -> xanh (lãi nếu giữ vàng), giảm -> đỏ. -----
const goldColor = (pct: number | null) =>
  pct == null ? colors.textFaint : pct > 0 ? colors.up : pct < 0 ? colors.down : colors.flat;

function goldDeltas(g: UsdVndSeries): SeriesDelta[] {
  return [
    { label: 'Tuần', pct: g.changeWeekPct },
    { label: 'Tháng', pct: g.changeMonthPct },
    { label: 'Năm', pct: g.changeYearPct },
  ].map((d) => ({
    label: d.label,
    text: d.pct == null ? '—' : formatPct(d.pct),
    color: goldColor(d.pct),
    icon: caretOf(d.pct),
  }));
}

const FORMULA_TEXT =
  'Điểm = (Σ (điểm thành phần × trọng số) + 1) × 50, quy về thang 0–100.\n' +
  'Mỗi thành phần ∈ [−1, +1]: +1 nghiêng ĐẦU TƯ, −1 nghiêng GIỮ/RÚT tiền.\n' +
  '• Lợi suất TPCP VN 10 năm (trụ cột, 45%): THẤP/GIẢM → tiền rẻ, định giá tài sản cao → điểm dương; CAO/TĂNG → điểm âm.\n' +
  '• Lãi suất thực = gửi 12T − CPI (20%): ÂM (lạm phát > lãi gửi, tiền mất giá) → điểm dương; DƯƠNG CAO (gửi lời thật) → điểm âm.\n' +
  '• Đà VN-Index (20%): tăng trong cửa sổ gần → điểm dương.\n' +
  '• Tỷ giá USD/VND (15%): tăng (VND yếu) → điểm âm.\n' +
  'Kết luận: <40 phòng thủ · 40–60 trung lập · >60 đầu tư.';

export default function RatesScreen({ d }: { d: Dashboard }) {
  const [range, setRange] = useState('1y'); // dải USD/VND (refetch theo dải)
  const [depRange, setDepRange] = useState('3y'); // dải xu hướng huy động (cắt client)
  const [fedRange, setFedRange] = useState('3y'); // dải lãi suất FED (cắt client)
  const [cpiRange, setCpiRange] = useState('3y'); // dải CPI (cắt client)
  const [goldRange, setGoldRange] = useState('1y'); // dải vàng (refetch theo dải)
  const [copied, setCopied] = useState(false);
  const [showFormula, setShowFormula] = useState(false);
  const styles = useThemedStyles(makeStyles);
  // Bề ngang biểu đồ = bề ngang nội dung THỰC TẾ (co theo màn gập/mở qua useWindowDimensions) trừ padding Card.
  const chartW = useContentWidth() - 2 * spacing.md;

  // Lazy-load khi mở tab (cache theo phiên trong useDashboard).
  useEffect(() => {
    d.loadUsdVnd();
    d.loadGoldVnd();
    d.loadDeposits();
    d.loadYields();
  }, [d.loadUsdVnd, d.loadGoldVnd, d.loadDeposits, d.loadYields]);

  const onRange = (key: string) => setRange(key); // đổi dải = cắt client từ chuỗi investing (không gọi mạng)

  const fx = d.usdVnd;
  const gv = d.goldVnd;
  const vn = d.yields['vn10y'] ?? null;
  const usd = d.yields['usdvnd'] ?? null; // chuỗi investing 2214 -> biểu đồ USD/VND lịch sử dài
  const fed = d.yields['fed'] ?? null; // lãi suất FED (FRED, theo tháng)

  // Mốc thời gian cho ghi chú "so năm trước" của huy động.
  const now = new Date();
  const yearAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
  // Huy động 12T: CHỈ dùng dữ liệu LIVE (số bank đầu tiên lấy được) — không còn fallback nhập tay.
  const liveDep = d.depositRates.find((b) => b.rate != null)?.rate ?? null;
  const dep = liveDep;
  // "So năm trước" lấy từ lịch sử TỰ TÍCH LUỸ (dữ liệu thật) — null cho tới khi đủ ~1 năm.
  const depYearAgo = rateAsOf(d.depoSeries, yearAgo);
  // CPI/lạm phát hiện tại (nhập tay) — cho biểu đồ + tính lãi suất thực trong tín hiệu.
  const cpi = rateLatest(CPI_HISTORY);

  // VN-Index cho đà + prompt.
  const idx =
    d.indices.find((q) => q.symbol === 'VNINDEX' && !q.error) || d.indices.find((q) => !q.error);

  const depTrendNote =
    dep == null
      ? '—'
      : depYearAgo == null
      ? 'chưa có dữ liệu năm trước'
      : Math.abs(dep - depYearAgo) < 0.05
      ? 'đi ngang so với năm trước'
      : dep - depYearAgo > 0
      ? `tăng ${formatNum(dep - depYearAgo, 1)}đ so năm trước`
      : `giảm ${formatNum(depYearAgo - dep, 1)}đ so năm trước`;

  const signal = computeSignal({
    usdVnd: fx,
    vn10y: vn?.current ?? null,
    vn10yChange1y: vn?.change1y ?? null,
    deposit12m: dep,
    cpi,
    indexHistory: idx?.history ?? [],
    indexChangePct: idx?.changePct ?? 0,
  });

  const topGold = d.gold[0];
  const prompt = buildAiPrompt({
    usdVnd: fx,
    policyRefi: null,
    deposit12m: dep,
    deposit12mLabel: DEPOSIT_BENCHMARK_LABEL,
    rateTrendNote: depTrendNote,
    cpi,
    fed: fed?.current ?? null,
    vn10y: vn?.current ?? null,
    index: idx ? { name: idx.name || idx.symbol, price: idx.price, changePct: idx.changePct } : null,
    gold: topGold ? { name: topGold.name, sell: topGold.sell } : null,
    signal,
  });

  const copy = async () => {
    await Clipboard.setStringAsync(prompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (d.coreStatus === 'loading' && d.indices.length === 0 && !fx) return <Loading />;

  // Xu hướng huy động 12T: CHỈ dữ liệu THẬT tự tích luỹ theo ngày (depoSeries) — không nền nhập tay.
  const depChartPoints = sliceSeries(d.depoSeries, monthsOf(depRange, RATE_RANGES));
  // USD/VND: biểu đồ từ investing 2214 (tuần ≤3 năm, tháng cho 5N/Tất cả); giá/%đổi vẫn từ currency-api.
  const usdMonths = monthsOf(range, USDVND_RANGES);
  const usdChartPoints = sliceSeries(
    usdMonths > 36 ? usd?.monthlyPoints ?? [] : usd?.points ?? [],
    usdMonths,
  );
  // Biểu đồ vàng (VND/lượng) từ investing: XAU/USD × USD/VND quy đổi, rồi cắt theo dải. Dải ≤3 năm
  // dùng chuỗi TUẦN (mịn), 5N/Tất cả dùng THÁNG (~10 năm). Hiển thị theo TRIỆU đồng/lượng cho gọn.
  const goldUsdY = d.yields['gold'] ?? null;
  const goldMonths = monthsOf(goldRange, GOLD_RANGES);
  const goldVndPoints = goldUsdToVnd(
    goldMonths > 36 ? goldUsdY?.monthlyPoints ?? [] : goldUsdY?.points ?? [],
    goldMonths > 36 ? usd?.monthlyPoints ?? [] : usd?.points ?? [],
  );
  const goldChartPoints = sliceSeries(goldVndPoints, goldMonths).map((p) => ({
    date: p.date,
    value: p.value / 1e6,
  }));

  // %đổi KHỚP đúng DẢI đang chọn cho vàng & tỷ giá (điểm đầu→cuối chuỗi đã cắt) — hiện ngay trên biểu đồ.
  const goldRangeDelta =
    goldChartPoints.length >= 2
      ? rangeDeltaOf(rangeChangePct(goldChartPoints), labelOf(goldRange, GOLD_RANGES), goldColor)
      : null;
  const usdRangeDelta =
    usdChartPoints.length >= 2
      ? rangeDeltaOf(rangeChangePct(usdChartPoints), labelOf(range, USDVND_RANGES), fxColor)
      : null;

  // Lãi suất FED (FRED, theo tháng) — cắt theo dải FED_RANGES.
  const fedChartPoints = sliceSeries(
    fed?.monthlyPoints?.length ? fed.monthlyPoints : fed?.points ?? [],
    monthsOf(fedRange, FED_RANGES),
  );
  const fedRangeDelta =
    fedChartPoints.length >= 2
      ? rangeDeltaOf(rangeChangePct(fedChartPoints), labelOf(fedRange, FED_RANGES), yieldColor)
      : null;
  const fedDeltas: SeriesDelta[] =
    fed && !fed.error && fed.change1y != null
      ? [
          {
            label: 'So 1 năm',
            text: `${fed.change1y > 0 ? '+' : ''}${formatNum(fed.change1y, 2)}đ`,
            color: yieldColor(fed.change1y),
            icon: caretOf(fed.change1y),
          },
        ]
      : [];

  // CPI/lạm phát (nhập tay) — cắt theo dải CPI_RANGES (có mốc ngắn 1–6 tháng).
  const cpiChartPoints = sliceSeries(CPI_HISTORY, monthsOf(cpiRange, CPI_RANGES));

  return (
    <View>
      {/* ───── LỢI SUẤT TPCP VIỆT NAM 10 NĂM (LIVE) — quan trọng nhất (thẻ DÙNG CHUNG với Tổng quan) ───── */}
      <Vn10yCard d={d} />

      {/* ───── GIÁ VÀNG (THẾ GIỚI, QUY ĐỔI VND) — đặt ngay dưới TPCP 10 năm ───── */}
      <SectionHeader title="Giá vàng (thế giới, quy đổi)" right={<LiveTag />} />
      <SeriesCard
        bigValue={gv && !gv.error ? formatNum(gv.current / 1e6, 1) : '—'}
        bigUnit="triệu đ / lượng"
        asOf={gv && !gv.error ? gv.asOf : undefined}
        deltas={gv && !gv.error ? goldDeltas(gv) : []}
        rangeDelta={goldRangeDelta}
        ranges={GOLD_RANGES}
        activeRange={goldRange}
        onRange={setGoldRange}
        chartPoints={goldChartPoints}
        chartWidth={chartW}
        chartColor={colors.flat}
        chartDecimals={1}
        status={d.yieldStatus['gold'] ?? 'loading'}
        loadingText="Đang tải giá vàng…"
        emptyText="Chưa lấy được giá vàng. Kéo xuống để thử lại."
        footnote="Vàng thế giới (XAU) quy đổi VND/lượng — KHÁC giá SJC (SJC có chênh/premium). Giá & %đổi: currency-api (daily); biểu đồ dài: investing.com (XAU/USD × USD/VND)."
      />

      {/* ───── TỶ GIÁ USD/VND (LIVE) ───── */}
      <SectionHeader title="Tỷ giá USD/VND" right={<LiveTag />} />
      <SeriesCard
        bigValue={fx && !fx.error ? formatNum(fx.current, 0) : '—'}
        bigUnit="đ / USD"
        asOf={fx && !fx.error ? fx.asOf : undefined}
        deltas={fx && !fx.error ? fxDeltas(fx) : []}
        rangeDelta={usdRangeDelta}
        ranges={USDVND_RANGES}
        activeRange={range}
        onRange={onRange}
        chartPoints={usdChartPoints}
        chartWidth={chartW}
        chartColor={colors.accent}
        chartDecimals={0}
        status={d.yieldStatus['usdvnd'] ?? d.usdStatus}
        loadingText="Đang tải tỷ giá…"
        emptyText="Chưa lấy được tỷ giá. Kéo xuống để thử lại."
        footnote="USD tăng = VND yếu đi. Giá & %đổi: currency-api (daily); biểu đồ dài: investing.com."
      />

      {/* ───── HUY ĐỘNG 12 THÁNG — xu hướng (biểu đồ) + LIVE từng ngân hàng (không tính gộp) ───── */}
      <SectionHeader title="Huy động 12 tháng (%/năm)" right={<LiveTag />} />
      <Card style={{ padding: 0 }}>
        <View style={styles.ratesChartBox}>
          <SegmentedTabs tabs={RATE_RANGES} active={depRange} onChange={setDepRange} />
          {depChartPoints.length >= 2 ? (
            <View style={{ marginTop: spacing.sm }}>
              <TrendChart points={depChartPoints} width={chartW} color={colors.warn} decimals={1} />
            </View>
          ) : (
            <Text style={styles.note}>
              Đang tích luỹ dữ liệu thật theo ngày — biểu đồ xu hướng sẽ rõ dần sau vài lần mở app.
            </Text>
          )}
          <Text style={styles.note}>Xu hướng huy động 12T (Big4) — 100% dữ liệu thật, tự lưu mỗi lần mở app.</Text>
        </View>
        {d.depositRates.length === 0 ? (
          <Text style={[styles.note, { paddingHorizontal: spacing.md, paddingVertical: spacing.md }]}>
            {d.depositStatus === 'loading' ? 'Đang tải lãi suất huy động…' : 'Chưa lấy được lãi suất huy động.'}
          </Text>
        ) : (
          d.depositRates.map((b) => (
            <View key={b.label} style={styles.miniRow}>
              <Text style={styles.bankLab}>{b.label}</Text>
              <Text style={styles.bankVal}>{b.rate == null ? '—' : `${formatNum(b.rate, 1)}%`}</Text>
            </View>
          ))
        )}
      </Card>
      <Text style={styles.note}>Gửi tại quầy, kỳ hạn 12 tháng. Nguồn: vietnambiz (cập nhật theo ngày).</Text>

      {/* ───── LÃI SUẤT FED (LIVE) — ngay dưới Huy động 12 tháng ───── */}
      <SectionHeader title="Lãi suất FED (Fed Funds)" right={<LiveTag />} />
      <SeriesCard
        bigValue={formatNum(fed?.current ?? FED_RATE_FALLBACK, 2)}
        bigUnit="%/năm"
        asOf={fed && !fed.error ? fed.asOf : undefined}
        deltas={fedDeltas}
        rangeDelta={fed && !fed.error ? fedRangeDelta : null}
        ranges={FED_RANGES}
        activeRange={fedRange}
        onRange={setFedRange}
        chartPoints={fedChartPoints}
        chartWidth={chartW}
        chartColor={colors.accent}
        chartDecimals={2}
        status={d.yieldStatus['fed'] ?? 'loading'}
        loadingText="Đang tải lãi suất FED…"
        emptyText="Chưa lấy được lãi suất FED (FRED có thể chặn) — hiện số dự phòng."
        footnote="Lãi suất điều hành của Mỹ (Effective Federal Funds Rate). Nguồn: FRED (theo tháng). FED cao/tăng thường gây áp lực lên tỷ giá USD/VND và dòng vốn vào thị trường mới nổi."
      />

      {/* ───── LẠM PHÁT (CPI) ───── */}
      <SectionHeader title="Lạm phát (CPI, so cùng kỳ)" />
      <SeriesCard
        bigValue={formatNum(cpi, 1)}
        bigUnit="% so cùng kỳ"
        rangeDelta={null}
        ranges={CPI_RANGES}
        activeRange={cpiRange}
        onRange={setCpiRange}
        chartPoints={cpiChartPoints}
        chartWidth={chartW}
        chartColor={colors.warn}
        chartDecimals={1}
        status="ok"
        footnote={`CPI so cùng kỳ năm trước — nhập tay (cập nhật ${CPI_UPDATED}, nguồn Tổng cục Thống kê). Lạm phát cao làm "lãi suất thực" của tiền gửi giảm → là một thành phần của tín hiệu bên dưới.`}
      />

      {/* ───── TÍN HIỆU ───── */}
      <SectionHeader title="Tín hiệu: Giữ tiền hay Đầu tư?" />
      <Card>
        <SignalMeter score={signal.score} verdict={signal.verdict} />
        <View style={styles.compList}>
          {signal.components.map((c) => {
            const cc = c.score > 0.05 ? colors.up : c.score < -0.05 ? colors.down : colors.flat;
            return (
              <View key={c.key} style={styles.compRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.compLab}>{c.label}</Text>
                  <Text style={styles.sub}>{c.raw}</Text>
                </View>
                <Text style={[styles.compScore, { color: cc }]}>
                  {c.score > 0 ? '+' : ''}
                  {formatNum(c.score, 2)}
                  <Text style={styles.compWeight}> ×{formatNum(c.weight, 2)}</Text>
                </Text>
              </View>
            );
          })}
        </View>
        <Pressable onPress={() => setShowFormula((s) => !s)} hitSlop={6}>
          <Text style={styles.link}>{showFormula ? 'Ẩn công thức ▲' : 'Xem công thức ▾'}</Text>
        </Pressable>
        {showFormula && <Text style={styles.formula}>{FORMULA_TEXT}</Text>}
        <View style={styles.disclaimerBox}>
          <Ionicons name="warning-outline" size={14} color={colors.warn} />
          <Text style={styles.disclaimer}>Chỉ số tham khảo, KHÔNG phải khuyến nghị đầu tư.</Text>
        </View>
      </Card>

      {/* ───── PROMPT CHO AI ───── */}
      <SectionHeader title="Prompt phân tích cho AI" />
      <Card>
        <Text style={styles.promptText}>{prompt}</Text>
        <Pressable onPress={copy} style={[styles.copyBtn, copied && styles.copyBtnDone]}>
          <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={16} color="#fff" />
          <Text style={styles.copyTxt}>{copied ? 'Đã sao chép' : 'Sao chép prompt'}</Text>
        </Pressable>
        <Text style={styles.note}>Dán vào ChatGPT / Claude / Gemini để nhận phân tích chi tiết.</Text>
      </Card>

      {/* ───── NGUỒN & CẬP NHẬT ───── */}
      <View style={styles.updateBox}>
        <Ionicons name="information-circle-outline" size={16} color={colors.warn} />
        <Text style={styles.updateText}>
          Lãi suất trong nước là số liệu nhập tay (cập nhật {RATES_UPDATED}); vàng là giá thế giới quy đổi VND. Mở web để đối chiếu:
        </Text>
      </View>
      <View style={styles.linkRow}>
        <Pressable onPress={() => Linking.openURL(SOURCE_LINKS.sbv)}>
          <Text style={styles.link}>SBV ›</Text>
        </Pressable>
        <Pressable onPress={() => Linking.openURL(SOURCE_LINKS.goldSjc)}>
          <Text style={styles.link}>Vàng SJC ›</Text>
        </Pressable>
        <Pressable onPress={() => Linking.openURL(SOURCE_LINKS.vcbFx)}>
          <Text style={styles.link}>Tỷ giá VCB ›</Text>
        </Pressable>
      </View>
      <View style={{ height: spacing.xl }} />
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
  sub: { color: colors.textFaint, fontSize: 11, marginTop: 1 },

  // Lãi suất trong nước (biểu đồ 2 đường + chú giải)
  ratesChartBox: {
    padding: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.cardBorder,
  },
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  legendDot: { width: 9, height: 9, borderRadius: 5 },
  legendLab: { color: colors.textDim, fontSize: 12 },
  legendVal: { color: colors.text, fontSize: 13, fontWeight: '700' },
  miniRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.cardBorder,
  },
  miniLab: { color: colors.textDim, fontSize: 13, flex: 1 },
  miniVal: { color: colors.text, fontSize: 13, fontWeight: '700' },
  // Dòng ngân hàng (bảng huy động live)
  bankLab: { color: colors.text, fontSize: 14, fontWeight: '600', flex: 1 },
  bankVal: { color: colors.text, fontSize: 16, fontWeight: '800' },

  // Tín hiệu
  compList: { marginTop: spacing.md, gap: spacing.sm },
  compRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  compLab: { color: colors.text, fontSize: 13, fontWeight: '600' },
  compScore: { fontSize: 14, fontWeight: '800', marginLeft: spacing.sm },
  compWeight: { fontSize: 11, fontWeight: '600', color: colors.textFaint },
  formula: {
    color: colors.textDim,
    fontSize: 12,
    lineHeight: 18,
    marginTop: spacing.sm,
    backgroundColor: colors.bgElevated,
    padding: spacing.md,
    borderRadius: radius.sm,
  },
  disclaimerBox: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.md },
  disclaimer: { color: colors.warn, fontSize: 12, fontWeight: '600', flex: 1 },

  // Prompt
  promptText: {
    color: colors.textDim,
    fontSize: 12,
    lineHeight: 18,
    backgroundColor: colors.bgElevated,
    padding: spacing.md,
    borderRadius: radius.sm,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.accent,
    paddingVertical: spacing.md,
    borderRadius: radius.sm,
    marginTop: spacing.md,
  },
  copyBtnDone: { backgroundColor: colors.up },
  copyTxt: { color: '#fff', fontWeight: '800', fontSize: 14 },

  // chung
  link: { color: colors.accent, fontWeight: '700', fontSize: 13, marginTop: spacing.xs },
  note: { color: colors.textFaint, fontSize: 11, marginTop: spacing.xs, lineHeight: 16 },
  updateBox: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.lg, alignItems: 'flex-start' },
  updateText: { color: colors.textDim, fontSize: 12, flex: 1, lineHeight: 17 },
  linkRow: { flexDirection: 'row', gap: spacing.lg, marginTop: spacing.sm },
});
