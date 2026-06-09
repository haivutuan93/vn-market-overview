# Thị Trường VN — App theo dõi đầu tư hàng ngày

App **React Native + Expo thuần** (không cần server backend) giúp bạn xem nhanh mỗi sáng:
chỉ số thị trường, danh mục cổ phiếu, tỷ giá, giá vàng, lãi suất và tin tức chứng khoán/BĐS/vĩ mô.

Mọi dữ liệu được lấy **trực tiếp từ điện thoại** gọi vào các API/RSS công khai. Vì là app native
(không phải web) nên **không bị chặn CORS** — đây chính là lý do không cần backend.

---

## 1. Chạy app lên máy Android (Expo Go)

Mở Terminal trên máy Mac của bạn:

```bash
cd /Users/haivu3/Documents/Project/Trader

# 1) Cài thư viện (chỉ làm 1 lần)
npm install

# 2) Khởi động
npx expo start
```

Trên điện thoại Android (đã cắm cáp hoặc cùng mạng Wi-Fi với Mac):

1. Cài **Expo Go** từ Google Play.
2. Mở Expo Go → quét mã QR hiện trên Terminal (hoặc bấm `a` trong Terminal nếu máy đã bật USB
   debugging để mở thẳng).
3. App tải vài giây rồi chạy. Kéo màn hình xuống để làm mới dữ liệu.

> Nếu QR không kết nối được (khác mạng), chạy `npx expo start --tunnel`.

---

## 2. Bạn nên theo dõi thông tin gì? (định hướng)

Đây là bộ thông tin quan trọng nhất cho nhà đầu tư **chứng khoán + bất động sản** ở VN, đã được
đưa vào app theo thứ tự ưu tiên:

**Bắt buộc xem mỗi ngày**
- **VN-Index + thanh khoản (KLGD)**: nhịp chung của thị trường. Index tăng nhưng thanh khoản
  thấp ⇒ cẩn trọng.
- **Tỷ giá USD/VND**: tỷ giá căng → áp lực lên lãi suất, khối ngoại dễ bán ròng. Rất quan trọng.
- **Lãi suất** (điều hành của SBV + tiết kiệm 12 tháng các NH lớn): "giá của tiền". Lãi suất thấp
  → dòng tiền chảy vào chứng khoán & BĐS; lãi suất tăng → ngược lại. Đây là biến số số 1 cho BĐS.
- **Tin vĩ mô & chính sách**: tín dụng, room tín dụng, luật đất đai/nhà ở, đầu tư công, FDI.

**Nên xem để ra quyết định tốt hơn**
- **Danh mục cổ phiếu của bạn**: giá, % thay đổi, xu hướng ngắn hạn (sparkline).
- **Giá vàng**: kênh trú ẩn, phản ánh tâm lý & kỳ vọng lạm phát.
- **Tin ngành BĐS**: phát hành trái phiếu, pháp lý dự án, tồn kho, lãi suất vay mua nhà.
- **Khối ngoại mua/bán ròng** (nâng cao — xem mục mở rộng bên dưới).

**Nguyên tắc**: đừng đọc quá nhiều tin nhiễu. Mỗi sáng xem 3 thứ trước tiên —
*VN-Index & thanh khoản → tỷ giá & lãi suất → 5 tin nóng nhất* — rồi mới tới danh mục.

---

## 3. Nguồn dữ liệu

| Nhóm | Nguồn | Cập nhật |
|---|---|---|
| Chỉ số & cổ phiếu | TCBS API (chính), VNDirect dchart (dự phòng) | Trực tiếp (live) |
| Tỷ giá | open.er-api.com (chính), currency-api (dự phòng) | Trực tiếp (live) |
| Giá vàng | BTMC API (best-effort) | Trực tiếp, có thể trống → bấm xem SJC |
| Tin tức | RSS CafeF + VnExpress | Trực tiếp (live) |
| Lãi suất tiết kiệm & điều hành | **Nhập tay** trong `src/config.ts` | Bạn cập nhật định kỳ |

Lãi suất ngân hàng VN không có API miễn phí ổn định, nên app dùng bảng số liệu nhập tay (kèm
ngày cập nhật) + link mở nhanh website SBV/SJC/Vietcombank để bạn đối chiếu.

---

## 4. Tùy chỉnh

Mở `src/config.ts`:

- **Danh mục mặc định**: sửa `DEFAULT_WATCHLIST` (hoặc thêm/xoá mã ngay trong app, tab Cổ phiếu →
  "Sửa"; danh mục được lưu vào máy).
- **Ngoại tệ hiển thị**: `FX_CURRENCIES`.
- **Nguồn tin RSS**: `NEWS_CATEGORIES` (thêm feed CafeF/VnExpress khác).
- **Cập nhật lãi suất**: sửa `DEPOSIT_RATES`, `POLICY_RATES` và đổi `RATES_UPDATED` sang ngày bạn
  cập nhật. Nên rà soát ~2–4 tuần/lần theo website ngân hàng.

---

## 5. Cấu trúc mã nguồn

```
App.tsx                 Khung app: header, 4 tab, kéo-làm-mới
src/
  config.ts             ⭐ Cấu hình trung tâm (sửa ở đây)
  theme.ts              Màu sắc, spacing
  types.ts              Kiểu dữ liệu
  hooks/useDashboard.ts Quản lý toàn bộ dữ liệu + watchlist
  services/
    http.ts             fetch có timeout
    stocks.ts           TCBS + VNDirect
    news.ts             Đọc & phân tích RSS
    rates.ts            Tỷ giá + vàng + lãi suất
  screens/              4 màn: Tổng quan / Cổ phiếu / Lãi suất / Tin tức
  components/           Sparkline, thẻ chỉ số, dòng cổ phiếu, item tin...
  utils/                format số/ngày kiểu VN, lưu watchlist
```

---

## 6. Hướng mở rộng (khi cần)

- **Khối ngoại mua/bán ròng, định giá P/E, cổ tức**: TCBS có thêm endpoint
  `tcanalysis/v1/ticker/<MÃ>/...` — bổ sung vào `services/stocks.ts`.
- **Thông báo đẩy hàng sáng**: dùng `expo-notifications` đặt lịch local lúc 8h sáng tóm tắt
  index + tin nóng (không cần server).
- **Widget/cron ở mức trợ lý**: có thể nhờ trợ lý gửi *bản tin sáng* qua Cowork mỗi ngày song song
  với app.

---

## 7. Khắc phục sự cố

- **Không có dữ liệu cổ phiếu**: ngoài giờ giao dịch một số API trả ít dữ liệu; kéo làm mới. Mạng
  công ty/VPN đôi khi chặn API tài chính — thử 4G.
- **Mục vàng trống**: nguồn best-effort có thể tạm lỗi → app hiện link bảng giá SJC chính thức.
- **App không tải được trên Expo Go**: chạy `npx expo start -c` (xoá cache) rồi quét lại QR.

> Số liệu chỉ để tham khảo, không phải khuyến nghị đầu tư.
