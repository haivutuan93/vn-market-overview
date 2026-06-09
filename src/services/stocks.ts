// Dữ liệu cổ phiếu & chỉ số.
// Nguồn chính: TCBS public API (không cần key). Dự phòng: VNDirect dchart.
// Lưu ý: chạy trên app native (React Native) nên KHÔNG bị chặn CORS như web.
import { Bar, Quote } from '../types';
import { INDICES } from '../config';
import { fetchJson } from './http';

const TCBS = 'https://apipubaws.tcbs.com.vn';
const VND_DCHART = 'https://dchart-api.vndirect.com.vn/dchart/history';

const num = (x: any): number => (typeof x === 'number' ? x : parseFloat(x));

// --- Nguồn 1: TCBS ---
async function barsTCBS(symbol: string, type: 'stock' | 'index', countBack = 45): Promise<Bar[]> {
  const to = Math.floor(Date.now() / 1000);
  const url =
    `${TCBS}/stock-insight/v2/stock/bars-long-term` +
    `?resolution=D&ticker=${encodeURIComponent(symbol)}&type=${type}&to=${to}&countBack=${countBack}`;
  const json = await fetchJson<{ data?: any[] }>(url);
  const data = json?.data;
  if (!Array.isArray(data) || data.length === 0) throw new Error('TCBS empty');
  return data
    .map((d) => ({
      date: String(d.tradingDate || d.date || '').slice(0, 10),
      open: num(d.open),
      high: num(d.high),
      low: num(d.low),
      close: num(d.close),
      volume: num(d.volume),
    }))
    .filter((b) => isFinite(b.close) && b.close > 0);
}

// --- Nguồn 2 (dự phòng): VNDirect dchart (định dạng TradingView UDF) ---
async function barsVNDirect(symbol: string, days = 70): Promise<Bar[]> {
  const to = Math.floor(Date.now() / 1000);
  const from = to - days * 24 * 3600;
  const url = `${VND_DCHART}?resolution=D&symbol=${encodeURIComponent(symbol)}&from=${from}&to=${to}`;
  const j = await fetchJson<any>(url);
  if (j?.s !== 'ok' || !Array.isArray(j.c)) throw new Error('VNDirect empty');
  const out: Bar[] = [];
  for (let i = 0; i < j.c.length; i++) {
    out.push({
      date: new Date((j.t?.[i] || 0) * 1000).toISOString().slice(0, 10),
      open: num(j.o?.[i]),
      high: num(j.h?.[i]),
      low: num(j.l?.[i]),
      close: num(j.c[i]),
      volume: num(j.v?.[i]),
    });
  }
  return out.filter((b) => isFinite(b.close) && b.close > 0);
}

async function getBars(symbol: string, isIndex: boolean): Promise<Bar[]> {
  const type = isIndex ? 'index' : 'stock';
  try {
    return await barsTCBS(symbol, type);
  } catch {
    return await barsVNDirect(symbol);
  }
}

// Lấy báo giá cho 1 mã/chỉ số. Không bao giờ throw (trả về error=true nếu lỗi).
export async function getQuote(symbol: string, isIndex = false): Promise<Quote> {
  try {
    const bars = (await getBars(symbol, isIndex)).sort((a, b) => (a.date < b.date ? -1 : 1));
    if (bars.length === 0) throw new Error('no bars');
    const last = bars[bars.length - 1];
    const prev = bars.length > 1 ? bars[bars.length - 2] : last;
    const price = last.close;
    const prevClose = prev.close;
    const change = price - prevClose;
    const changePct = prevClose ? (change / prevClose) * 100 : 0;
    return {
      symbol,
      price,
      prevClose,
      change,
      changePct,
      volume: last.volume,
      high: last.high,
      low: last.low,
      history: bars.slice(-30).map((b) => b.close),
    };
  } catch {
    return { symbol, price: 0, prevClose: 0, change: 0, changePct: 0, history: [], error: true };
  }
}

export async function getIndexQuotes(): Promise<Quote[]> {
  return Promise.all(
    INDICES.map(async (i) => {
      const q = await getQuote(i.symbol, true);
      q.name = i.name;
      return q;
    }),
  );
}

export async function getWatchlistQuotes(symbols: string[]): Promise<Quote[]> {
  return Promise.all(symbols.map((s) => getQuote(s, false)));
}
