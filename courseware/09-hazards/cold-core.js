// 寒潮气温场的计算。不依赖素材打包，可以在 Node 里测试。
import { Field } from '../../shared/terrain/field.js';
export const N = 41, GW = 180, GH = 91, BASE = 8; // 41 个时刻，每 6 小时一个；第 8 个是 1 月 20 日 8 时（北京时间）
/** 全球的 2° 网格加密到 1°（三次插值），东亚一带另有 0.5° 网格。数值单位是 ℃。W × H 第一列 180°W，第一行 90°N */
export const W = 360, H = 181, R = { w: 181, h: 131, n: 70, o: 60 }, EDGE = 5; // R：0.5° 网格从 70°N、60°E 起；靠边 5° 以内逐渐过渡到全球网格
const val = (v) => v * .4 - 56;
/** 返回 41 个时刻：[{ g 全球, r 东亚 }] */
export function unpack(b) {
  const cub = (a, p, c, d, t) => p + .5 * t * (c - a + t * (2 * a - 5 * p + 4 * c - d + t * (3 * (p - c) + d - a))), out = [], RS = R.w * R.h;
  for (let n = 0; n < N; n++) {
    const o = n * GW * GH, g = (y, x) => val(b[o + Math.max(0, Math.min(GH - 1, y)) * GW + (x + GW) % GW]), mid = new Float32Array(GH * W), f = new Float32Array(W * H), r = new Float32Array(RS);
    for (let y = 0; y < GH; y++) for (let x = 0; x < W; x++) { const lo = x - 180, k = Math.floor(lo / 2), t = lo / 2 - k, q = (k + GW) % GW; mid[y * W + x] = t ? cub(g(y, q - 1 + GW), g(y, q), g(y, q + 1), g(y, q + 2), t) : g(y, q); }
    const m = (y, x) => mid[Math.max(0, Math.min(GH - 1, y)) * W + x];
    for (let y = 0; y < H; y++) { const k = y >> 1, t = (y & 1) / 2; for (let x = 0; x < W; x++) f[y * W + x] = t ? cub(m(k - 1, x), m(k, x), m(k + 1, x), m(k + 2, x), t) : m(k, x); }
    const p = N * GW * GH + n * RS; for (let k = 0; k < RS; k++) r[k] = val(b[p + k]);
    out.push({ g: f, r });
  }
  return out;
}
const bil = (f, w, h, u, v) => { const x = Math.min(w - 2, Math.floor(u)), y = Math.min(h - 2, Math.floor(v)), p = u - x, q = v - y, k = y * w + x; return (f[k] * (1 - p) + f[k + 1] * p) * (1 - q) + (f[k + w] * (1 - p) + f[k + w + 1] * p) * q; };
/** 某一个时刻（整数）某地的气温。lon 在 −180 到 180 之间 */
export function value(f, lat, lon) {
  const u = lon + 180, v = 90 - lat, x = Math.floor(u), y = Math.min(H - 2, Math.floor(v)), p = u - x, q = v - y, a = x % W, b = (x + 1) % W, e = Math.min(1, Math.min(R.n - lat, lat - R.n + (R.h - 1) / 2, lon - R.o, R.o + (R.w - 1) / 2 - lon) / EDGE), fine = e > 0 ? bil(f.r, R.w, R.h, (lon - R.o) * 2, (R.n - lat) * 2) : 0;
  if (e >= 1) return fine;
  const g = (f.g[y * W + a] * (1 - p) + f.g[y * W + b] * p) * (1 - q) + (f.g[(y + 1) * W + a] * (1 - p) + f.g[(y + 1) * W + b] * p) * q; return e > 0 ? g + (fine - g) * e : g;
}
/** 第 i 个时刻（可以是小数）某地的气温 */
export function sample(F, i, lat, lon) { const a = Math.max(0, Math.min(N - 2, Math.floor(i))), t = i - a; return value(F[a], lat, lon) * (1 - t) + value(F[a + 1], lat, lon) * t; }
/** 第 i 个时刻的北京时间 */
export const when = (i) => { const h = Math.round(i * 6 + 8); return { d: 18 + Math.floor(h / 24), h: h % 24 }; };
/** 东亚一带的 0 ℃ 等温线：[[[纬度, 经度], …], …]。0.5° 一格，和周围几格平均一下，去掉山头造成的小圈 */
export function zero(F, i) {
  const LA1 = 60, LO0 = 70, w = 161, h = 101, z = new Float32Array(w * h), data = new Float32Array(w * h), at = (y, x) => z[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) z[y * w + x] = sample(F, i, LA1 - y / 2, LO0 + x / 2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) s += at(y + b, x + a) * (3 - Math.abs(a)) * (3 - Math.abs(b)); data[y * w + x] = s / 81; }
  return new Field({ w, h, data, width: (w - 1) / 2, height: (h - 1) / 2 }).contour(0, { minLen: 12 }).map((c) => c.pts.map(([x, y]) => [LA1 - y, LO0 + x]));
}
/** 一列 41 个数在第 i 个时刻（可以是小数）的值 */
export const series = (s, i) => { const a = Math.max(0, Math.min(N - 2, Math.floor(i))), t = i - a; return s[a] * (1 - t) + s[a + 1] * t; };
/** 哪一天最冷：和气象站的日平均气温同一个口径（当日 8 时到次日 8 时，中点是 20 时），20 日到 24 日逐天比，返回那天 20 时的序号 */
export function lowest(s) { let b = BASE + 2; for (let i = b; i <= 26; i += 4) if (s[i] < s[b]) b = i; return b; }
// 取在气象站的位置：二连浩特、陵县、武汉、郴州、琼海，方便和实测核对
export const SPOTS = [
  { name: '蒙古高原', short: '蒙古', lat: 43.65, lon: 112, c: '#8fb4ff' }, { name: '华北平原', short: '华北', lat: 37.333, lon: 116.567, c: '#7fe0e6' }, { name: '长江中下游平原', short: '长江', lat: 30.784, lon: 114.208, c: '#8fe39a' },
  { name: '南岭', short: '南岭', lat: 25.733, lon: 112.967, c: '#ffd166' }, { name: '海南岛', short: '海南', lat: 19.233, lon: 110.467, c: '#ff9c7a' },
];
