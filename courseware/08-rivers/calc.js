// 《河流》的计算模型。不依赖画面，可以在 Node 里测试。都是为了看清变化方向的示意计算，数值不代表某一条真实的河。
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------- 场景 1：湖水的盐分 ----------
export const FRESH = 1;      // 克/升。低于它是淡水湖，高于它是咸水湖
export const SEA_SALT = 35;  // 海水大约的含盐量，克/升
export const LAKE = { salt: .15, spill: 1, turn: 40 }; // 河水每升含盐 0.15 克；湖满时水量为 1；每年流入 1/40 湖水（入湖水量为 1 时）
/** 湖面大小随水量变：水少了湖面缩小；涨过平时的岸线后漫上平缓的湖滩，湖面很快变大 */
export const lakeArea = (v) => (v <= 1 ? Math.pow(Math.max(v, 0), .6) : 1 + (v - 1) * 6);
/** 新的湖：满水，盐分和河水一样 */
export const lakeStart = () => ({ v: LAKE.spill, s: LAKE.spill * LAKE.salt, year: 0, out: 0 });
/** 往前走若干年。inflow：0.4—1.6，evap：0.6—1.6；open：有没有河流出 */
export function lakeStep(q, years, { inflow, evap, open }) {
  const dt = 2, n = Math.max(1, Math.round(years / dt)); let { v, s, year, out } = q;
  for (let i = 0; i < n; i++) {
    const d = years / n, k = d / LAKE.turn; v += k * (inflow - evap * lakeArea(v) * .7); s += k * inflow * LAKE.salt; out = 0;
    if (v > LAKE.spill) { const over = v - LAKE.spill; if (open) { s -= s / v * over; out = over / k; v = LAKE.spill; } }
    v = Math.max(v, .06); year += d;
  }
  return { v, s, year, out };
}
export const lakeSalt = (q) => q.s / q.v;

// ---------- 场景 2：降水 → 流量 ----------
/** 各月降水量（毫米），1991—2020 年平均。NOAA GHCN-Monthly v4，见 assets/SOURCES.md */
export const BEIJING = [2.3, 5.6, 8.6, 21.8, 36.1, 72.4, 169.7, 113.4, 53.7, 29.0, 13.9, 2.2];
export const WUHAN = [53.1, 66.2, 90.8, 137.5, 160.5, 213.0, 255.5, 106.3, 72.2, 66.5, 56.3, 33.1];
/** 可调的雨季：连续 n 个月，以 7 月前后为中心。雨季每月 wet 毫米，其余 12 毫米 */
export function season(n, wet = 170) { const a = Math.round(6.5 - n / 2); return Array.from({ length: 12 }, (_, i) => (i >= a && i < a + n ? wet : 12)); }
/** 各月气温：1 月最低，7 月 26 ℃ */
export const temps = (jan) => Array.from({ length: 12 }, (_, i) => jan + (26 - jan) * (.5 - .5 * Math.cos(i / 6 * Math.PI)));
/** 各月流量（示意，0—100）：当月的雨最要紧，前两个月的雨也还在往河里流 */
export function flow(rain) { return rain.map((r, i) => Math.min(100, 4 + .38 * (.62 * r + .27 * rain[(i + 11) % 12] + .11 * rain[(i + 10) % 12]))); }
/** 汛期：流量超过全年最大值一半的月份 */
export const floodMonths = (q) => { const m = Math.max(...q) / 2; return q.map((v) => v >= m); };
export const iceMonths = (t) => t.map((v) => v < 0);
export const count = (a) => a.filter(Boolean).length;
/** 含沙量（0—1）：植被越少、水流越大，越浑 */
export const sand = (veg, q) => clamp(Math.pow(1 - veg, 1.6) * (.25 + .75 * q / 70), 0, 1);
/** 在各月数值之间平滑取值，m：0—12，月中为整数 + 0.5 */
export function at(a, m) { const x = m - .5, i = Math.floor(x), f = x - i, g = (k) => a[((k % 12) + 12) % 12]; return lerp(g(i), g(i + 1), f * f * (3 - 2 * f)); }

