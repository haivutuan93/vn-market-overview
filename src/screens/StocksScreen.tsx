// Màn "Thị trường": chỉ số + độ rộng, dòng tiền theo ngành (bấm để bung danh sách mã, chọn kỳ),
// dòng tiền khối ngoại & tự doanh (mua/bán ròng theo kỳ),
// bảng cổ phiếu nổi bật (top tăng / top giảm theo ngày…3 tháng), và danh mục cá nhân.
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Dashboard } from '../hooks/useDashboard';
import { MarketTick, PeriodKey, ForeignPeriodKey } from '../types';
import { MARKET_PERIODS, FOREIGN_PERIODS } from '../config';
import { radius, spacing, changeColor, Palette, useTheme, useThemedStyles } from '../theme';
import { formatPrice, formatPct, formatTy } from '../utils/format';
import { Card, SectionHeader, SegmentedTabs, Loading, ErrorBox, ChangeBadge } from '../components/common';
import MarketRow from '../components/MarketRow';
import ForeignRow, { netTy } from '../components/ForeignRow';
import StockRow from '../components/StockRow';

const FOREIGN_PERIOD_TABS = FOREIGN_PERIODS.map((p) => ({ key: p.key, label: p.label }));

const LIST_TABS = [
  { key: 'gainers', label: 'Top tăng' },
  { key: 'losers', label: 'Top giảm' },
];

const PERIOD_TABS = MARKET_PERIODS.map((p) => ({ key: p.key, label: p.label }));

const EMPTY_HINT: Record<string, string> = {
  active: 'Chưa có dữ liệu.',
  gainers: 'Không có mã tăng đủ thanh khoản.',
  losers: 'Không có mã giảm đủ thanh khoản.',
};

// 'YYYY-MM-DD' -> 'dd/mm' (rỗng nếu không hợp lệ).
const ddmm = (iso?: string) =>
  iso && iso.length >= 10 ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '';

