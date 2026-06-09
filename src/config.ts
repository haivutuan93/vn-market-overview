// =============================================================
//  CẤU HÌNH TRUNG TÂM
//  Chỉnh sửa file này để đổi danh mục, nguồn tin, lãi suất...
// =============================================================
import { PolicyRate, RatePoint, PeriodKey, ForeignPeriodKey } from './types';

export const FETCH_TIMEOUT_MS = 12000;
// Request bảng thị trường tải nhiều dữ liệu (mỗi snapshot ~0,6MB, nhiều cái song song) -> nới timeout.
export const MARKET_FETCH_TIMEOUT_MS = 20000;

// ---- Dữ liệu thị trường (VNDirect finfo) ----
export const VND_FINFO = 'https://api-finfo.vndirect.com.vn/v4';
export const MARKET_FLOORS = ['HOSE', 'HNX', 'UPCOM']; // các sàn lấy vào bảng thị trường
export const MIN_LIQUIDITY_VND = 5e9; // ngưỡng thanh khoản (5 tỷ) lọc top tăng/giảm khỏi hàng "rác"
export const SECTOR_LEVEL = '2'; // cấp ngành ICB dùng cho "dòng tiền theo ngành" (19 ngành lớn)

// Khoảng thời gian cho "Top tăng/giảm" và "Dòng tiền theo ngành".
// days = số ngày LỊCH lùi về (0 = trong phiên gần nhất). Snapshot sẽ chọn phiên GD gần nhất ≤ mốc.
export const MARKET_PERIODS: { key: PeriodKey; label: string; days: number }[] = [
  { key: 'day', label: 'Ngày', days: 0 },
  { key: '1w', label: '1 tuần', days: 7 },
  { key: '2w', label: '2 tuần', days: 14 },
  { key: '1m', label: '1 tháng', days: 30 },
  { key: '3m', label: '3 tháng', days: 91 },
];

// Khoảng thời gian cho "Dòng tiền khối ngoại" (tab Thị trường) — GIỐNG dòng tiền theo ngành (MARKET_PERIODS).
// days=0 = phiên gần nhất (1 request); kỳ dài = LŨY KẾ net theo ngày (cộng client). Vì lũy kế nặng
// (1 tháng ~9k dòng/2MB, 3 tháng ~25k dòng/6MB), getForeignFlow TẢI LƯỜI TỪNG MỐC (chỉ fetch khi chọn).
// DÙNG CHUNG cho "Dòng tiền tự doanh" (getProprietaryFlowForPeriod) — tự doanh nhẹ hơn nhiều (~66 mã/phiên HOSE).
export const FOREIGN_PERIODS: { key: ForeignPeriodKey; label: string; days: number }[] = [
  { key: 'day', label: 'Phiên gần nhất', days: 0 },
  { key: '1w', label: '1 tuần', days: 7 },
  { key: '2w', label: '2 tuần', days: 14 },
  { key: '1m', label: '1 tháng', days: 30 },
  { key: '3m', label: '3 tháng', days: 91 },
];
// Số mã hiển thị mỗi bảng mua/bán ròng + ngành.
export const FOREIGN_TOP_N = 12;
// Kích thước fetch cho lũy kế khối ngoại theo kỳ (size lớn để không bị cắt; 3 tháng ~25k dòng).
export const FOREIGN_FETCH_SIZE = 35000;

// Mã loại khỏi tổng hợp "Dòng tiền theo ngành" (vẫn còn ở top tăng/giảm toàn thị trường).
// VHM (Vinhomes) + VIC (Vingroup) quá lớn, át toàn bộ dòng tiền ngành Bất động sản → bỏ để thấy phần còn lại.
export const SECTOR_EXCLUDE_SYMBOLS = ['VHM', 'VIC'];

// Ngưỡng thanh khoản (giá trị khớp lệnh phiên gần nhất) để 1 mã được TÍNH VÀO % ngành.
// % ngành = TRUNG BÌNH CỘNG ĐƠN GIẢN (mỗi mã 1 phiếu) của % các mã ≥ ngưỡng này.
// Bỏ mã nhỏ/không khớp để TB không bị nhiễu/pha loãng về 0. Tăng ngưỡng = sạch hơn nhưng ít mã hơn.
export const SECTOR_AVG_MIN_VND = 10e9; // 10 tỷ

