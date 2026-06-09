// Tin tức từ RSS (CafeF, VnExpress). Parser tự viết, không cần thư viện ngoài.
import { NewsArticle } from '../types';
import { NEWS_CATEGORIES, Feed, NewsCategory } from '../config';
import { fetchText, fetchWithTimeout } from './http';

const MONTHS: Record<string, number> = {
  Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5,
  Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
};

// Parse pubDate kiểu RFC-822: "Sun, 31 May 26 14:06:00 +0700"
function parseDate(s: string): number {
  if (!s) return 0;
  const m = s.match(/(\d{1,2})\s+(\w{3})\s+(\d{2,4})\s+(\d{2}):(\d{2}):(\d{2})\s*([+-]\d{4})?/);
  if (m) {
    const day = parseInt(m[1], 10);
    const mon = MONTHS[m[2]] ?? 0;
    let year = parseInt(m[3], 10);
    if (year < 100) year += 2000;
    const hh = parseInt(m[4], 10);
    const mm = parseInt(m[5], 10);
    const ss = parseInt(m[6], 10);
    let offsetMin = 0;
    if (m[7]) {
      const sign = m[7][0] === '-' ? -1 : 1;
      offsetMin = sign * (parseInt(m[7].slice(1, 3), 10) * 60 + parseInt(m[7].slice(3, 5), 10));
    }
    const utc = Date.UTC(year, mon, day, hh, mm, ss) - offsetMin * 60000;
    if (!isNaN(utc)) return utc;
  }
  const fallback = Date.parse(s);
  return isNaN(fallback) ? 0 : fallback;
}

function decodeCdata(s: string): string {
  const m = s.match(/<!\[CDATA\[([\s\S]*?)\]\]>/);
  return m ? m[1] : s;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(parseInt(d, 10)))
    .replace(/&amp;/g, '&');
}