export default function StocksScreen({ d }: { d: Dashboard }) {
  const [editing, setEditing] = useState(false);
  const [input, setInput] = useState('');
  const [listTab, setListTab] = useState('gainers');
  const [listPeriod, setListPeriod] = useState<PeriodKey>('day');
  const [sectorPeriod, setSectorPeriod] = useState<PeriodKey>('day');
  const [foreignPeriod, setForeignPeriod] = useState<ForeignPeriodKey>('day');
  const [propPeriod, setPropPeriod] = useState<ForeignPeriodKey>('day');
  const [openSectors, setOpenSectors] = useState<Set<string>>(() => new Set());
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);

  // Lazy-load dữ liệu thị trường khi mở tab (cache theo phiên trong useDashboard).
  useEffect(() => {
    d.loadMarket();
  }, [d.loadMarket]);
  // Dòng tiền khối ngoại: tải LƯỜI theo kỳ đang chọn (kỳ dài rất nặng -> chỉ fetch khi chọn).
  useEffect(() => {
    d.loadForeign(foreignPeriod);
  }, [d.loadForeign, foreignPeriod]);
  // Dòng tiền tự doanh: cũng tải LƯỜI theo kỳ đang chọn.
  useEffect(() => {
    d.loadProprietary(propPeriod);
  }, [d.loadProprietary, propPeriod]);

  const add = () => {
    if (input.trim()) d.addSymbol(input);
    setInput('');
  };

  const toggleSector = (name: string) =>
    setOpenSectors((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });

  const m = d.market;

  // Dòng tiền theo ngành theo kỳ đang chọn. Hiện tất cả ngành (gồm cả ngành đặc thù),
  // sắp theo % thay đổi giảm dần (ngành tăng mạnh nhất lên đầu).
  const secData = m?.periods?.[sectorPeriod];
  const sectors = (secData?.sectors ?? [])
    .slice(0, 30)
    .sort((a, b) => b.changePct - a.changePct);
  // Thanh = dòng tiền; ngành không còn xếp theo value nên lấy max value thực để chuẩn hoá bề rộng.
  const maxSectorVal = sectors.reduce((mx, s) => Math.max(mx, s.value), 0) || 1;

  // Bảng cổ phiếu nổi bật — top tăng/giảm theo kỳ đang chọn (đã bỏ "Hút tiền").
  const listData = m?.periods?.[listPeriod];
  const lists: Record<string, MarketTick[]> = {
    gainers: listData?.gainers ?? [],
    losers: listData?.losers ?? [],
  };
  const list = lists[listTab] ?? [];
  const showListPeriod = true; // cả Top tăng & Top giảm đều theo kỳ -> luôn hiện tab kỳ

  // Dòng tiền khối ngoại theo kỳ đang chọn.
  const fr = d.foreign;
  const fp = fr?.periods?.[foreignPeriod];
  const fLabel = FOREIGN_PERIODS.find((p) => p.key === foreignPeriod)?.label ?? '';

  // Dòng tiền tự doanh theo kỳ đang chọn.
  const pr = d.proprietary;
  const pp = pr?.periods?.[propPeriod];
  const pLabel = FOREIGN_PERIODS.find((p) => p.key === propPeriod)?.label ?? '';

  if (d.coreStatus === 'loading' && d.indices.length === 0 && !m) return <Loading />;

  return (
    <View>
      {/* Chỉ số + độ rộng thị trường */}
      <SectionHeader title="Chỉ số" />
      <Card style={{ padding: 0 }}>
        {d.indices.map((q) => {
          const c = changeColor(q.change);
          return (
            <View key={q.symbol} style={styles.idxRow}>
              <Text style={styles.idxName}>{q.name || q.symbol}</Text>
              {q.error ? (
                <Text style={styles.err}>—</Text>
              ) : (
                <>
                  <Text style={[styles.idxValue, { color: c }]}>{formatPrice(q.price)}</Text>
                  <ChangeBadge change={q.change} changePct={q.changePct} />
                </>
              )}
            </View>
          );
        })}
        {m && (
          <View style={styles.breadth}>
            <Text style={[styles.breadthTxt, { color: colors.up }]}>▲ {m.breadth.up} tăng</Text>
            <Text style={[styles.breadthTxt, { color: colors.flat }]}>● {m.breadth.flat}</Text>
            <Text style={[styles.breadthTxt, { color: colors.down }]}>▼ {m.breadth.down} giảm</Text>
          </View>
        )}
      </Card>

      {/* Dòng tiền theo ngành — chọn kỳ + bấm ngành để bung danh sách mã */}
      <SectionHeader title="Dòng tiền theo ngành" />
      {!m && d.marketStatus === 'loading' ? (
        <Loading text="Đang tải dữ liệu thị trường…" />
      ) : !m && d.marketStatus === 'error' ? (
        <ErrorBox text="Không tải được dữ liệu thị trường" onRetry={() => d.loadMarket(true)} />
      ) : (
        <>
          <SegmentedTabs tabs={PERIOD_TABS} active={sectorPeriod} onChange={(k) => setSectorPeriod(k as PeriodKey)} />
          <Text style={styles.cap}>
            {sectorPeriod === 'day'
              ? '% và dòng tiền của phiên gần nhất. Bấm ngành để xem cổ phiếu.'
              : `% = thay đổi từ ${ddmm(secData?.refDate)} đến nay · thanh = dòng tiền phiên gần nhất. Bấm ngành để xem cổ phiếu.`}
          </Text>
          <Card style={{ padding: 0, marginTop: spacing.sm }}>
            {sectors.length === 0 ? (
              <Text style={styles.empty}>Chưa có dữ liệu ngành cho kỳ này.</Text>
            ) : (
              sectors.map((s) => {
                const c = changeColor(s.changePct);
                const w = Math.max(4, Math.round((s.value / maxSectorVal) * 100));
                const open = openSectors.has(s.name);
                return (
                  <View key={s.name}>
                    <Pressable style={styles.secRow} onPress={() => toggleSector(s.name)}>
                      <View style={styles.secTop}>
                        <View style={styles.secNameWrap}>
                          <Ionicons
                            name={open ? 'chevron-down' : 'chevron-forward'}
                            size={14}
                            color={colors.textFaint}
                          />
                          <Text style={styles.secName} numberOfLines={1}>
                            {s.name}
                          </Text>
                        </View>
                        <Text style={[styles.secPct, { color: c }]}>{formatPct(s.changePct)}</Text>
                      </View>
                      <View style={styles.barBg}>
                        <View style={[styles.barFill, { width: `${w}%`, backgroundColor: c }]} />
                      </View>
                      <View style={styles.secBot}>
                        <Text style={styles.secVal}>{formatTy(s.value)}</Text>
                        <Text style={styles.secMeta}>
                          ▲{s.up} ▼{s.down} · {s.count} mã
                        </Text>
                      </View>
                    </Pressable>
                    {open && (
                      <View style={styles.secStocks}>
                        {[...s.stocks]
                          .sort((a, b) => b.changePct - a.changePct)
                          .map((t) => (
                            <MarketRow key={t.symbol} tick={t} />
                          ))}
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </Card>
        </>
      )}

      {/* Dòng tiền khối ngoại — mua/bán ròng theo mã + theo ngành (chọn kỳ; tải lười từng kỳ) */}
      <SectionHeader title="Dòng tiền khối ngoại" />
      {!fr && d.foreignStatus === 'loading' ? (
        <Loading text="Đang tải dòng tiền khối ngoại…" />
      ) : !fr && d.foreignStatus === 'error' ? (
        <ErrorBox text="Không tải được dòng tiền khối ngoại" onRetry={() => d.loadForeign(foreignPeriod, true)} />
      ) : (
        <>
          <SegmentedTabs
            tabs={FOREIGN_PERIOD_TABS}
            active={foreignPeriod}
            onChange={(k) => setForeignPeriod(k as ForeignPeriodKey)}
          />
          {!fp ? (
            d.foreignStatus === 'error' ? (
              <ErrorBox
                text="Không tải được kỳ này (kỳ dài tải nặng, mạng yếu dễ lỗi)"
                onRetry={() => d.loadForeign(foreignPeriod, true)}
              />
            ) : (
              <Loading text={`Đang tải ${fLabel.toLowerCase()}…`} />
            )
          ) : (
            <>
              <Text style={styles.cap}>
                {foreignPeriod === 'day'
                  ? 'Mua/bán ròng phiên gần nhất.'
                  : `Lũy kế mua/bán ròng ${fLabel.toLowerCase()} gần nhất.`}{' '}
                Xanh = khối ngoại MUA ròng (tiền vào); đỏ = bán ròng (tiền ra).
              </Text>

              <Text style={styles.subHead}>Mua ròng nhiều nhất</Text>
              <Card style={{ padding: 0 }}>
                {fp.buy.length === 0 ? (
                  <Text style={styles.empty}>Không có mã mua ròng.</Text>
                ) : (
                  fp.buy.map((t, i) => <ForeignRow key={t.symbol} tick={t} rank={i + 1} />)
                )}
              </Card>

              <Text style={styles.subHead}>Bán ròng nhiều nhất</Text>
              <Card style={{ padding: 0 }}>
                {fp.sell.length === 0 ? (
                  <Text style={styles.empty}>Không có mã bán ròng.</Text>
                ) : (
                  fp.sell.map((t, i) => <ForeignRow key={t.symbol} tick={t} rank={i + 1} />)
                )}
              </Card>

              {fp.sectors.length > 0 && (
                <>
                  <Text style={styles.subHead}>Mua ròng theo ngành</Text>
                  <Card style={{ padding: 0 }}>
                    {fp.sectors.map((s) => (
                      <View key={s.name} style={styles.fSecRow}>
                        <Text style={styles.fSecName} numberOfLines={1}>
                          {s.name}
                        </Text>
                        <Text style={[styles.fSecNet, { color: changeColor(s.net) }]}>{netTy(s.net)}</Text>
                      </View>
                    ))}
                  </Card>
                </>
              )}
            </>
          )}
        </>
      )}

      {/* Dòng tiền tự doanh — CTCK tự mua/bán (mua/bán ròng theo mã + theo ngành; chọn kỳ; tải lười) */}
      <SectionHeader title="Dòng tiền tự doanh" />
      {!pr && d.proprietaryStatus === 'loading' ? (
        <Loading text="Đang tải dòng tiền tự doanh…" />
      ) : !pr && d.proprietaryStatus === 'error' ? (
        <ErrorBox text="Không tải được dòng tiền tự doanh" onRetry={() => d.loadProprietary(propPeriod, true)} />
      ) : (
        <>
          <SegmentedTabs
            tabs={FOREIGN_PERIOD_TABS}
            active={propPeriod}
            onChange={(k) => setPropPeriod(k as ForeignPeriodKey)}
          />
          {!pp ? (
            d.proprietaryStatus === 'error' ? (
              <ErrorBox
                text="Không tải được kỳ này (kỳ dài tải nặng, mạng yếu dễ lỗi)"
                onRetry={() => d.loadProprietary(propPeriod, true)}
              />
            ) : (
              <Loading text={`Đang tải ${pLabel.toLowerCase()}…`} />
            )
          ) : (
            <>
              <Text style={styles.cap}>
                {propPeriod === 'day'
                  ? 'Mua/bán ròng phiên gần nhất của khối tự doanh (CTCK tự mua/bán).'
                  : `Lũy kế mua/bán ròng tự doanh ${pLabel.toLowerCase()} gần nhất.`}{' '}
                Xanh = tự doanh MUA ròng (tiền vào); đỏ = bán ròng (tiền ra).
              </Text>

              <Text style={styles.subHead}>Mua ròng nhiều nhất</Text>
              <Card style={{ padding: 0 }}>
                {pp.buy.length === 0 ? (
                  <Text style={styles.empty}>Không có mã mua ròng.</Text>
                ) : (
                  pp.buy.map((t, i) => <ForeignRow key={t.symbol} tick={t} rank={i + 1} />)
                )}
              </Card>

              <Text style={styles.subHead}>Bán ròng nhiều nhất</Text>
              <Card style={{ padding: 0 }}>
                {pp.sell.length === 0 ? (
                  <Text style={styles.empty}>Không có mã bán ròng.</Text>
                ) : (
                  pp.sell.map((t, i) => <ForeignRow key={t.symbol} tick={t} rank={i + 1} />)
                )}
              </Card>

              {pp.sectors.length > 0 && (
                <>
                  <Text style={styles.subHead}>Mua ròng theo ngành</Text>
                  <Card style={{ padding: 0 }}>
                    {pp.sectors.map((s) => (
                      <View key={s.name} style={styles.fSecRow}>
                        <Text style={styles.fSecName} numberOfLines={1}>
                          {s.name}
                        </Text>
                        <Text style={[styles.fSecNet, { color: changeColor(s.net) }]}>{netTy(s.net)}</Text>
                      </View>
                    ))}
                  </Card>
                </>
              )}
            </>
          )}
        </>
      )}

      {/* Bảng cổ phiếu nổi bật (chọn loại + kỳ) */}
      <SectionHeader title="Cổ phiếu nổi bật" />
      <SegmentedTabs tabs={LIST_TABS} active={listTab} onChange={setListTab} />
      {showListPeriod && (
        <View style={{ marginTop: spacing.xs }}>
          <SegmentedTabs tabs={PERIOD_TABS} active={listPeriod} onChange={(k) => setListPeriod(k as PeriodKey)} />
        </View>
      )}
      {showListPeriod && listPeriod !== 'day' && (
        <Text style={styles.cap}>Thay đổi từ {ddmm(listData?.refDate)} đến nay (theo giá điều chỉnh).</Text>
      )}
      <Card style={{ padding: 0, marginTop: spacing.sm }}>
        {!m ? (
          <Text style={styles.empty}>—</Text>
        ) : list.length === 0 ? (
          <Text style={styles.empty}>{EMPTY_HINT[listTab]}</Text>
        ) : (
          list.map((t, i) => <MarketRow key={t.symbol} tick={t} rank={i + 1} />)
        )}
      </Card>

      {/* Danh mục cá nhân (giữ lại, sửa được, lưu vào máy) */}
      <SectionHeader
        title={`Danh mục của bạn (${d.watchlist.length})`}
        right={
          <Pressable onPress={() => setEditing((e) => !e)} hitSlop={8}>
            <Text style={styles.editBtn}>{editing ? 'Xong' : 'Sửa'}</Text>
          </Pressable>
        }
      />
      {editing && (
        <Card style={styles.addBox}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Nhập mã (vd: FPT) rồi bấm +"
            placeholderTextColor={colors.textFaint}
            autoCapitalize="characters"
            autoCorrect={false}
            style={styles.input}
            onSubmitEditing={add}
            returnKeyType="done"
          />
          <Pressable onPress={add} style={styles.addBtn}>
            <Ionicons name="add" size={22} color="#fff" />
          </Pressable>
        </Card>
      )}
      <Card style={{ padding: 0 }}>
        {d.watch.length === 0 ? (
          <Text style={styles.empty}>Danh mục trống. Bấm "Sửa" để thêm mã.</Text>
        ) : (
          d.watch.map((q) => (
            <StockRow key={q.symbol} quote={q} editing={editing} onRemove={d.removeSymbol} />
          ))
        )}
      </Card>

      <Text style={styles.note}>
        {m ? `Dữ liệu phiên ${ddmm(m.date)} · ` : ''}
        Giá theo đơn vị nghìn đồng. Top tăng/giảm lọc thanh khoản ≥ 5 tỷ; kỳ dài tính trên giá điều
        chỉnh (đã trừ cổ tức/chia tách). Nguồn: VNDirect.
      </Text>
      <View style={{ height: spacing.xl }} />
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
  idxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.cardBorder,
  },
  idxName: { color: colors.text, fontSize: 15, fontWeight: '700', flex: 1 },
  idxValue: { fontSize: 16, fontWeight: '800', width: 100, textAlign: 'right', marginRight: spacing.md },
  err: { color: colors.textFaint },
  breadth: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: spacing.sm,
  },
  breadthTxt: { fontSize: 13, fontWeight: '700' },

  cap: { color: colors.textFaint, fontSize: 11, lineHeight: 15, marginTop: spacing.xs },

  // Dòng tiền khối ngoại
  subHead: {
    color: colors.textDim,
    fontSize: 13,
    fontWeight: '700',
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  fSecRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.cardBorder,
  },
  fSecName: { color: colors.text, fontSize: 14, fontWeight: '600', flex: 1, marginRight: spacing.sm },
  fSecNet: { fontSize: 14, fontWeight: '800' },

  secRow: {
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.cardBorder,
  },
  secTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  secNameWrap: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 4, marginRight: spacing.sm },
  secName: { color: colors.text, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  secPct: { fontSize: 14, fontWeight: '800' },
  barBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.bgElevated,
    marginTop: 6,
    marginBottom: 4,
    overflow: 'hidden',
  },
  barFill: { height: 6, borderRadius: 3 },
  secBot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  secVal: { color: colors.textDim, fontSize: 12, fontWeight: '600' },
  secMeta: { color: colors.textFaint, fontSize: 11 },
  secStocks: {
    backgroundColor: colors.bgElevated,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.cardBorder,
  },

  editBtn: { color: colors.accent, fontWeight: '700', fontSize: 14 },
  addBox: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  input: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.bgElevated,
    borderRadius: radius.sm,
  },
  addBtn: { backgroundColor: colors.accent, borderRadius: radius.sm, padding: spacing.sm },
  empty: { color: colors.textDim, padding: spacing.lg, textAlign: 'center' },
  note: { color: colors.textFaint, fontSize: 11, marginTop: spacing.sm, lineHeight: 16 },
});