// Ngành ĐẶC THÙ theo chủ đề đầu tư — TÁCH riêng khỏi phân ngành ICB.
// (ICB không gom sẵn các nhóm này: vd cảng HAH/GMD/VSC bị ICB xếp ngoài "Vận tải biển";
//  phân bón lẫn trong "Hóa chất"; BĐS KCN lẫn trong BĐS nhà ở; GAS bị xếp vào "Tiện ích".)
// Mã có trong đây sẽ thuộc ngành đặc thù (THAY cho ngành ICB của nó). Sửa/thêm mã thoải mái.
// Lưu ý: mỗi mã chỉ nên nằm trong 1 nhóm; mã nhỏ sẽ tự rớt nhờ ngưỡng SECTOR_AVG_MIN_VND.
export const CUSTOM_SECTORS: Record<string, string[]> = {
  'Thép': ['HPG', 'HSG', 'NKG', 'TLH', 'SMC', 'POM', 'VGS', 'TVN', 'TIS', 'DTL', 'GDA', 'HMC', 'KMT', 'VCA'],
  'Phân bón': ['DPM', 'DCM', 'LAS', 'BFC', 'DDV', 'SFG', 'VAF', 'NFC', 'PSW', 'PMB', 'PCE'],
  'Dầu khí': ['GAS', 'PLX', 'PVD', 'PVS', 'BSR', 'OIL', 'PVC', 'PVB', 'PGS', 'PSH', 'CNG', 'PGC', 'PVG'],
  'Vận tải biển': ['HAH', 'GMD', 'VSC', 'VOS', 'PVT', 'VTO', 'PVP', 'SGP', 'DVP', 'TCL', 'VNA', 'HMH', 'DXP'],
  'BĐS khu công nghiệp': ['KBC', 'BCM', 'SZC', 'IDC', 'SIP', 'VGC', 'LHG', 'D2D', 'SZL', 'TIP', 'NTC', 'SNZ', 'DTD', 'IDV', 'BAX'],
  'Nông nghiệp': ['HAG', 'HNG', 'DBC', 'BAF', 'PAN', 'VLC', 'LTG', 'NSC', 'TAR', 'SSC', 'HSL'],
};

// ---- Chỉ số thị trường (TCBS dùng các mã này) ----
export const INDICES: { symbol: string; name: string }[] = [
  { symbol: 'VNINDEX', name: 'VN-Index' },
  { symbol: 'HNXINDEX', name: 'HNX-Index' },
  { symbol: 'UPCOM', name: 'UPCoM' },
];

// ---- Danh mục cổ phiếu mặc định (sửa được ngay trong app) ----
// Gộp: VN30 bluechip + Ngân hàng + Bất động sản
export const DEFAULT_WATCHLIST: string[] = [
  'FPT', 'HPG', 'MWG', 'MSN', 'GAS', 'VNM',
  'VCB', 'TCB', 'MBB', 'ACB', 'STB', 'VPB', 'CTG',
  'VIC', 'VHM', 'NVL', 'KDH', 'DXG', 'PDR', 'NLG',
];

// ---- Ngoại tệ hiển thị (quy đổi sang VND) ----
export const FX_CURRENCIES: { code: string; label: string; unit: number }[] = [
  { code: 'USD', label: 'Đô la Mỹ', unit: 1 },
  { code: 'EUR', label: 'Euro', unit: 1 },
  { code: 'JPY', label: 'Yên Nhật', unit: 100 },
  { code: 'GBP', label: 'Bảng Anh', unit: 1 },
  { code: 'CNY', label: 'Nhân dân tệ', unit: 1 },
  { code: 'AUD', label: 'Đô la Úc', unit: 1 },
  { code: 'KRW', label: 'Won Hàn', unit: 100 },
  { code: 'SGD', label: 'Đô la Singapore', unit: 1 },
];

// ---- Nguồn tin RSS (đã kiểm tra hoạt động) ----
export interface Feed {
  url: string;
  source: string;
}
export interface NewsCategory {
  key: string;
  label: string;
  feeds: Feed[];
  // Bộ lọc theo từ khoá (khớp trong tiêu đề + mô tả). Bỏ trống = lấy tất cả.
  include?: string[]; // CHỈ giữ bài khớp ÍT NHẤT 1 từ khoá (lọc tin liên quan)
  exclude?: string[]; // BỎ bài khớp BẤT KỲ từ khoá (lọc tin rác)
  // BẮT BUỘC khớp: mỗi phần tử là 1 nhóm "HOẶC"; bài phải khớp ÍT NHẤT 1 từ ở MỖI nhóm (các nhóm là "VÀ").
  // Dùng để ràng "chủ đề VÀ địa phương" — vd NOXH + Hà Nội, hoặc topic BĐS + Đà Nẵng.
  and?: string[][];
}

