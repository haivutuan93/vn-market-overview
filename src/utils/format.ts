// Định dạng số/ngày theo chuẩn Việt Nam (ngăn cách nghìn = '.', thập phân = ',').

export function formatNum(value: number | null | undefined, decimals = 0): string {
  if (value === null || value === undefined || isNaN(value)) return '—';
  const fixed = Math.abs(value).toFixed(decimals);
  const [intPart, decPart] = fixed.split('.');
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const sign = value < 0 ? '-' : '';
  return sign + grouped + (decPart ? ',' + decPart : '');
}

// Giá / điểm số (2 chữ số thập phân).
export function formatPrice(value: number | null | undefined): string {
  return formatNum(value, 2);
}

// Phần trăm, luôn kèm dấu +/-.
export function formatPct(value: number | null | undefined): string {
  if (value === null || value === undefined || isNaN(value)) return '—';
  const s = value > 0 ? '+' : '';
  return s + formatNum(value, 2) + '%';
}

// Thay đổi tuyệt đối, kèm dấu.
export function formatChange(value: number | null | undefined): string {
  if (value === null || value === undefined || isNaN(value)) return '—';
  const s = value > 0 ? '+' : '';
  return s + formatNum(value, 2);
}

// Số tiền VND (số nguyên + ' đ').
export function formatVnd(value: number | null | undefined): string {
  if (value === null || value === undefined || isNaN(value)) return '—';
  return formatNum(Math.round(value), 0) + ' đ';
}

// Khối lượng dạng rút gọn: tỷ / triệu / nghìn.
export function formatVolume(value: number | null | undefined): string {
  if (value === null || value === undefined || isNaN(value) || value === 0) return '—';
  if (value >= 1e9) return formatNum(value / 1e9, 2) + ' tỷ';
  if (value >= 1e6) return formatNum(value / 1e6, 2) + ' tr';
  if (value >= 1e3) return formatNum(value / 1e3, 1) + ' N';
  return formatNum(value, 0);
}

// Tiền dạng tỷ đồng (dùng cho giá trị giao dịch / dòng tiền).
export function formatTy(value: number | null | undefined): string {
  if (value === null || value === undefined || isNaN(value) || value === 0) return '—';
  const ty = value / 1e9;
  if (ty >= 1000) return formatNum(ty / 1000, 2) + ' nghìn tỷ';
  return formatNum(ty, ty >= 100 ? 0 : 1) + ' tỷ';
}

// Thời gian tương đối từ timestamp (ms).
export function timeAgo(ts: number): string {
  if (!ts || isNaN(ts)) return '';
  const diff = Date.now() - ts;
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'Vừa xong';
  if (min < 60) return `${min} phút trước`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} giờ trước`;
  const day = Math.floor(hr / 24);
  if (day === 1) return 'Hôm qua';
  if (day < 7) return `${day} ngày trước`;
  const d = new Date(ts);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}`;
}

// Giờ phút hiện tại (HH:mm) — dùng cho dòng "cập nhật lúc".
export function nowHHmm(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// Ngày dạng "Thứ ..., dd/mm/yyyy"
export function todayLabel(): string {
  const d = new Date();
  const days = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${days[d.getDay()]}, ${dd}/${mm}/${d.getFullYear()}`;
}
