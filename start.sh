#!/usr/bin/env bash
# Chạy app "Thị Trường VN" lên điện thoại Android đang cắm USB (hoặc cùng Wi-Fi).
# Cách dùng:  bash start.sh        (hoặc ./start.sh sau khi chmod +x)
set -e
cd "$(dirname "$0")"

echo "==> Thư mục: $(pwd)"

# 1) Cài thư viện nếu chưa có
if [ ! -d node_modules ]; then
  echo "==> Lần đầu chạy: đang cài thư viện (npm install)…"
  npm install
fi

# 2) Kiểm tra điện thoại qua adb (nếu có adb)
if command -v adb >/dev/null 2>&1; then
  echo "==> Thiết bị Android đang kết nối:"
  adb devices | grep -w "device" || echo "   (chưa thấy máy — kiểm tra cáp & bật USB debugging)"
fi

# 3) Khởi động Expo và mở thẳng trên máy đang cắm USB.
#    Nếu chưa có Expo Go trên máy, hãy cài từ Play Store rồi chạy lại,
#    hoặc bỏ '--android' để quét QR thủ công.
echo "==> Khởi động Expo (mở trên máy Android)…"
npx expo start --android