// ---------- 场景 3：地上河 ----------
export const BED = { start: -4, water: 2.6, spare: 1.4, lift: 1.2 }; // 米：一开始河床比地面低 4 米；水深；堤顶至少高出水面；每次加高
/** 水流带得动多少沙（0—1）。流得越快，带得越多 */
export const carry = (speed) => .06 + .94 * Math.pow(speed, 1.2);
/** 淤积快慢：来沙超过带得动的部分，都沉在河底。t 从 0 到 1 */
export const siltRate = (load, speed) => 14.2 * Math.max(0, load - carry(speed));
export const bedAt = (t, load, speed) => Math.min(5, BED.start + siltRate(load, speed) * t);
/** 大堤：水位逼近堤顶，人们就加高一次 */
export function leveeAt(t, load, speed) { const need = bedAt(t, load, speed) + BED.water + BED.spare; return 1.2 + BED.lift * Math.max(0, Math.ceil((need - 1.2) / BED.lift - 1e-9)); }

// ---------- 场景 4：水土流失 ----------
/** slope：度；veg、rain、loose：0—1。返回流下来的水量和泥沙量（同一把尺子，0—100） */
export function erode({ slope, veg, rain, loose }) {
  const s = (slope - 5) / 20, fall = 18 + 82 * rain, share = (.26 + .42 * rain) * (1 - .58 * veg) * (1 + .22 * s);
  const water = fall * share, muddy = (.22 + .78 * loose) * Math.exp(-2.7 * veg) * (.22 + .78 * s) * (.3 + .7 * rain);
  return { water: water / .83, muddy, sand: water * muddy / .83 };
}
/** 三种治理措施各自留住多少水和泥沙 */
export function treat({ water, sand: g }, { grass, terrace, dam }) {
  const w = water * (grass ? .55 : 1) * (terrace ? .5 : 1) * (dam ? .8 : 1), k = g * (grass ? .22 : 1) * (terrace ? .25 : 1) * (dam ? .3 : 1);
  return { water: w, sand: k, muddy: w ? k / w : 0 };
}

// ---------- 场景 5：束水攻沙 ----------
export const SQ = { Q: 2400, side: 2, wash: 1.9, settle: 1.6, min: 200, max: 1200 }; // 流量（立方米/秒）；边坡；冲刷和淤积的临界流速（米/秒）
/** 梯形过水横截面：下底 b，水深 h。返回上底（河面宽）和面积 */
export const trapezoid = (b, h) => ({ top: b + 2 * SQ.side * h, area: (b + SQ.side * h) * h });
/** 没有冲刷时的水深：同样的流量，河道越窄水越深，但过水面积仍然变小（按宽浅河道的曼宁公式） */
export function depth(b, Q = SQ.Q) { let h = Math.pow(Q * .012 / (b * .01414), .6); for (let i = 0; i < 12; i++) h = Math.pow(Q * .012 / ((b + SQ.side * h) * .01414), .6); return h; }
/** 当前状态。bed：河床比一开始高（正）或低（负）多少米 */
export function reach(b, bed = 0, Q = SQ.Q) {
  const n = depth(b, Q), h = bed < 0 ? n - bed : n, t = trapezoid(b, h);
  return { h, top: t.top, area: t.area, v: Q / t.area, level: bed + h };
}
/** 河床每一步怎么变：快了冲，慢了淤，不快不慢不变。返回新的 bed */
export function scour(b, bed, dt, Q = SQ.Q) {
  const { v } = reach(b, bed, Q); if (v > SQ.wash) return bed - dt * (.35 + 1.5 * (v - SQ.wash)) * smooth(0, .05, v - SQ.wash);
  if (v < SQ.settle) return Math.min(.8, bed + dt * .5 * (SQ.settle - v) / .2); return bed;
}