// Tạo feed tìm kiếm Google News (RSS) theo từ khoá tiếng Việt.
// Gom đúng chủ đề từ rất nhiều báo VN — lý tưởng cho các chủ đề ngách (NOXH, BĐS Đà Nẵng).
export function gnews(query: string, source = 'Google News'): Feed {
  const url =
    'https://news.google.com/rss/search?q=' +
    encodeURIComponent(query) +
    '&hl=vi&gl=VN&ceid=VN:vi';
  return { url, source };
}

// 3 tab tin TẬP TRUNG (bỏ tin chung chung):
//  • Lãi suất    — lãi suất, lợi suất/TPCP Việt Nam + yếu tố trực tiếp dẫn dắt (NHNN, Fed, lạm phát, tỷ giá)
//  • NOXH Hà Nội — nhà ở xã hội CHỈ tại Hà Nội (chủ đề NOXH ở `include` VÀ địa phương ở `and`)
//  • BĐS Đà Nẵng — yếu tố tác động giá BĐS Đà Nẵng: BĐS + quy hoạch/hạ tầng/FTZ… (`and` = Đà Nẵng)
// Chỉnh độ "sạch": `include` (khớp HOẶC), `exclude` (loại bỏ), `and` (BẮT BUỘC khớp 1 từ ở MỖI nhóm).
export const NEWS_CATEGORIES: NewsCategory[] = [
  {
    key: 'macro',
    label: 'Lãi suất',
    // TẬP TRUNG sâu vào LÃI SUẤT CỦA NGÂN HÀNG NHÀ NƯỚC (SBV): lãi suất điều hành/tái cấp vốn,
    // nghiệp vụ thị trường mở (OMO/tín phiếu), lãi suất liên ngân hàng, room tín dụng + lợi suất/TPCP VN.
    // Fed/lạm phát/tỷ giá chỉ giữ NHẸ (yếu tố dẫn dắt). Đã bỏ tin vĩ mô rộng (chiến tranh, thuế quan,
    // vàng, dầu, CK Mỹ). Feed xoáy vào SBV để nguồn tin chủ yếu là động thái của NHNN.
    feeds: [
      { url: 'https://cafef.vn/vi-mo-dau-tu.rss', source: 'CafeF' },
      { url: 'https://vnexpress.net/rss/kinh-doanh.rss', source: 'VnExpress' },
      gnews('Ngân hàng Nhà nước lãi suất điều hành'),
      gnews('lãi suất liên ngân hàng nghiệp vụ thị trường mở Ngân hàng Nhà nước'),
      gnews('lợi suất trái phiếu chính phủ Việt Nam'),
    ],
    // TRỌNG TÂM = động thái/lãi suất của SBV; kèm lợi suất-TPCP VN; Fed/lạm phát/tỷ giá chỉ là phụ.
    include: [
      // SBV / Ngân hàng Nhà nước — trọng tâm
      'ngân hàng nhà nước', 'nhnn', 'sbv', 'chính sách tiền tệ',
      'lãi suất điều hành', 'lãi suất tái cấp vốn', 'tái cấp vốn', 'tái chiết khấu',
      'trần lãi suất', 'lãi suất liên ngân hàng', 'lãi suất qua đêm',
      'nghiệp vụ thị trường mở', 'thị trường mở', 'tín phiếu', 'bơm tiền', 'hút ròng', 'hút tiền',
      'room tín dụng', 'hạn mức tín dụng', 'tăng trưởng tín dụng',
      // Lãi suất NHTM & trái phiếu chính phủ VN
      'lãi suất', 'lãi vay', 'lãi suất huy động', 'lãi suất cho vay',
      'lợi suất', 'lợi tức', 'trái phiếu chính phủ', 'tpcp', 'trái phiếu', 'kho bạc',
      // Yếu tố dẫn dắt (giữ nhẹ)
      'fed', 'cục dự trữ liên bang', 'lạm phát', 'cpi', 'tỷ giá', 'tỉ giá',
    ],
    // Chặn tin giải trí/giật gân + tin "giá vàng/giá dầu" lỡ dính qua từ khoá lợi suất/trái phiếu.
    exclude: [
      'giá vàng', 'giá dầu',
      'bóng đá', 'showbiz', 'sao việt', 'hoa hậu', 'người đẹp',
      'tử vi', 'xổ số', 'soi kèo', 'ca sĩ', 'diễn viên',
      'bắt cóc', 'án mạng', 'thi thể', 'ufo', 'thang máy',
    ],
  },
  {
    key: 'social-housing',
    label: 'NOXH Hà Nội',
    // CafeF/VnExpress (có ảnh) đặt trước để tin nổi bật có hình; Google News bổ sung độ phủ.
    feeds: [
      { url: 'https://cafef.vn/bat-dong-san.rss', source: 'CafeF' },
      { url: 'https://vnexpress.net/rss/bat-dong-san.rss', source: 'VnExpress' },
      gnews('nhà ở xã hội Hà Nội'),
      gnews('khu đô thị đa mục tiêu Hà Nội'),
    ],
    // Chủ đề NOXH + khu đô thị đa mục tiêu/đại đô thị (khớp HOẶC) …
    include: [
      // Nhà ở xã hội
      'nhà ở xã hội', 'noxh', 'nhà ở công nhân', 'nhà ở thu nhập thấp',
      'nhà thu nhập thấp', 'nhà giá rẻ', 'nhà ở giá rẻ', 'nhà ở vừa túi tiền', 'gói 120',
      // Khu đô thị đa mục tiêu / đại đô thị tại Hà Nội (yếu tố nguồn cung & giá nhà)
      'khu đô thị đa mục tiêu', 'đô thị đa mục tiêu', 'khu đô thị mới', 'đại đô thị', 'khu đô thị',
    ],
    // … VÀ phải ở Hà Nội. 'hà nội'/'thủ đô' CÓ dấu -> khớp có dấu; 'hanoi' ASCII -> khớp không dấu.
    and: [['hà nội', 'hanoi', 'thủ đô']],
  },
  {
    key: 'danang',
    label: 'BĐS Đà Nẵng',
    feeds: [
      { url: 'https://cafef.vn/bat-dong-san.rss', source: 'CafeF' },
      { url: 'https://vnexpress.net/rss/bat-dong-san.rss', source: 'VnExpress' },
      gnews('bất động sản Đà Nẵng'),
      gnews('quy hoạch Đà Nẵng'),
      gnews('Đà Nẵng khu thương mại tự do trung tâm tài chính'),
    ],
    // Không chỉ BĐS: thêm quy hoạch, hạ tầng, FTZ, trung tâm tài chính… (yếu tố TÁC ĐỘNG TRỰC TIẾP
    // tới giá BĐS). include = chủ đề (khớp HOẶC) …
    include: [
      'bất động sản', 'nhà đất', 'đất nền', 'căn hộ', 'chung cư', 'biệt thự',
      'shophouse', 'condotel', 'dự án', 'mở bán', 'giá đất', 'đấu giá đất', 'sổ đỏ', 'phân lô',
      'quy hoạch', 'hạ tầng', 'khu thương mại tự do', 'ftz', 'đặc khu', 'trung tâm tài chính',
      'sân bay', 'cảng', 'cao tốc', 'metro', 'đường vành đai',
      'khu công nghiệp', 'khu đô thị', 'đô thị', 'sáp nhập', 'đầu tư công', 'lấn biển',
    ],
    // … VÀ phải nói về Đà Nẵng. 'đà nẵng' CÓ dấu -> khớp CÓ dấu (tránh nhầm "đa năng"/"đã nâng").
    and: [['đà nẵng']],
    // Chặn tin Đà Nẵng KHÔNG liên quan giá nhà lỡ dính từ khoá chủ đề.
    exclude: ['bóng đá', 'pháo hoa', 'lễ hội', 'bắt giữ', 'ma túy'],
  },
];

