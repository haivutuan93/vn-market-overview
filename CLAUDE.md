# CLAUDE.md

Hướng dẫn cho Claude (và lập trình viên) khi làm việc trong repo này.

## Tổng quan

App **"Thị Trường VN"** — dashboard đầu tư hàng ngày cho thị trường chứng khoán & BĐS Việt Nam.
**React Native + Expo thuần, KHÔNG có backend.** Mọi dữ liệu được gọi trực tiếp từ thiết bị tới
API/RSS công khai. Vì là app native (không phải web) nên **không bị chặn CORS** — đó là lý do
không cần server.

- Expo SDK **56** (`~56.0.8`), React Native `0.85.3`, React `19.2.3`, TypeScript (strict).
- Thư viện native (đều tương thích Expo Go): `react-native-svg@15.15.4`,
  `@react-native-async-storage/async-storage@2.2.0`, `@expo/vector-icons@15.1.1`,
  `react-native-webview@13.16.1` (đọc bài báo ngay trong app — `components/ArticleViewer.tsx`).
- Entry: `index.ts` → `App.tsx`. Điều hướng bằng **state**, KHÔNG dùng thư viện navigation.

## Lệnh thường dùng

```bash
npm install              # cài deps (lần đầu)
npx expo start           # chạy dev server → quét QR bằng Expo Go
npx expo start -c        # chạy + xoá cache (khi lỗi bundle lạ)
npx tsc --noEmit         # kiểm tra kiểu TypeScript
bash start.sh            # script tiện: install (nếu cần) + expo start --android
# Build + cài APK chạy ĐỘC LẬP lên điện thoại (chi tiết/lần đầu: xem mục Build & Run → B):
ANDROID_HOME=$HOME/Library/Android/sdk ./android/gradlew -p android :app:assembleRelease -PreactNativeArchitectures=arm64-v8a --no-daemon
ANDROID_ADB_SERVER_PORT=5038 adb -s b9e3da4e install -r android/app/build/outputs/apk/release/app-release.apk
```

## Build & Run lên điện thoại

Có 3 cách tuỳ mục đích:
- **(A) Expo Go** — lặp UI nhanh khi dev (quét QR, hot reload); xem mục A.
- **(B) APK release standalone** — ⭐ để **dùng hằng ngày trên điện thoại như app thật**: chạy độc lập
  (không cần Metro), data tải được cả trên 4G nhờ fix IPv4; xem mục B.
- **(C) EAS cloud** — build `.apk` trên cloud, không cần Android SDK ở máy (ở cuối mục B).

### A. Expo Go (dev nhanh — không build native)
1. Cài **Expo Go** từ Google Play lên điện thoại.
2. **Qua Wi-Fi (chắc ăn nhất):** `npx expo start` → quét QR (điện thoại & máy tính cùng Wi-Fi).
   Khác mạng thì dùng `npx expo start --tunnel`.
3. **Qua cáp USB:** bật *Developer options* → *USB debugging* (+ *Install via USB* trên ColorOS),
   cắm cáp chọn chế độ *Truyền tệp*, cần `adb` (`brew install android-platform-tools`), rồi
   `npx expo start --android` (hoặc `bash start.sh`) để mở thẳng trên máy.

> ⚠️ **Trên Oppo Find N5, Expo Go KHÔNG tải được dữ liệu** (mạng của máy hỏng IPv6 → okhttp của Expo Go
> thử IPv6 trước, treo ~8-10s rồi timeout). Expo Go không sửa được điều này → muốn **dùng thật trên
> máy** phải build **APK release** (mục B, bản đó ép IPv4). Expo Go vẫn ổn để xem UI trên máy ảo hoặc
> mạng có IPv6 tốt.

> Expo Go luôn hỗ trợ **SDK mới nhất**. Repo đang ở SDK 56; nếu Expo Go trên máy yêu cầu SDK khác,
> nâng cấp bằng `npx expo install expo@latest && npx expo install --fix`.

### B. Build APK standalone (release) — ⭐ cài thẳng, chạy độc lập, KHÔNG cần Metro/Expo Go
Cách để app **chạy hằng ngày trên điện thoại như app bình thường** (kể cả 4G). Repo đã có sẵn thư mục
native `android/` + config plugin `plugins/withIpv4Dns.js` (ép app dùng IPv4 — xem ghi chú cuối mục).

> ⚠️ **Phải là bản RELEASE, KHÔNG phải debug.** `npx expo run:android` / `assembleDebug` ra APK debug
> **không nhúng mã JS** (tải JS từ Metro lúc chạy). Không bật Metro → app **màn hình trắng**, logcat báo
> `Unable to load script`. Bản **release** nhúng sẵn JS (Hermes) nên chạy một mình, không cần Metro.

Cần **Android SDK** + **JDK 21** (máy này đã có SDK ở `~/Library/Android/sdk`, không cần mở Android
Studio). Gradle wrapper đã ghim **8.14.3** (bản 9.x lỗi Kotlin plugin).

