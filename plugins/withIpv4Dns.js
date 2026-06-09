// Config plugin: ép app dùng IPv4 cho mọi request HTTP.
// Lý do: nhiều mạng VN (mobile/WiFi) hỏng IPv6 -> okhttp của React Native thử IPv6 trước, treo
// ~8-10s rồi mới sang IPv4 -> vượt timeout -> tải dữ liệu lỗi. (Các app như Chrome dùng
// "Happy Eyeballs" nên không bị.) Lọc DNS chỉ trả IPv4 để bỏ qua hẳn IPv6 hỏng.
// Chỉ có tác dụng ở bản BUILD (expo run:android / EAS) — KHÔNG áp dụng được trong Expo Go.
const { withMainApplication } = require('@expo/config-plugins');

const IMPORTS = [
  'import com.facebook.react.modules.network.OkHttpClientProvider',
  'import com.facebook.react.modules.network.OkHttpClientFactory',
  'import okhttp3.Dns',
  'import okhttp3.OkHttpClient',
  'import java.net.Inet4Address',
  'import java.net.InetAddress',
].join('\n');

const INJECT = `
    // [withIpv4Dns] Ép IPv4: bỏ qua IPv6 hỏng trên nhiều mạng VN.
    OkHttpClientProvider.setOkHttpClientFactory(object : OkHttpClientFactory {
      override fun createNewNetworkModuleClient(): OkHttpClient {
        return OkHttpClientProvider.createClientBuilder()
          .dns(object : Dns {
            override fun lookup(hostname: String): List<InetAddress> {
              val all = Dns.SYSTEM.lookup(hostname)
              val v4 = all.filter { it is Inet4Address }
              return if (v4.isNotEmpty()) v4 else all
            }
          })
          .build()
      }
    })`;

module.exports = function withIpv4Dns(config) {
  return withMainApplication(config, (cfg) => {
    let c = cfg.modResults.contents;
    if (c.includes('withIpv4Dns')) return cfg; // đã chèn rồi

    // 1) Thêm import sau dòng `package ...`
    c = c.replace(/^(package .*)$/m, `$1\n\n${IMPORTS}`);

    // 2) Chèn ngay sau super.onCreate() trong onCreate()
    if (/super\.onCreate\(\)/.test(c)) {
      c = c.replace(/(super\.onCreate\(\)\s*\n)/, `$1${INJECT}\n`);
    }

    cfg.modResults.contents = c;
    return cfg;
  });
};
