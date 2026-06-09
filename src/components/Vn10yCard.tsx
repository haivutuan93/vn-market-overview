// Thẻ "Lợi suất TPCP Việt Nam 10 năm" (LIVE) — DÙNG CHUNG cho tab Lãi suất và tab Tổng quan để hiển
// thị GIỐNG NHAU: giá trị hiện tại + delta cố định (1 ngày/1 tuần/1 tháng) + %đổi theo DẢI đang chọn
// + biểu đồ. Mỗi nơi đặt tự giữ DẢI riêng (state nội bộ). Tự chọn NGUỒN điểm theo độ dài dải:
// NGÀY (≤6 tháng, thấy cú nhảy) / TUẦN (≤3 năm) / THÁNG (dài hơn, ~10 năm).
import React, { useState } from 'react';
import { Dashboard } from '../hooks/useDashboard';
import { YieldSeries } from '../types';
import { colors, spacing, useContentWidth } from '../theme';
import { formatNum, formatPct } from '../utils/format';
import { YIELD_RANGES } from '../config';
import { sliceSeriesDays, rangeChangePct } from '../services/yields';
import { SectionHeader, LiveTag } from './common';
import SeriesCard, { SeriesDelta, caretOf, rangeDeltaOf } from './SeriesCard';

// % lợi suất (TƯƠNG ĐỐI): GIẢM → xanh (tiền rẻ, lợi cho tài sản rủi ro), TĂNG → đỏ.
export const yieldColor = (v: number | null) =>
  v == null ? colors.textFaint : v > 0 ? colors.down : v < 0 ? colors.up : colors.flat;

// Delta cố định cửa sổ ngắn (1 ngày/1 tuần/1 tháng) — tính sẵn trong service.
function yieldDeltas(ys: YieldSeries): SeriesDelta[] {
  return [
    { label: '1 ngày', v: ys.pctDay },
    { label: '1 tuần', v: ys.pctWeek },
    { label: '1 tháng', v: ys.pctMonth },
  ].map((d) => ({
    label: d.label,
    text: d.v == null ? '—' : formatPct(d.v),
    color: yieldColor(d.v),
    icon: caretOf(d.v),
  }));
}

export default function Vn10yCard({ d }: { d: Dashboard }) {
  const [vnRange, setVnRange] = useState('3m'); // dải mặc định: 3 tháng (dữ liệu ngày, thấy cú nhảy)
  // Bề ngang biểu đồ co theo màn hình (gập/mở) trừ padding Card.
  const chartW = useContentWidth() - 2 * spacing.md;
  const vn = d.yields['vn10y'] ?? null;

  // Chọn NGUỒN điểm theo độ dài dải; dự phòng lùi về tuần/ngày nếu chuỗi lý tưởng thiếu.
  const vnDays = YIELD_RANGES.find((r) => r.key === vnRange)?.days ?? 91;
  const vnIdeal = vnDays <= 190 ? vn?.dailyPoints : vnDays <= 1130 ? vn?.points : vn?.monthlyPoints;
  const vnSource =
    vnIdeal && vnIdeal.length >= 2 ? vnIdeal : vn?.points?.length ? vn.points : vn?.dailyPoints ?? [];
  const vnChartPoints = sliceSeriesDays(vnSource, vnDays);

  // %đổi KHỚP đúng dải đang chọn (điểm đầu→cuối chuỗi đã cắt) — hiện chỉ khi đã có biểu đồ.
  const rangeLabel = YIELD_RANGES.find((r) => r.key === vnRange)?.label ?? '';
  const rangeDelta =
    vnChartPoints.length >= 2
      ? rangeDeltaOf(rangeChangePct(vnChartPoints), rangeLabel, yieldColor)
      : null;

  return (
    <>
      <SectionHeader title="Lợi suất TPCP Việt Nam 10 năm" right={<LiveTag />} />
      <SeriesCard
        bigValue={formatNum(vn?.current ?? null, 2)}
        bigUnit="%/năm"
        asOf={vn && !vn.error ? vn.asOf : undefined}
        deltas={vn && !vn.error ? yieldDeltas(vn) : []}
        rangeDelta={vn && !vn.error ? rangeDelta : null}
        ranges={YIELD_RANGES}
        activeRange={vnRange}
        onRange={setVnRange}
        chartPoints={vnChartPoints}
        chartWidth={chartW}
        chartColor={colors.accent}
        chartDecimals={2}
        status={d.yieldStatus['vn10y'] ?? 'loading'}
        footnote="Nguồn: investing.com. Dải ≤6 tháng vẽ theo NGÀY (thấy rõ cú nhảy); 1–3 năm theo tuần; 5 năm/Tất cả theo tháng (~10 năm). % là mức tăng/giảm tương đối. Lợi suất giảm → tiền rẻ hơn, thường thuận lợi cho cổ phiếu & BĐS; tăng → ngược lại."
      />
    </>
  );
}