```bash
# 0) (chỉ 1 lần) trỏ Gradle tới SDK — thiếu file này build báo "SDK location not found":
echo "sdk.dir=$HOME/Library/Android/sdk" > android/local.properties

# 1) Build APK release (~5 phút, chỉ arm64-v8a cho nhanh):
ANDROID_HOME=$HOME/Library/Android/sdk \
  ./android/gradlew -p android :app:assembleRelease -PreactNativeArchitectures=arm64-v8a --no-daemon
#   → ra: android/app/build/outputs/apk/release/app-release.apk (~30 MB)

# 2) Cài lên điện thoại qua USB (cài đè, GIỮ watchlist — vì cùng debug keystore):
ANDROID_ADB_SERVER_PORT=5038 adb -s b9e3da4e install -r \
  android/app/build/outputs/apk/release/app-release.apk
```
- `ANDROID_ADB_SERVER_PORT=5038` + `-s b9e3da4e` là **riêng máy này** (cổng adb mặc định 5037 bị chiếm;
  `b9e3da4e` là serial Oppo Find N5). Máy/điện thoại khác: bỏ 2 cái đó, hoặc xem serial bằng `adb devices`.
- APK ký bằng **debug keystore** (`android/app/build.gradle`) → copy `app-release.apk` sang máy khác bấm
  cài trực tiếp được; cài đè bản cũ không cần gỡ.
- **Vì sao cần fix IPv4:** nhiều mạng VN hỏng IPv6 → okhttp thử IPv6 trước, treo ~8-10s, vượt timeout →
  app báo "không tải được". `withIpv4Dns` lọc DNS chỉ trả IPv4 nên data tải bình thường. CHỈ có tác dụng
  ở bản build (B), KHÔNG áp dụng cho Expo Go.
- Sau khi sửa code: `npx tsc --noEmit` → chạy lại lệnh (1) build + (2) cài.
- **KHÔNG** chạy lại `expo prebuild` nếu không cần — sẽ tạo lại config native từ `app.json`, dễ làm hỏng
  thiết lập đang chạy tốt. Cứ build thẳng bằng `gradlew` như trên.

**Cách khác** (debug qua Metro để dev native, hoặc build trên cloud bằng EAS):
```bash
npx expo run:android                 # build & cài APK debug qua USB (local)
# hoặc build trên cloud bằng EAS:
npm i -g eas-cli && eas login
eas build -p android --profile preview   # ra file .apk để tải về cài
```
Nếu thêm thư viện native KHÔNG có trong Expo Go → bắt buộc dùng hướng B.

> ⚠️ KHÔNG thêm `"jsEngine": "jsc"` vào `app.json`. Để mặc định (Hermes) cho thiết bị.
> (Khi verify trong sandbox Linux từng tạm bật JSC vì binary `hermesc` không chạy được ở đó —
> không liên quan tới thiết bị thật.)

## Kiến trúc & luồng dữ liệu

```
index.ts → App.tsx
  App.tsx            Khung: header, 4 tab (state-based), ScrollView + kéo-làm-mới, tab bar dưới
  src/
    config.ts        ⭐ Cấu hình trung tâm: chỉ số, watchlist, ngoại tệ, feed RSS, bảng lãi suất
    theme.ts         Màu (giao diện tối), spacing, changeColor()
    types.ts         Bar, Quote, NewsArticle, FxRate, GoldPrice, DepositRate, PolicyRate
    hooks/useDashboard.ts   ⭐ "Bộ não": fetch song song, quản lý state + watchlist, refresh
    services/
      http.ts        fetchWithTimeout / fetchJson / fetchText
      stocks.ts      TCBS (chính) → VNDirect dchart (dự phòng). getIndexQuotes/getWatchlistQuotes
      news.ts        Tải & PARSE RSS thủ công (regex, xử lý CDATA). getNews/getHeadlines
      rates.ts       FX (open.er-api → currency-api), vàng BTMC (best-effort), re-export lãi suất
    screens/         OverviewScreen, StocksScreen, RatesScreen, NewsScreen (nhận prop `d: Dashboard`)
    components/      Sparkline (SVG), common.tsx (Card/SectionHeader/SegmentedTabs/ChangeBadge/
                     Loading/ErrorBox), IndexCard, StockRow, NewsItem
    utils/           format.ts (số/ngày kiểu VN), storage.ts (AsyncStorage cho watchlist)
```

Luồng: `App` gọi `useDashboard()` → trả về object `Dashboard` (data + hàm) → truyền xuống các
screen qua prop `d`. `loadCore()` fetch song song chỉ số/danh mục/FX/vàng/headline; tin tức theo
danh mục được fetch lười (lazy) và cache trong `useDashboard`.

## Quy ước code

- **TypeScript strict.** Mỗi service fetch trả data hoặc giá trị "lỗi an toàn" (vd `getQuote` trả
  `error:true` thay vì throw) để UI hiện trạng thái lỗi + cho kéo làm mới, không crash.
