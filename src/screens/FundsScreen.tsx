// Tab "Quỹ": ETF (sàn) + quỹ mở/tổ chức (Fmarket), xếp hạng theo khung thời gian.
//  • ETF: dùng MARKET_PERIODS (Ngày…3 tháng) như tab Thị trường.
//  • Quỹ mở: sub-tab theo LOẠI (Cổ phiếu/Cân bằng/Trái phiếu) — xếp công bằng — + khung 1T…3 năm.
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Dashboard } from '../hooks/useDashboard';
import { ETF_PERIODS, FUND_PERIODS, FUND_ASSET_TYPES } from '../config';
import { spacing, Palette, useThemedStyles } from '../theme';
import { Card, SectionHeader, SegmentedTabs, LiveTag, Loading, ErrorBox } from '../components/common';
import MarketRow from '../components/MarketRow';
import FundRow from '../components/FundRow';

const ddmm = (iso?: string) =>
  iso && iso.length >= 10 ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '';

export default function FundsScreen({ d }: { d: Dashboard }) {
  const [etfPeriod, setEtfPeriod] = useState('day');
  const [fundType, setFundType] = useState('STOCK');
  const [fundPeriod, setFundPeriod] = useState('12m');
  const styles = useThemedStyles(makeStyles);

  // Lazy-load khi mở tab (cache theo phiên trong useDashboard).
  useEffect(() => {
    d.loadFunds();
  }, [d.loadFunds]);

  const f = d.funds;

  if (d.fundsStatus === 'loading' && !f) return <Loading text="Đang tải dữ liệu quỹ…" />;
  if (d.fundsStatus === 'error' && !f)
    return <ErrorBox text="Không tải được dữ liệu quỹ" onRetry={() => d.loadFunds(true)} />;

  const etfList = f?.etfPeriods?.[etfPeriod] ?? [];
  // Lọc quỹ theo loại, sắp lợi nhuận kỳ đang chọn giảm dần (quỹ thiếu số liệu kỳ đó xuống cuối).
  const fundList = (f?.funds ?? [])
    .filter((x) => x.assetCode === fundType)
    .sort((a, b) => {
      const av = a.returns[fundPeriod];
      const bv = b.returns[fundPeriod];
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      return bv - av;
    });

  const etfTabs = ETF_PERIODS.map((p) => ({ key: p.key, label: p.label }));
  const typeTabs = FUND_ASSET_TYPES.map((t) => ({ key: t.code, label: t.label }));
  const periodTabs = FUND_PERIODS.map((p) => ({ key: p.key, label: p.label }));
  const periodLabel = FUND_PERIODS.find((p) => p.key === fundPeriod)?.label ?? '';
  const typeLabel = FUND_ASSET_TYPES.find((t) => t.code === fundType)?.label ?? '';

  return (
    <View>
      {/* ───── ETF (giao dịch trên sàn) ───── */}
      <SectionHeader title="ETF — xếp theo lãi" right={<LiveTag />} />
      <SegmentedTabs tabs={etfTabs} active={etfPeriod} onChange={setEtfPeriod} />
      <Text style={styles.cap}>
        {etfPeriod === 'day'
          ? 'Biến động phiên gần nhất, sắp lãi cao → thấp.'
          : 'Biến động cả kỳ (giá điều chỉnh), sắp lãi cao → thấp.'}
      </Text>
      <Card style={{ padding: 0, marginTop: spacing.sm }}>
        {etfList.length === 0 ? (
          <Text style={styles.empty}>Chưa có dữ liệu ETF cho kỳ này.</Text>
        ) : (
          etfList.map((t, i) => <MarketRow key={t.symbol} tick={t} rank={i + 1} />)
        )}
      </Card>

      {/* ───── Quỹ mở / tổ chức (Fmarket) ───── */}
      <SectionHeader title="Quỹ mở / tổ chức" right={<LiveTag />} />
      <SegmentedTabs tabs={typeTabs} active={fundType} onChange={setFundType} />
      <View style={{ marginTop: spacing.xs }}>
        <SegmentedTabs tabs={periodTabs} active={fundPeriod} onChange={setFundPeriod} />
      </View>
      <Text style={styles.cap}>
        Quỹ {typeLabel} · lợi nhuận {periodLabel} · sắp cao → thấp. Số bên phải là công ty quản lý.
      </Text>
      <Card style={{ padding: 0, marginTop: spacing.sm }}>
        {fundList.length === 0 ? (
          <Text style={styles.empty}>Chưa có dữ liệu quỹ.</Text>
        ) : (
          fundList.map((x, i) => <FundRow key={x.code} fund={x} periodKey={fundPeriod} rank={i + 1} />)
        )}
      </Card>

      <Text style={styles.note}>
        {f?.date ? `ETF theo phiên ${ddmm(f.date)} · ` : ''}
        ETF: giá trên sàn (VNDirect); Quỹ mở: NAV & lợi nhuận từ Fmarket. Quỹ trái phiếu thường lãi
        thấp & ổn định hơn quỹ cổ phiếu. Chỉ tham khảo, KHÔNG phải khuyến nghị đầu tư.
      </Text>
      <View style={{ height: spacing.xl }} />
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    cap: { color: colors.textFaint, fontSize: 11, lineHeight: 15, marginTop: spacing.xs },
    empty: { color: colors.textDim, padding: spacing.lg, textAlign: 'center' },
    note: { color: colors.textFaint, fontSize: 11, marginTop: spacing.sm, lineHeight: 16 },
  });
