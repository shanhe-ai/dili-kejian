// 寒潮气温场：解开数据、画颜色。
import { bytes, once, rgb } from './common.js';
import { unpack, sample, value, series, zero, lowest, when, SPOTS, N, BASE } from './cold-core.js';
import bin from './assets/cold.bin';
import AT from './assets/cold-spots.json';
export { when, N, BASE };
const F = /* @__PURE__ */ once(() => unpack(bytes(bin)));
export const airAt = (i, lat, lon) => sample(F(), i, lat, lon);
export const zeroLine = (i) => zero(F(), i);
/** 五个地方：at(i) 是当地第 i 个时刻的气温，low 是最冷那天的序号 */
export const PLACES = SPOTS.map((p) => ({ ...p, at: (i) => series(AT[p.name], i), low: lowest(AT[p.name]) }));
const S = (a) => a.map(([v, c]) => [v, rgb(c)]);
// 与《气候》的气温配色一致：越暖越红，越冷越蓝
export const AIR = S([[-40, '#3b2a78'], [-30, '#3f4fb0'], [-20, '#3f7fd0'], [-10, '#63b1e6'], [0, '#b9def0'], [10, '#f3eeb4'], [20, '#f8c05a'], [26, '#f08a3c'], [32, '#dc4a32'], [40, '#9c1f2c']]);
export const DROP = S([[0, '#f4f7f2'], [3, '#cfe6f5'], [6, '#8fc4ee'], [10, '#4f8fe0'], [15, '#3a4fb8'], [20, '#4a2a88']]);
const ramp = (s, v) => { if (v <= s[0][0]) return s[0][1]; for (let i = 1; i < s.length; i++) if (v <= s[i][0]) { const [a, x] = s[i - 1], [b, y] = s[i], t = (v - a) / (b - a); return x.map((q, k) => q + (y[k] - q) * t); } return s[s.length - 1][1]; };
export const rampCss = (s, a, b, n = 12) => `linear-gradient(90deg, ${Array.from({ length: n + 1 }, (_, i) => `rgb(${ramp(s, a + (b - a) * i / n).map(Math.round).join(',')})`).join(',')})`;
const lut = (s, a, b) => Array.from({ length: 512 }, (_, i) => ramp(s, a + (b - a) * i / 511).map(Math.round)), LA = /* @__PURE__ */ once(() => lut(AIR, -44, 44)), LD = /* @__PURE__ */ once(() => lut(DROP, 0, 22));
// 画布 720 × 360，每格 0.5°。每个时刻只算一次各格的气温（乘 64 存成整数），播放时只在两个时刻之间过渡
const CW = 720, CH = 360, KEEP = []; let INK;
const frame = (n) => { if (KEEP[n]) return KEEP[n]; const f = F()[n], o = new Int16Array(CW * CH); for (let y = 0, k = 0; y < CH; y++) for (let x = 0; x < CW; x++, k++) o[k] = value(f, 89.75 - y / 2, x / 2 - 179.75) * 64; return (KEEP[n] = o); };
export function paint(cv, i, kind) {
  if (cv.width !== CW) { cv.width = CW; cv.height = CH; } const g = cv.getContext('2d'), im = INK || (INK = g.createImageData(CW, CH)), d = im.data, a = Math.max(0, Math.min(N - 2, Math.floor(i))), t = i - a, A = frame(a), B = frame(a + 1), drop = kind === 'drop', Z = drop ? frame(BASE) : A, L = drop ? LD() : LA();
  for (let k = 0, p = 0; k < CW * CH; k++, p += 4) {
    const v = (A[k] + (B[k] - A[k]) * t) / 64, q = drop ? Z[k] / 64 - v : v, c = L[Math.max(0, Math.min(511, Math.round(drop ? q / 22 * 511 : (q + 44) / 88 * 511)))];
    d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2]; d[p + 3] = drop ? Math.max(0, Math.min(1, (q - 1) / 5)) * 255 : 255;
  }
  g.putImageData(im, 0, 0); return cv;
}