// =============================================================
//  DỮ LIỆU CẬP NHẬT THỦ CÔNG
//  Lãi suất không có API miễn phí ổn định -> nhập tay tại đây.
//  Cập nhật định kỳ (vài tuần/lần) theo website ngân hàng & SBV.
// =============================================================

export const RATES_UPDATED = '02/06/2026'; // ngày bạn cập nhật chuỗi lãi suất dưới

// Lãi suất huy động 12 tháng — LIVE per-bank, bóc từ trang vietnambiz (server-render bảng).
// Mỗi mục: slug (URL vietnambiz.vn/lai-suat-ngan-hang-<slug>.html) + nhãn hiển thị. Thêm/bớt thoải mái.
// (Chỉ Big4 server-render được trên vietnambiz; bank tư nhân nạp bằng JS nên KHÔNG bóc được số.)
export const DEPOSIT_BANKS: { slug: string; label: string }[] = [
  { slug: 'vietcombank', label: 'Vietcombank' },
  { slug: 'bidv', label: 'BIDV' },
  { slug: 'vietinbank', label: 'VietinBank' },
  { slug: 'agribank', label: 'Agribank' },
];
// Nhãn cho prompt AI (dùng 1 bank đại diện làm số huy động khi sinh prompt).
export const DEPOSIT_BENCHMARK_LABEL = 'Huy động 12 tháng';