function stripHtml(s: string): string {
  return decodeEntities(decodeCdata(s).replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function pick(block: string, tag: string): string {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const m = block.match(re);
  return m ? m[1] : '';
}

function pickImage(block: string, descRaw: string): string | undefined {
  const inDesc = decodeCdata(descRaw).match(/<img[^>]+src=["']([^"']+)["']/i);
  if (inDesc) return inDesc[1];
  const enclosure = block.match(/<enclosure[^>]+url=["']([^"']+)["']/i);
  if (enclosure) return enclosure[1];
  const media = block.match(/<media:content[^>]+url=["']([^"']+)["']/i);
  if (media) return media[1];
  return undefined;
}

function parseRss(xml: string, source: string, category: string): NewsArticle[] {
  const blocks = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
  const out: NewsArticle[] = [];
  for (const block of blocks) {
    let title = decodeEntities(decodeCdata(pick(block, 'title'))).trim();
    const link = decodeEntities(decodeCdata(pick(block, 'link'))).trim();
    if (!title || !link) continue;
    const pubDate = pick(block, 'pubDate').trim();
    const descRaw = pick(block, 'description');
    // Google News để tên báo trong <source> và lặp lại ở đuôi tiêu đề "… - Tên báo".
    // -> Dùng nguồn thật thay cho "Google News", và cắt đuôi cho tiêu đề gọn.
    const itemSource = decodeEntities(decodeCdata(pick(block, 'source'))).trim();
    const finalSource = itemSource || source;
    if (itemSource && title.endsWith(' - ' + itemSource)) {
      title = title.slice(0, -(itemSource.length + 3)).trim();
    }
    // Google News để URL báo gốc ở thuộc tính <source url="..."> -> dùng suy ra domain cho logo báo.
    const sourceUrlM = block.match(/<source[^>]+url=["']([^"']+)["']/i);
    out.push({
      title,
      link,
      pubDate,
      pubTs: parseDate(pubDate),
      image: pickImage(block, descRaw),
      snippet: stripHtml(descRaw),
      source: finalSource,
      sourceUrl: sourceUrlM ? sourceUrlM[1].trim() : undefined,
      category,
    });
  }
  return out;
}

async function fetchFeed(feed: Feed, category: string): Promise<NewsArticle[]> {
  try {
    const xml = await fetchText(feed.url);
    return parseRss(xml, feed.source, category);
  } catch {
    return [];
  }
}

// ----- Lọc tin theo từ khoá -----
// Bỏ dấu tiếng Việt + chữ thường. Tự xử lý cả NFC lẫn NFD nên KHÔNG phụ thuộc String.normalize
// (Hermes có thể không hỗ trợ đầy đủ).
function foldVi(s: string): string {
  return s
    .toLowerCase()
    .replace(/đ/g, 'd')
    .replace(/[àáạảãâầấậẩẫăằắặẳẵ]/g, 'a')
    .replace(/[èéẹẻẽêềếệểễ]/g, 'e')
    .replace(/[ìíịỉĩ]/g, 'i')
    .replace(/[òóọỏõôồốộổỗơờớợởỡ]/g, 'o')
    .replace(/[ùúụủũưừứựửữ]/g, 'u')
    .replace(/[ỳýỵỷỹ]/g, 'y')
    .replace(/[̀-̛̣̃̆̉]/g, ''); // bỏ dấu tổ hợp (dạng NFD)
}

const HAS_DIACRITIC =
  /[ăâđêôơưàáạảãằắặẳẵầấậẩẫèéẹẻẽềếệểễìíịỉĩòóọỏõồốộổỗờớợởỡùúụủũừứựửữỳýỵỷỹ]/;

// Khớp 1 từ khoá với (tiêu đề + mô tả) của bài.
//  • Từ khoá CÓ dấu -> khớp CÓ dấu (vd "đà nẵng" KHÔNG dính "đa năng"/"đã nâng").
//  • Từ khoá ASCII  -> khớp KHÔNG dấu cho linh hoạt (vd "fed", "noxh", "gdp").
function hit(rawLower: string, folded: string, kw: string): boolean {
  const k = kw.toLowerCase();
  return HAS_DIACRITIC.test(k) ? rawLower.includes(k) : folded.includes(foldVi(k));
}

function matchCategory(a: NewsArticle, cat: NewsCategory): boolean {
  if (!cat.include?.length && !cat.exclude?.length && !cat.and?.length) return true;
  const text = a.title + ' ' + a.snippet;
  const rawLower = text.toLowerCase();
  const folded = foldVi(text);
  if (cat.exclude?.some((k) => hit(rawLower, folded, k))) return false;
  if (cat.include?.length && !cat.include.some((k) => hit(rawLower, folded, k))) return false;
  // Mỗi nhóm trong `and` phải có ÍT NHẤT 1 từ khoá khớp (ràng "chủ đề VÀ địa phương").
  if (cat.and?.length && !cat.and.every((group) => group.some((k) => hit(rawLower, folded, k)))) return false;
  return true;
}

// Tải các feed của danh mục rồi áp bộ lọc từ khoá include/exclude.
async function collect(cat: NewsCategory, feeds: Feed[]): Promise<NewsArticle[]> {
  const results = await Promise.all(feeds.map((f) => fetchFeed(f, cat.label)));
  return results.flat().filter((a) => matchCategory(a, cat));
}

// Tách tiêu đề thành tập "từ" đã chuẩn hoá (bỏ dấu, bỏ ký tự đặc biệt, bỏ từ 1 ký tự) — để so trùng.
function titleTokens(title: string): string[] {
  return foldVi(title)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter((w) => w.length >= 2);
}

// 2 bài coi là TRÙNG nếu phần lớn từ của bài ngắn hơn nằm trong bài kia — bắt các tiêu đề
// "cùng 1 tin, khác chữ chút" (vd "lãi suất liên ngân hàng vọt lên 11%" xuất hiện ở nhiều báo).
function isNearDup(tokens: string[], kept: Set<string>[]): boolean {
  const a = new Set(tokens);
  if (a.size < 5) return false; // tiêu đề quá ngắn -> chỉ dựa vào trùng y hệt, tránh gộp nhầm
  for (const b of kept) {
    const minSize = Math.min(a.size, b.size);
    if (minSize < 5) continue;
    let shared = 0;
    for (const t of a) if (b.has(t)) shared++;
    if (shared / minSize >= 0.85) return true;
  }
  return false;
}

function dedupeSort(articles: NewsArticle[], limit: number): NewsArticle[] {
  const seenLink = new Set<string>();
  const seenTitle = new Set<string>();
  const keptTokens: Set<string>[] = [];
  const unique: NewsArticle[] = [];
  for (const a of articles) {
    const tokens = titleTokens(a.title);
    const tkey = tokens.join(' ');
    // Loại trùng theo link, theo tiêu đề (đã chuẩn hoá), VÀ theo gần-trùng (cùng tin, khác chữ chút).
    if (!tkey || seenLink.has(a.link) || seenTitle.has(tkey)) continue;
    if (isNearDup(tokens, keptTokens)) continue;
    seenLink.add(a.link);
    seenTitle.add(tkey);
    keptTokens.push(new Set(tokens));
    unique.push(a);
  }
  unique.sort((a, b) => b.pubTs - a.pubTs);
  return unique.slice(0, limit);
}

// Tin theo danh mục (gộp + lọc các feed của danh mục đó).
// limit cao (120) = giữ cả "pool" sau lọc/khử trùng để UI phân trang client-side (20 bài/lần).
// (RSS không có page/offset -> tải 1 mẻ rồi lộ dần; tăng limit KHÔNG tốn thêm mạng vì đã tải hết feed.)
export async function getNews(categoryKey: string, limit = 120): Promise<NewsArticle[]> {
  const cat = NEWS_CATEGORIES.find((c) => c.key === categoryKey);
  if (!cat) return [];
  const articles = await collect(cat, cat.feeds);
  return dedupeSort(articles, limit);
}

// Tin nổi bật cho màn Tổng quan: trộn cả 3 chủ đề (vĩ mô + nhà ở xã hội + BĐS Đà Nẵng).
// Mỗi danh mục chỉ lấy feed ĐẦU (ưu tiên feed có ảnh) cho nhẹ, vẫn áp bộ lọc từ khoá.
export async function getHeadlines(limit = 6): Promise<NewsArticle[]> {
  const results = await Promise.all(
    NEWS_CATEGORIES.map((c) => collect(c, c.feeds.slice(0, 1))),
  );
  return dedupeSort(results.flat(), limit);
}

// =============================================================
//  Bổ sung ẢNH cho tin thiếu ảnh (RSS Google News không kèm ảnh) — lấy og:image từ trang bài.
//  Fetch trang bài (UA trình duyệt + xin ~96KB đầu vì og:image nằm trong <head>), bóc thẻ meta.
//  Link Google News là trang redirect SPA (og:image của nó chỉ là LOGO Google News) -> phải GIẢI MÃ
//  về URL báo gốc trước rồi mới lấy og:image -> ra ảnh THẬT của bài (giống tin báo trực tiếp).
// =============================================================
const UA_BROWSER =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

const GN_BATCHEXECUTE = 'https://news.google.com/_/DotsSplashUi/data/batchexecute';

// Giải mã link Google News (news.google.com/rss/articles/CBMi…) -> URL bài gốc trên báo.
// Cách làm (phương pháp hiện hành): tải trang GN để lấy chữ ký `data-n-a-sg` + timestamp `data-n-a-ts`
// GN nhúng sẵn (article-id chính là blob trong URL), rồi gọi RPC batchexecute "Fbv4je"/"garturlreq".
// (Trang GN ~580KB nhưng nén gzip còn ~117KB trên đường truyền — okhttp tự giải nén.)
// Nếu Google đổi định dạng -> trả undefined; tin GN lại hiện LOGO báo gốc như trước, KHÔNG vỡ UI.
async function resolveGoogleNews(link: string): Promise<string | undefined> {
  try {
    const artId = link.split('/articles/')[1]?.split('?')[0];
    if (!artId) return undefined;
    const page = await fetchWithTimeout(link, {
      headers: { 'User-Agent': UA_BROWSER, Accept: 'text/html,*/*' },
    });
    if (!page.ok) return undefined;
    const html = await page.text();
    const sg = html.match(/data-n-a-sg="([^"]+)"/);
    const ts = html.match(/data-n-a-ts="([^"]+)"/);
    if (!sg || !ts) return undefined;
    const inner = JSON.stringify([
      'garturlreq',
      [['X', 'X', ['X', 'X'], null, null, 1, 1, 'US:en', null, 1, null, null, null, null, null, 0, 1],
        'X', 'X', 1, [1, 1, 1], 1, 1, null, 0, 0, null, 0],
      artId, parseInt(ts[1], 10), sg[1],
    ]);
    const body = 'f.req=' + encodeURIComponent(JSON.stringify([[['Fbv4je', inner]]]));
    const rpc = await fetchWithTimeout(GN_BATCHEXECUTE, {
      method: 'POST',
      headers: {
        'User-Agent': UA_BROWSER,
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
      },
      body,
    });
    if (!rpc.ok) return undefined;
    const text = await rpc.text();
    const seg = text.includes('garturlres') ? text.split('garturlres')[1] : text;
    const m = seg.match(/https?:\/\/[^\\"]+/); // dừng ở dấu \" kết thúc chuỗi JSON-trong-JSON
    return m ? m[0].replace(/\\\//g, '/') : undefined;
  } catch {
    return undefined;
  }
}

export async function fetchOgImage(link: string): Promise<string | undefined> {
  try {
    // Link Google News: giải mã về URL báo gốc trước (og:image của trang GN chỉ là logo Google News).
    let target = link;
    if (link.includes('news.google.com')) {
      const real = await resolveGoogleNews(link);
      if (!real) return undefined; // không giải mã được -> để NewsItem hiện logo báo gốc (favicon)
      target = real;
    }
    const res = await fetchWithTimeout(target, {
      headers: { 'User-Agent': UA_BROWSER, Accept: 'text/html,*/*', Range: 'bytes=0-98303' },
    });
    if (!res.ok) return undefined; // 200/206 đều ok (206 = server tôn trọng Range)
    const html = await res.text();
    const m =
      html.match(/<meta[^>]+(?:property|name)=["']og:image(?::url)?["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']og:image(?::url)?["']/i) ||
      html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i);
    if (!m) return undefined;
    const url = decodeEntities(m[1]).trim();
    return /^https?:\/\//i.test(url) ? url : undefined;
  } catch {
    return undefined;
  }
}

// Lấy og:image cho danh sách link, song song có GIỚI HẠN; gọi onImage(link, url) ngay khi có để UI
// cập nhật DẦN. Tầng gọi lo việc khử trùng (đã có ảnh/đã cache/đang fetch) và lưu cache.
export async function enrichOgImages(
  links: string[],
  onImage: (link: string, url: string) => void,
  concurrency = 5,
): Promise<void> {
  let i = 0;
  const worker = async () => {
    while (i < links.length) {
      const link = links[i++];
      const url = await fetchOgImage(link);
      if (url) onImage(link, url);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, links.length) }, () => worker()));
}