- **Định dạng số kiểu VN** (`utils/format.ts`): nghìn = `.`, thập phân = `,`. Dùng `formatPrice`,
  `formatPct`, `formatVnd`, `formatVolume`, `timeAgo`.
- **Giá cổ phiếu** hiển thị theo đơn vị **nghìn đồng** (chuẩn bảng giá VN, vd 27,50).
- Giao diện tối; màu tăng/giảm/tham chiếu lấy từ `theme.changeColor()`.
- Icon: `@expo/vector-icons` (Ionicons). Khi đổi icon, dùng tên Ionicons hợp lệ.

## Nguồn dữ liệu — LIVE vs NHẬP TAY (quan trọng)

| Nhóm | Trạng thái | Sửa ở đâu |
|---|---|---|
| Chỉ số, cổ phiếu (TCBS/VNDirect) | LIVE | `services/stocks.ts` |
| Tỷ giá (open.er-api / currency-api) | LIVE | `services/rates.ts` |
| Tin tức (RSS CafeF/VnExpress + Google News search) | LIVE, **đã lọc theo từ khoá** | feed + `include`/`exclude`/`and` trong `config.ts` |
| Giá vàng (BTMC) | best-effort, có thể trống | `services/rates.ts` |
| **Lãi suất tiết kiệm & điều hành** | **NHẬP TAY** | `config.ts`: `DEPOSIT_RATES`, `POLICY_RATES`, `RATES_UPDATED` |

Lãi suất VN không có API miễn phí ổn định → cập nhật tay trong `config.ts` và đổi `RATES_UPDATED`.

## Việc hay làm

- **Đổi/ thêm mã theo dõi:** sửa `DEFAULT_WATCHLIST` trong `config.ts` (hoặc trong app, tab Cổ
  phiếu → "Sửa"; lưu vào máy qua AsyncStorage).
- **Tin tức (3 tab tập trung):** `NEWS_CATEGORIES` (`config.ts`) = `macro` (**Lãi suất** — xoáy sâu vào
  lãi suất của **SBV/NHNN**: điều hành/tái cấp vốn, OMO/tín phiếu, liên ngân hàng, room tín dụng +
  lợi suất/TPCP VN; Fed/lạm phát/tỷ giá giữ nhẹ; chặn tin giá vàng/dầu), `social-housing`
  (**NOXH Hà Nội** — nhà ở xã hội + khu đô thị đa mục tiêu/đại đô thị, CHỈ ở Hà Nội), `danang` (**BĐS Đà Nẵng** — BĐS + quy hoạch/hạ tầng/
  FTZ/trung tâm tài chính… tác động trực tiếp giá nhà). Mỗi tab có `feeds` + bộ lọc `include` (khớp
  HOẶC), `exclude` (loại bỏ), và `and` (mảng các nhóm; bài phải khớp ≥1 từ ở MỖI nhóm — dùng để ràng
  "chủ đề VÀ địa phương", vd NOXH **và** Hà Nội, topic **và** Đà Nẵng). Dùng `gnews('từ khoá')` để thêm
  feed Google News cho chủ đề ngách. Quy tắc khớp ở `services/news.ts` (`matchCategory`): từ khoá **có
  dấu** → khớp CÓ dấu (vd `đà nẵng` ≠ "đa năng"); từ khoá **ASCII** (fed, noxh) → khớp KHÔNG dấu. Tránh
  keyword quá ngắn/rộng dính nhầm (vd `cầu` dính "nhu cầu/yêu cầu" — đã bỏ; `usd` dính "… triệu USD").
  Khử trùng ở `dedupeSort`: bỏ trùng link + tiêu đề (đã chuẩn hoá) + **gần-trùng** (tập từ chứa ≥85% ⇒
  cùng 1 tin khác chữ chút, vd cụm "lãi suất … 11%"). Hạ ngưỡng 0,85 nếu muốn gộp mạnh tay hơn.
- **Đọc bài trong app:** bấm 1 tin → `App.tsx` set state `article` → hiện overlay `ArticleViewer`
  (WebView full màn hình, header có quay lại/tải lại/mở ngoài; nút back cứng Android = đóng). `NewsItem`
  nhận prop `onOpen` và KHÔNG mở trình duyệt ngoài nữa. Thêm thư viện native → phải **khởi động lại**
  Metro (`npx expo start -c`), reload nóng không nạp được package mới.
- **Thêm dữ liệu cổ phiếu** (P/E, cổ tức, khối ngoại): bổ sung endpoint TCBS
  `tcanalysis/v1/ticker/<MÃ>/...` trong `services/stocks.ts`.
- **Sau khi sửa:** chạy `npx tsc --noEmit` để chắc không lỗi kiểu trước khi reload trên máy.

## Lưu ý

- Ngoài giờ giao dịch, API cổ phiếu có thể trả ít dữ liệu — bình thường.
- Mạng công ty/VPN đôi khi chặn API tài chính → thử 4G.
- Tài liệu cho người dùng cuối: xem `README.md`.