// Chuỗi lãi suất theo thời gian (%/năm) — NHẬP TAY.
// Lãi suất đổi không thường xuyên: chỉ cần THÊM 1 điểm mới mỗi khi có thay đổi.
// Phần tử CUỐI = giá trị hiện tại. Dùng để tính "đổi so tháng/năm trước" + vẽ biểu đồ.
export const RATE_HISTORY: { policyRefi: RatePoint[]; deposit12m: RatePoint[] } = {
  // Lãi suất tái cấp vốn (SBV) — cắt 4 lần năm 2023 về 4,5% rồi giữ nguyên.
  policyRefi: [
    { date: '2023-01-01', value: 6.0 },
    { date: '2023-04-03', value: 5.5 },
    { date: '2023-05-25', value: 5.0 },
    { date: '2023-06-19', value: 4.5 },
    { date: '2024-06-01', value: 4.5 },
    { date: '2025-06-01', value: 4.5 },
    { date: '2026-05-01', value: 4.5 },
  ],
  // Huy động 12T Big4 — DỰ PHÒNG khi LIVE (DEPOSIT_BANKS/vietnambiz) lỗi + mốc "năm trước" cho prompt.
  // 2023 đỉnh ~7,4% -> đáy ~4,6-4,7% (2024-25) -> 2026 tăng lên ~5,9% (Big4, đối chiếu vietnambiz 06/2026).
  deposit12m: [
    { date: '2023-01-01', value: 7.4 },
    { date: '2023-06-01', value: 6.8 },
    { date: '2023-12-01', value: 5.3 },
    { date: '2024-06-01', value: 4.7 },
    { date: '2024-12-01', value: 4.7 },
    { date: '2025-06-01', value: 4.6 },
    { date: '2025-12-01', value: 4.7 },
    { date: '2026-03-01', value: 5.4 },
    { date: '2026-06-01', value: 5.9 },
  ],
};

// =============================================================
//  CPI / LẠM PHÁT Việt Nam (NHẬP TAY) — Tổng cục Thống kê (GSO) công bố hằng tháng, KHÔNG có API free.
//  Giá trị = CPI so CÙNG KỲ năm trước (YoY %, "lạm phát" thường nói tới). Phần tử CUỐI = mới nhất.
//  ⚠️ MỐC CUỐI (CPI tháng 5/2026 = 5,6%) theo người dùng cung cấp; cuối 2025–2026 là SỐ GẦN ĐÚNG dựng
//     xu hướng tăng tới 5,6%. HÃY thay bằng số chính thức GSO mỗi tháng (gso.gov.vn) rồi đổi CPI_UPDATED.
//     Dùng để vẽ biểu đồ + tính "lãi suất thực" trong tín hiệu.
// =============================================================
export const CPI_UPDATED = '06/06/2026'; // ngày cập nhật chuỗi CPI dưới (mới nhất: CPI tháng 5/2026 = 5,6%)
export const CPI_HISTORY: RatePoint[] = [
  { date: '2023-01-01', value: 4.89 }, { date: '2023-02-01', value: 4.31 },
  { date: '2023-03-01', value: 3.35 }, { date: '2023-04-01', value: 2.81 },
  { date: '2023-05-01', value: 2.43 }, { date: '2023-06-01', value: 2.0 },
  { date: '2023-07-01', value: 2.06 }, { date: '2023-08-01', value: 2.96 },
  { date: '2023-09-01', value: 3.66 }, { date: '2023-10-01', value: 3.59 },
  { date: '2023-11-01', value: 3.45 }, { date: '2023-12-01', value: 3.58 },
  { date: '2024-01-01', value: 3.37 }, { date: '2024-02-01', value: 3.98 },
  { date: '2024-03-01', value: 3.97 }, { date: '2024-04-01', value: 4.4 },
  { date: '2024-05-01', value: 4.44 }, { date: '2024-06-01', value: 4.34 },
  { date: '2024-07-01', value: 4.36 }, { date: '2024-08-01', value: 3.45 },
  { date: '2024-09-01', value: 2.63 }, { date: '2024-10-01', value: 2.89 },
  { date: '2024-11-01', value: 2.77 }, { date: '2024-12-01', value: 2.94 },
  { date: '2025-01-01', value: 3.63 }, { date: '2025-02-01', value: 2.91 },
  { date: '2025-03-01', value: 3.13 }, { date: '2025-04-01', value: 3.12 },
  { date: '2025-05-01', value: 3.24 }, { date: '2025-06-01', value: 3.57 },
  { date: '2025-07-01', value: 3.7 }, { date: '2025-08-01', value: 3.9 },
  { date: '2025-09-01', value: 4.1 }, { date: '2025-10-01', value: 4.3 },
  { date: '2025-11-01', value: 4.6 }, { date: '2025-12-01', value: 4.8 },
  { date: '2026-01-01', value: 5.0 }, { date: '2026-02-01', value: 5.1 },
  { date: '2026-03-01', value: 5.3 }, { date: '2026-04-01', value: 5.4 },
  { date: '2026-05-01', value: 5.6 },
];
// Dải cho biểu đồ CPI (chuỗi theo THÁNG) — gồm mốc ngắn 1–6 tháng (yêu cầu) + dài.
export const CPI_RANGES: { key: string; label: string; months: number }[] = [
  { key: '1m', label: '1 tháng', months: 1 },
  { key: '2m', label: '2 tháng', months: 2 },
  { key: '3m', label: '3 tháng', months: 3 },
  { key: '6m', label: '6 tháng', months: 6 },
  { key: '1y', label: '1 năm', months: 12 },
  { key: '3y', label: '3 năm', months: 36 },
  { key: 'all', label: 'Tất cả', months: 600 },
];

