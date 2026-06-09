// Kiểu dữ liệu dùng chung.

export interface Bar {
  date: string; // ISO date của phiên
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

// Báo giá 1 mã / 1 chỉ số.
export interface Quote {
  symbol: string;
  name?: string;
  price: number; // giá / điểm số mới nhất
  prevClose: number; // tham chiếu (phiên trước)
  change: number; // price - prevClose
  changePct: number; // %
  volume?: number;
  high?: number;
  low?: number;
  history: number[]; // mảng close gần nhất để vẽ sparkline
  error?: boolean; // true nếu không lấy được dữ liệu
}

export interface NewsArticle {
  title: string;
  link: string;
  pubDate: string; // chuỗi gốc từ RSS
  pubTs: number; // timestamp (ms) để sắp xếp
  image?: string;
  snippet: string;
  source: string; // CafeF / VnExpress / tên báo gốc (Google News)
  sourceUrl?: string; // URL báo gốc (Google News <source url>) -> suy ra domain cho logo/favicon
  category: string;
}

export interface FxRate {
  code: string; // USD, EUR...
  label: string;
  unit: number; // 1 hoặc 100 (vd 100 JPY)
  vnd: number; // số VND cho `unit` ngoại tệ
}

export interface GoldPrice {
  name: string;
  buy: number | null; // mua vào (nghìn đồng/lượng)
  sell: number | null; // bán ra
  unit: string;
}

export interface DepositRate {
  bank: string;
  m1: number | null;
  m3: number | null;
  m6: number | null;
  m12: number | null;
}

export interface PolicyRate {
  name: string;
  value: number; // %/năm
}

// ----- Tỷ giá USD/VND có lịch sử (live qua Fawaz currency-api) -----
export interface UsdVndSeries {
  current: number; // VND / 1 USD mới nhất
  asOf: number; // timestamp (ms) lúc lấy
  changeWeekPct: number | null; // % đổi so ~7 ngày trước
  changeMonthPct: number | null; // % đổi so ~30 ngày trước
  changeYearPct: number | null; // % đổi so ~1 năm trước
  monthly: { date: string; value: number }[]; // điểm đầu mỗi tháng để vẽ biểu đồ
  error?: boolean; // true nếu không lấy được cả giá hiện tại
}

// ----- Lợi suất trái phiếu / lãi suất LIVE có lịch sử (VN 10Y, US 10Y) -----
// Lấy toàn bộ chuỗi 1 lần (≈3 năm) rồi cắt theo dải ở client để vẽ biểu đồ.
export interface YieldSeries {
  key: string; // 'vn10y'
  label: string;
  current: number | null; // %/năm mới nhất
  asOf: number; // timestamp (ms) lúc lấy
  change1y: number | null; // Δ điểm % so ~1 năm trước — DÙNG CHO TÍN HIỆU (signal.ts), KHÔNG hiển thị
  // % thay đổi TƯƠNG ĐỐI của lợi suất (vs quá khứ) theo cửa sổ NGẮN — để hiện badge tăng/giảm dạng %.
  pctDay: number | null; // % so phiên giao dịch trước (bắt cú nhảy trong ngày)
  pctWeek: number | null; // % so ~7 ngày trước
  pctMonth: number | null; // % so ~30 ngày trước
  extra?: { label: string; value: number | null } | null; // số phụ (vd lãi suất Fed)
  dailyPoints: { date: string; value: number }[]; // NGÀY (~7-8 tháng) — vẽ dải ngắn (1N/1T/2T/1Th/3Th)
  points: { date: string; value: number }[]; // TUẦN (~3 năm) — dự phòng + tính change1y cho tín hiệu
  monthlyPoints: { date: string; value: number }[]; // THÁNG (~10 năm) — dùng cho biểu đồ USD/VND dài
  error?: boolean; // true nếu không lấy được (kể cả cache rỗng)
}

// ----- Lãi suất nhập tay dạng chuỗi thời gian -----
export interface RatePoint {
  date: string; // 'YYYY-MM-DD'
  value: number; // %/năm
}
export interface RateSeries {
  label: string;
  points: RatePoint[]; // tăng dần theo ngày; phần tử cuối = hiện tại
}

// ----- Tín hiệu vĩ mô (Giữ tiền ↔ Đầu tư) -----
export interface SignalComponent {
  key: string; // 'fx' | 'rate' | 'momentum'
  label: string; // tên hiển thị
  raw: string; // mô tả số liệu thô (vd "+1,2%/tháng")
  score: number; // điểm thành phần đã chuẩn hoá [-1, 1]
  weight: number; // trọng số [0, 1]
}
export interface MacroSignal {
  score: number; // điểm tổng hợp đã map về 0..100
  verdict: string; // nhãn kết luận
  components: SignalComponent[];
}

// ----- Dữ liệu thị trường (hút tiền, top tăng/giảm & dòng tiền ngành theo nhiều kỳ) -----
export interface MarketTick {
  symbol: string;
  floor: string; // HOSE / HNX / UPCOM
  price: number; // giá khớp gần nhất (nghìn đồng)
  ref: number; // giá tham chiếu
  ceiling: number; // giá trần
  floorPrice: number; // giá sàn
  change: number; // price - ref
  changePct: number; // %
  value: number; // giá trị khớp lệnh (VND) = dòng tiền
  volume: number; // khối lượng khớp
}

export interface SectorFlow {
  name: string; // tên ngành (ICB cấp 2)
  value: number; // tổng giá trị giao dịch phiên gần nhất (VND) = dòng tiền hiện tại
  changePct: number; // % thay đổi theo KỲ đang chọn (gia quyền theo giá trị)
  up: number; // số mã tăng (trong kỳ)
  down: number; // số mã giảm (trong kỳ)
  count: number; // số mã trong ngành
  stocks: MarketTick[]; // cổ phiếu thành phần (sắp theo dòng tiền giảm dần) — để bung xem chi tiết
}

// Khoảng thời gian cho top tăng/giảm & dòng tiền ngành.
export type PeriodKey = 'day' | '1w' | '2w' | '1m' | '3m';

// Top tăng/giảm + dòng tiền ngành cho MỘT khoảng thời gian.
export interface PeriodData {
  refDate: string; // phiên đầu kỳ (YYYY-MM-DD); '' nếu là "trong ngày"
  gainers: MarketTick[]; // change/changePct phản ánh biến động theo KỲ
  losers: MarketTick[];
  sectors: SectorFlow[];
}

export interface MarketData {
  date: string; // ngày phiên gần nhất (YYYY-MM-DD)
  active: MarketTick[]; // hút tiền nhất (theo giá trị phiên gần nhất — không phụ thuộc kỳ)
  breadth: { up: number; down: number; flat: number }; // độ rộng phiên gần nhất
  periods: Record<PeriodKey, PeriodData>; // dữ liệu theo từng kỳ: day / 1w / 2w / 1m / 3m
}

// ----- Dòng tiền KHỐI NGOẠI (mua/bán ròng) — tab Thị trường -----
// Cùng các kỳ với dòng tiền theo ngành (MARKET_PERIODS): day/1w/2w/1m/3m.
export type ForeignPeriodKey = PeriodKey;

export interface ForeignTick {
  symbol: string;
  netVal: number; // mua ròng (VND); >0 = mua ròng, <0 = bán ròng
  buyVal: number; // tổng mua (VND)
  sellVal: number; // tổng bán (VND)
}
export interface ForeignSector {
  name: string; // tên ngành (ICB cấp 2 / ngành đặc thù)
  net: number; // tổng mua ròng của ngành (VND)
}
export interface ForeignPeriodData {
  buy: ForeignTick[]; // top MUA ròng (net giảm dần)
  sell: ForeignTick[]; // top BÁN ròng (net tăng dần — âm nhất trước)
  sectors: ForeignSector[]; // mua ròng theo ngành (|net| giảm dần)
}
export interface ForeignFlowData {
  date: string; // phiên gần nhất (YYYY-MM-DD)
  // Tải LƯỜI từng kỳ (kỳ dài rất nặng) -> chỉ kỳ đã xem mới có dữ liệu.
  periods: Partial<Record<ForeignPeriodKey, ForeignPeriodData>>;
}

// ----- Dòng tiền TỰ DOANH (CTCK tự mua/bán) — tab Thị trường -----
// Cấu trúc GIỐNG HỆT khối ngoại (mã + mua/bán/ròng + theo ngành) → DÙNG LẠI ForeignFlowData
// (kèm ForeignTick/ForeignSector/ForeignPeriodData/ForeignPeriodKey). Khác ở NGUỒN: VNDirect
// /v4/proprietary_trading (field tiền = buyingVal/sellingVal, ngày = `date`). Cũng tải LƯỜI từng kỳ.
export type ProprietaryFlowData = ForeignFlowData;

// ----- TAB QUỸ: ETF (sàn) + quỹ mở/tổ chức (Fmarket) -----
// Lợi nhuận quỹ mở theo khung thời gian (khoá = FUND_PERIODS key: '1m'|'3m'|'6m'|'12m'|'36m'), %/kỳ.
export type FundReturns = Record<string, number | null>;

export interface FundRow {
  code: string;
  shortName: string; // mã hiển thị (vd VESAF)
  name: string; // tên đầy đủ
  owner: string; // công ty quản lý (owner.shortName: VINACAPITAL, DCVFM=Dragon Capital…)
  assetCode: string; // STOCK | BALANCED | BOND
  assetName: string; // Quỹ cổ phiếu | Quỹ cân bằng | Quỹ trái phiếu
  nav: number; // NAV/đơn vị quỹ (đồng)
  returns: FundReturns; // lợi nhuận theo từng kỳ
}

export interface FundsData {
  date: string; // phiên gần nhất của ETF (YYYY-MM-DD)
  etfPeriods: Record<string, MarketTick[]>; // ETF theo kỳ (key = ETF_PERIODS key; change% giảm dần)
  funds: FundRow[]; // toàn bộ quỹ mở (màn hình lọc theo loại + sort theo kỳ)
}
