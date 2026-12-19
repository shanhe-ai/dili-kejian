// 三个场景的计算，不依赖画面，tests/11-waterworks.test.mjs 逐条核对。
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** 折线插值。T：[[x, y], …]，x 递增；两端之外取端点值 */
export function table(T, x) {
  if (x <= T[0][0]) return T[0][1];
  for (let i = 1; i < T.length; i++) if (x <= T[i][0]) return lerp(T[i - 1][1], T[i][1], (x - T[i - 1][0]) / (T[i][0] - T[i - 1][0]));
  return T[T.length - 1][1];
}

// ---------- 场景 1：水库 ----------
// 来水是示意：按“夏秋多、冬春少”编的一条过程线，不是某条真实河流。流量单位：立方米/秒
const MONTH = [60, 55, 80, 130, 210, 420, 700, 760, 480, 230, 115, 75];
const STORM = [[168, 170, 5], [196, 330, 6], [222, 300, 7], [246, 200, 6]]; // [第几天, 洪峰高出多少, 宽几天]
export const DAYS = 365;
/** 第 d 天（0—364）的来水 */
export function inflow(d) {
  const m = d / DAYS * 12 - .5, i = Math.floor(m), t = m - i, a = MONTH[(i + 12) % 12], b = MONTH[(i + 13) % 12];
  let q = lerp(a, b, t * t * (3 - 2 * t)); for (const [c, h, w] of STORM) q += h * Math.exp(-(((d - c) / w) ** 2)); return q;
}
/** warn 防洪警戒线，need 最低用水线，cap 最多能蓄、dead 最少要留（流量 × 天），max 闸门全开能放多少 */
export const RES = { warn: 500, need: 150, cap: 33000, dead: 1500, start: 17000, max: 900 };
/** 过一天。v 存水，gate 闸门想放多少。蓄满后再来的水只能从泄洪闸全部放走（spill）；放空后来多少放多少 */
export function day(v, qin, gate) {
  const want = clamp(gate, 0, RES.max), out = Math.min(want, Math.max(0, v - RES.dead) + qin); let next = v + qin - out, spill = 0;
  if (next > RES.cap) { spill = next - RES.cap; next = RES.cap; }
  return { v: next, out: out + spill, spill };
}
export const state = (q) => (q > RES.warn ? 'flood' : q < RES.need ? 'short' : 'ok');
/** 照着一个放水办法管一年：rule(第几天, 存水, 来水) → 闸门放多少 */
export function year(rule) {
  let v = RES.start; const out = [], store = [], n = { ok: 0, flood: 0, short: 0 };
  for (let d = 0; d < DAYS; d++) { const q = inflow(d), r = day(v, q, rule(d, v, q)); v = r.v; out.push(r.out); store.push(v); n[state(r.out)]++; }
  return { out, store, n, end: v };
}
/** 示范办法：汛期前把存水降到 LOW（可调用的存水剩 14%）就不再往下放；洪水期只放到警戒线以下，其余的蓄起来；枯水期按用水需要补 */
const LOW = RES.dead + .14 * (RES.cap - RES.dead);
export const goodRule = (d, v, q) => (d >= 120 && d < 275 ? clamp(q + (v - LOW) / 8, 165, 470) : d >= 275 && v > 20000 ? 260 : 165);

// ---------- 场景 2：都江堰 ----------
// 来源：《都江堰志》（四川省情网公布的扫描件）第二篇第一章，表 2-1、图 2-6、图 2-8。
/** 岷江流量 → 内江进口流量。1000 以上是表 2-1；以下按图 2-6 的内江分流比 */
const INNER = [[0, 0], [300, 300 * .575], [500, 500 * .56], [1000, 550], [2000, 1020], [4000, 1800], [5000, 2300], [6000, 2460], [7000, 2800]];
/** 内江进口流量 → 宝瓶口流量。堰顶与水位齐平时宝瓶口进 330，再多才开始翻过飞沙堰；其余是表 2-1 */
const MOUTH = [[0, 0], [330, 330], [550, 420], [1020, 520], [1800, 640], [2300, 660], [2460, 680], [2800, 700]];
export const QMIN = 300, QMAX = 7000, NEED = 330;
/** 飞沙堰分流比（%）→ 排走的沙石占内江沙石的比例（%），图 2-8 的曲线 */
const SAND = [[0, 0], [9, 7], [10, 24], [15, 40], [19, 53], [23, 62], [32, 70], [40, 75]];
/**
 * 来水 q 怎样分。crest：飞沙堰的高度（米），志书记载约 2 米；改变高度时按堰流公式（水头的 1.5 次方）推算，超出表的部分顺着表尾的坡度外推。
 * 返回 inner、outer、mouth、weir（立方米/秒）
 */
export function split(q, crest = 2) {
  const inner = table(INNER, q), k = Math.pow(crest / 2, 1.5), x = inner / k, mouth = Math.min(inner, k * (table(MOUTH, x) + Math.max(0, x - 2800) * 20 / 340));
  return { q, inner, outer: q - inner, mouth, weir: inner - mouth, toOuter: q - mouth };
}
/** 沙石：每 100 份里，鱼嘴处约 26 份进内江；飞沙堰再甩出去一部分 */
export const SAND_IN = 26;
export function sand(q) { const s = split(q), out = table(SAND, s.weir / s.inner * 100) / 100; return { outer: 100 - SAND_IN, weir: SAND_IN * out, mouth: SAND_IN * (1 - out) }; }

// ---------- 场景 3：坎儿井 ----------
/** longest：单条坎儿井最长约 25 千米（科普中国），算出来超过它就不显示长度。年蒸发量 3000 毫米、年降水量 16 毫米（吐鲁番）；水面宽取暗渠的宽度 1.2 米 */
export const KZ = { evap: 3000, rain: 16, width: 1.2, ground: 1 / 40, depth: 90, longest: 25000 };
export const YEAR_S = 365 * 86400;
/** 一条坎儿井平均流量（升/秒）：1.14 亿立方米 ÷ 169 条有水的坎儿井 */
export const MEAN_LS = 1.14e8 / 169 / YEAR_S * 1000;
/** 明渠一年蒸发掉多少。km 渠长，ls 流量（升/秒） */
export function evaporate(km, ls) {
  const total = ls / 1000 * YEAR_S, lost = Math.min(total, km * 1000 * KZ.width * KZ.evap / 1000); return { total, lost, share: lost / total, left: total - lost };
}
/** 暗渠坡度 i（每 1 米降多少米），最上游一头在地下 90 米处，往下游多远露出地面（米）。比地面还陡就永远出不来 */
export const outlet = (i) => (i >= KZ.ground ? Infinity : KZ.depth / (KZ.ground - i));