// Dải thời gian cho biểu đồ USD/VND (tab Lãi suất).
// Giá HIỆN TẠI + %đổi tuần/tháng/năm: currency-api (daily, ~2 năm). BIỂU ĐỒ lịch sử dài: investing.com
// pairId 2214 (tuần ~3 năm + tháng ~10 năm) qua YIELD_SOURCES -> 5N/Tất cả có dữ liệu thật.
export const USDVND_RANGES: { key: string; label: string; months: number }[] = [
  { key: '6m', label: '6 tháng', months: 6 },
  { key: '1y', label: '1 năm', months: 12 },
  { key: '3y', label: '3 năm', months: 36 },
  { key: '5y', label: '5 năm', months: 60 },
  { key: 'all', label: 'Tất cả', months: 600 },
];

// ---- Lợi suất trái phiếu / lãi suất LIVE (tab Lãi suất) ----
// Dải cho biểu đồ lợi suất TPCP. `days` = số ngày lịch lùi về; màn hình tự chọn NGUỒN theo độ dài:
//  • ≤ ~6 tháng  -> dữ liệu THEO NGÀY (P1D ~7-8 tháng) — thấy RÕ cú nhảy trong ngày.
//  • ≤ ~3 năm    -> dữ liệu THEO TUẦN (P1W ~3 năm).
//  • dài hơn     -> dữ liệu THEO THÁNG (P1M ~10 năm) cho 5N/Tất cả.
// Cắt từ chuỗi đã tải, đổi dải KHÔNG gọi mạng lại. (Dải ngắn trùng mốc "Thị trường" cho nhất quán.)
export const YIELD_RANGES: { key: string; label: string; days: number }[] = [
  { key: '1d', label: '1 ngày', days: 1 },
  { key: '1w', label: '1 tuần', days: 7 },
  { key: '2w', label: '2 tuần', days: 14 },
  { key: '1m', label: '1 tháng', days: 30 },
  { key: '3m', label: '3 tháng', days: 91 },
  { key: '6m', label: '6 tháng', days: 182 },
  { key: '1y', label: '1 năm', days: 365 },
  { key: '3y', label: '3 năm', days: 1095 },
  { key: '5y', label: '5 năm', days: 1825 },
  { key: 'all', label: 'Tất cả', days: 100000 },
];

// Dải cho lãi suất trong nước (nhập tay, dữ liệu từ 2023) — không có 5N riêng vì chuỗi ngắn.
export const RATE_RANGES: { key: string; label: string; months: number }[] = [
  { key: '1y', label: '1 năm', months: 12 },
  { key: '3y', label: '3 năm', months: 36 },
  { key: 'all', label: 'Tất cả', months: 600 },
];

// Hệ số đổi giá vàng: 1 lượng = 37,5g; 1 troy oz = 31,1035g -> ~1,20565. Dùng cho quy đổi XAU/oz -> /lượng.
export const OZ_TO_LUONG = 37.5 / 31.1034768;

// Dải cho giá vàng. BIỂU ĐỒ lịch sử dài quy đổi từ investing.com: XAU/USD (pairId 68) × USD/VND (2214)
// -> VND/lượng — dải ≤3 năm vẽ theo TUẦN (~3 năm), 5N/Tất cả theo THÁNG (~10 năm). Giá HIỆN TẠI +
// %đổi tuần/tháng/năm vẫn lấy currency-api (daily) qua getGoldVndSeries. Đổi dải = cắt client (không gọi mạng).
export const GOLD_RANGES: { key: string; label: string; months: number }[] = [
  { key: '6m', label: '6 tháng', months: 6 },
  { key: '1y', label: '1 năm', months: 12 },
  { key: '2y', label: '2 năm', months: 24 },
  { key: '3y', label: '3 năm', months: 36 },
  { key: '5y', label: '5 năm', months: 60 },
  { key: 'all', label: 'Tất cả', months: 600 },
];

// Nguồn chuỗi thời gian từ investing.com (JSON OHLC tuần+tháng, theo pairId) — tải 1 lần, cắt theo dải.
// Dùng cho cả lợi suất TPCP VN và biểu đồ lịch sử dài của USD/VND.
// ⚠️ pairId Việt Nam 10Y (VN10YT=RR) = 29379 — đối chiếu vn.investing.com/rates-bonds/vietnam-10-year-bond-yield.
//    (CẢNH BÁO: 23693 là TRÁI PHIẾU ĐỨC, KHÔNG phải Việt Nam — đừng nhầm.) USD/VND = 2214; Vàng XAU/USD spot = 68.
export interface YieldSource {
  key: string; // 'vn10y' | 'usdvnd' | 'gold' | 'fed'
  label: string;
  source: 'investing' | 'fred';
  id: string; // pairId investing.com | id chuỗi FRED (vd FEDFUNDS)
}
export const YIELD_SOURCES: YieldSource[] = [
  { key: 'vn10y', label: 'Lợi suất TPCP Việt Nam 10 năm', source: 'investing', id: '29379' },
  { key: 'usdvnd', label: 'Tỷ giá USD/VND', source: 'investing', id: '2214' }, // chỉ dùng cho biểu đồ lịch sử dài
  { key: 'gold', label: 'Vàng thế giới (XAU/USD)', source: 'investing', id: '68' }, // ×USD/VND -> VND/lượng (biểu đồ dài)
  // Lãi suất điều hành của FED (Effective Federal Funds Rate) — FRED, CSV theo THÁNG (~70 năm).
  { key: 'fed', label: 'Lãi suất FED (Fed Funds)', source: 'fred', id: 'FEDFUNDS' },
];

// Dải cho biểu đồ lãi suất FED (chuỗi theo THÁNG từ FRED) — cắt client từ chuỗi đã tải.
// Gồm mốc ngắn 1–6 tháng (yêu cầu) — dữ liệu tháng nên 1–2 tháng chỉ vài điểm, vẫn hiện được.
export const FED_RANGES: { key: string; label: string; months: number }[] = [
  { key: '1m', label: '1 tháng', months: 1 },
  { key: '2m', label: '2 tháng', months: 2 },
  { key: '3m', label: '3 tháng', months: 3 },
  { key: '6m', label: '6 tháng', months: 6 },
  { key: '1y', label: '1 năm', months: 12 },
  { key: '3y', label: '3 năm', months: 36 },
  { key: '5y', label: '5 năm', months: 60 },
  { key: 'all', label: 'Tất cả', months: 600 },
];
// Dự phòng khi FRED chặn bot/lỗi mạng (cập nhật tay khi cần) — để thẻ FED luôn có số hiển thị.
export const FED_RATE_FALLBACK = 3.63; // %/năm, đối chiếu fred.stlouisfed.org/series/FEDFUNDS

// ---- TAB QUỸ (ETF + quỹ mở/tổ chức) ----
// Quỹ mở (Dragon Capital, VinaCapital, SSIAM…) LIVE từ Fmarket (POST filter, trả NAV + lợi nhuận theo kỳ).
export const FMARKET_URL = 'https://api.fmarket.vn/res/products/filter';

// Khung thời gian xếp hạng QUỸ MỞ — map sang trường lợi nhuận `productNavChange.navToXMonths` của Fmarket.
// (Fmarket chỉ có lợi nhuận theo THÁNG, không có ngày/tuần như ETF — đây là giới hạn dữ liệu.)
export const FUND_PERIODS: { key: string; label: string; field: string }[] = [
  { key: '1m', label: '1 tháng', field: 'navTo1Months' },
  { key: '3m', label: '3 tháng', field: 'navTo3Months' },
  { key: '6m', label: '6 tháng', field: 'navTo6Months' },
  { key: '12m', label: '1 năm', field: 'navTo12Months' },
  { key: '24m', label: '2 năm', field: 'navTo24Months' },
  { key: '36m', label: '3 năm', field: 'navTo36Months' },
  { key: 'all', label: 'Tất cả', field: 'navToBeginning' },
];

// Khung thời gian cho ETF — tính từ giá điều chỉnh (adClose) tại phiên đầu kỳ. Gồm mốc ngắn (giống tab
// Thị trường) + dài (6 tháng…3 năm). KHÔNG có "Tất cả" vì ngày niêm yết mỗi ETF khác nhau.
export const ETF_PERIODS: { key: string; label: string; days: number }[] = [
  { key: 'day', label: 'Ngày', days: 0 },
  { key: '1w', label: '1 tuần', days: 7 },
  { key: '2w', label: '2 tuần', days: 14 },
  { key: '1m', label: '1 tháng', days: 30 },
  { key: '3m', label: '3 tháng', days: 91 },
  { key: '6m', label: '6 tháng', days: 182 },
  { key: '1y', label: '1 năm', days: 365 },
  { key: '2y', label: '2 năm', days: 730 },
  { key: '3y', label: '3 năm', days: 1095 },
];

// Loại quỹ mở (mã `dataFundAssetType.code` của Fmarket) — sub-tab tách riêng để xếp hạng công bằng.
export const FUND_ASSET_TYPES: { code: string; label: string }[] = [
  { code: 'STOCK', label: 'Cổ phiếu' },
  { code: 'BALANCED', label: 'Cân bằng' },
  { code: 'BOND', label: 'Trái phiếu' },
];

// ETF (giao dịch trên sàn) lấy từ board VNDirect (type:ETF) — hiệu suất theo kỳ dùng chung MARKET_PERIODS.
export const ETF_QUERY_FLOORS = ['HOSE', 'HNX']; // ETF chủ yếu ở HOSE

// Cấu hình "Tín hiệu Giữ tiền ↔ Đầu tư" (lời khuyên đầu tư) — minh bạch & tinh chỉnh được.
// score thành phần ∈ [-1,1]: +1 = thiên về ĐẦU TƯ, -1 = thiên về GIỮ/RÚT tiền.
// TRỤ CỘT = lợi suất TPCP VN 10 năm (mức + xu hướng). Lãi suất thực, đà VN-Index & tỷ giá là yếu tố phụ.
export const SIGNAL = {
  weights: { vn10y: 0.45, realRate: 0.2, momentum: 0.2, fx: 0.15 }, // tổng = 1; VN10Y là trụ cột
  // Lợi suất 10Y: THẤP -> tiền rẻ, định giá tài sản cao -> ĐẦU TƯ (+1); CAO -> giữ tiền (-1).
  vn10yLow: 2.5, // <=2,5%/năm -> +1
  vn10yHigh: 5.0, // >=5,0%/năm -> -1
  vn10yTrendPP: 1.0, // Δ so 1 năm: ±1,0 điểm % -> điều chỉnh ∓ (giới hạn ±0,3); tăng = bất lợi
  // LÃI SUẤT THỰC = lãi gửi 12T − CPI. Dương CAO (gửi tiền lời thật) -> GIỮ tiền (−); ÂM (tiền mất
  // giá vì lạm phát > lãi gửi) -> ĐẦU TƯ vào tài sản (+). ±realRatePP điểm % -> ∓1.
  realRatePP: 3.0,
  fxMonthlyPct: 1.5, // USD/VND đổi ±1,5%/tháng -> ∓1 (USD tăng = VND yếu = bất lợi)
  momentumPct: 6.0, // đà VN-Index ±6% trong cửa sổ -> ±1
};

// Lãi suất điều hành của Ngân hàng Nhà nước (%/năm)
export const POLICY_RATES: PolicyRate[] = [
  { name: 'Lãi suất tái cấp vốn', value: 4.5 },
  { name: 'Lãi suất tái chiết khấu', value: 3.0 },
  { name: 'Trần LS tiền gửi < 6 tháng', value: 4.75 },
  { name: 'Trần LS cho vay ưu tiên', value: 4.0 },
];

// Link mở nhanh để bạn tự kiểm tra / cập nhật
export const SOURCE_LINKS = {
  sbv: 'https://www.sbv.gov.vn',
  goldSjc: 'https://sjc.com.vn/bang-gia-vang',
  vcbFx: 'https://www.vietcombank.com.vn/vi-VN/KHCN/Cong-cu-Tien-ich/Ty-gia',
};
