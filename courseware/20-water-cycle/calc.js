// 《水循环》的计算模型。不依赖画面，可以在 Node 里测试。都是为了看清变化方向的示意计算，不对应某一条真实的河。
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const sum = (a) => a.reduce((s, v) => s + v, 0), peak = (a) => a.indexOf(Math.max(...a));
const pick = (xs, ys, v) => { if (v <= xs[0]) return ys[0]; for (let i = 1; i < xs.length; i++) if (v <= xs[i]) return lerp(ys[i - 1], ys[i], (v - xs[i - 1]) / (xs[i] - xs[i - 1])); return ys[ys.length - 1]; };

// ---------- 场景 3：地面硬化、植被、水库 ----------
/** 降水的去向（%，大致比例）。四档来自 Paul 和 Meyer（2001），转引自美国环保局 CADDIS；不透水面的比例取每档的中间值，其余位置按直线内插 */
export const COVER = { hard: [0, .15, .425, .875], runoff: [10, 20, 30, 55], soak: [50, 42, 35, 15], air: [40, 38, 35, 30] };
export const share = (hard) => ({ runoff: pick(COVER.hard, COVER.runoff, hard), soak: pick(COVER.hard, COVER.soak, hard), air: pick(COVER.hard, COVER.air, hard) });
export const STORM = { hours: 48, dt: .25, start: 3, len: 6 };
const NT = STORM.hours / STORM.dt + 1;
/** 一场大雨每小时的雨量（毫米），共 6 小时。k：雨的大小，1 是 110 毫米 */
export const storm = (k = 1) => Array.from({ length: STORM.hours }, (_, i) => (i >= STORM.start && i < STORM.start + STORM.len ? k * [8, 20, 34, 26, 15, 7][i - STORM.start] : 0));
/** 这场雨的总量（毫米）和等级。等级按 12 小时雨量（GB/T 28592—2012）：30.0—69.9 暴雨，70.0—139.9 大暴雨，140.0 及以上特大暴雨；雨在 6 小时内下完，前后无雨，12 小时雨量就等于总量 */
export const fall = (k) => Math.round(sum(storm(k)));
export const grade = (mm) => (mm >= 140 ? '特大暴雨' : mm >= 70 ? '大暴雨' : '暴雨');
/** 一场大雨之后的河流流量。hard、veg：0—1；dam：有没有水库；cut：径流再减少的比例（海绵设施）。返回每 0.25 小时的流量，单位是示意值 */
export function flood({ hard = 0, veg = .7, dam = false, cut = 0, rain = 1 } = {}) {
  const P = storm(rain), dt = STORM.dt, c = clamp(lerp(.34 - .17 * veg, .78, hard) * (1 - cut), 0, 1), tau = lerp(3.4 + 1.6 * veg, 2.2, hard), base = 3.2 * lerp(.6 + .4 * veg, .35, hard), q = Array(NT).fill(base);
  P.forEach((mm, i) => { if (mm) for (let k = 0; k < NT; k++) { const t = k * dt - i - .5; if (t > 0) q[k] += mm * c * t / tau / tau * Math.exp(-t / tau); } });
  let store = null; if (dam) { store = []; let s = 0; for (let k = 0; k < NT; k++) { const inn = q[k], full = DAM.cap, want = inn > DAM.safe ? DAM.safe : s > 0 ? DAM.keep : inn; let out = Math.min(want, inn + s / dt); s += (inn - out) * dt; if (s > full) { out += (s - full) / dt; s = full; } store.push(s / full); q[k] = out; } }
  return { q, base, c, tau, store, top: Math.max(...q), when: peak(q) * dt };
}
export const DAM = { safe: 4.2, keep: 3.8, cap: 62 }; // 超过 safe 的洪水先存起来，洪峰过后按 keep 慢慢放
// 海绵设施：名称照国办发〔2015〕75 号；各自少流走多少是示意值
export const SPONGE = [{ key: 'pave', name: '透水铺装', cut: .24, text: '雨水从铺砖的孔隙渗到地下。' }, { key: 'roof', name: '屋顶绿化', cut: .13, text: '屋顶的土和植物先留住一部分雨水。' }, { key: 'sunk', name: '下凹式绿地', cut: .22, text: '绿地比路面低，路上的水流进来慢慢渗。' }, { key: 'tank', name: '雨水调蓄', cut: .17, text: '先把雨水存起来，雨停以后再用或再排。' }];
/** 管网每小时排得走多少毫米（示意） */
export const DRAIN = 12;
/** 海绵城市一步用的雨小一些：1 倍是 60 毫米，滑块到 2.2 倍是 132 毫米，落在暴雨到大暴雨之间（海绵设施主要对付中小降雨，不演示特大暴雨）。管网排水能力和积水深浅的分界按同一比例调低 */
export const LIGHT = 60 / 110;
/** 城市积水：雨水里没有渗下去的部分，超过管网排水能力的就积在路面上。返回每小时的积水深度（毫米） */
export function pond({ hard = .85, cut = 0, rain = 1, drain = DRAIN } = {}) { const c = lerp(.15, .9, hard) * (1 - cut); let d = 0; return storm(rain).map((mm) => (d = Math.max(0, d + mm * c - drain))); }

// ---------- 场景 4：五种补给 ----------
export const DAYS = 365, RISE = { snow: 4.1, ice: 7.1 }; // 度日因子：气温每高出 0 ℃ 一度，一天融化多少毫米。取中国西部冰川的平均值（张勇等，2006）
/** 某一天的降水量（毫米）：月降水量放在月中，中间连成直线 */
export const daily = (P, d) => { const x = d / DAYS * 12 - .5, i = Math.floor(x), f = x - i; return (P[(i + 12) % 12] * (1 - f) + P[(i + 13) % 12] * f) / 30.4; };
export const month = (d) => Math.min(11, Math.floor(d / DAYS * 12));
/** 一天的气温：1 月中旬最低，7 月中旬最高 */
export const temp = (d, mean, amp) => mean - amp * Math.cos((d - 15) / DAYS * 2 * Math.PI);
/**
 * 一条河一年的流量，按来源分开。mean、amp：河流上游的年平均气温和半年较差（℃）；P：12 个月的降水量（毫米）；
 * high：把山坡按高低分成几层，每层比下面冷多少度（℃），积雪从低处往高处依次融化；ice：冰川面积占多少；soak：雨水和融水下渗的比例；kg：地下水流出的快慢（天）；lake：湖泊调节的天数
 */
export function river({ mean = 6, amp = 14, P, ice = 0, soak = .3, kg = 110, lake = 0, quick = 6, high = [0] }) {
  const key = ['rain', 'snow', 'ice', 'ground'], out = { rain: [], snow: [], ice: [], ground: [], total: [], T: [], pack: [] }, S = { rain: 0, snow: 0, ice: 0 }, W = { rain: 0, snow: 0, ice: 0, ground: 0 }; const packs = high.map(() => 0), nh = high.length; let G = 0;
  for (let y = 0; y < 5; y++) for (let d = 0; d < DAYS; d++) {
    const t = temp(d, mean, amp), p = daily(P, d); let cold = 0, melt = 0, pack = 0; high.forEach((dz, i) => { const c = 1 - smooth(-1, 2, t + dz); packs[i] += p * c; const m = Math.min(packs[i], RISE.snow * Math.max(0, t + dz)); packs[i] -= m; cold += c / nh; melt += m / nh; pack += packs[i] / nh; });
    const gl = ice * RISE.ice * Math.max(0, t - 6) * .5, IN = { rain: p * (1 - cold) * clamp(.75 - .012 * Math.max(0, t), .3, .75), snow: melt * .8, ice: gl }, o = {}; // 冰川在更高的地方，比上游平均再冷 6 ℃
    for (const k in IN) { const down = k === 'ice' ? soak * .15 : soak; G += IN[k] * down; S[k] += IN[k] * (1 - down); o[k] = S[k] / quick; S[k] -= o[k]; } o.ground = G / kg; G -= o.ground;
    if (lake) for (const k of key) { W[k] += o[k]; o[k] = W[k] / lake; W[k] -= o[k]; }
    if (y === 4) { key.forEach((k) => out[k].push(o[k])); out.total.push(o.rain + o.snow + o.ice + o.ground); out.T.push(t); out.pack.push(pack); }
  }
  return out;
}
export const SUMMER = [6, 8, 14, 30, 60, 110, 180, 160, 80, 34, 14, 7], WINTER = [110, 95, 80, 55, 30, 10, 4, 6, 22, 60, 95, 115], EVEN = Array(12).fill(62), DRY = [4, 4, 6, 8, 12, 16, 18, 14, 8, 6, 4, 4];
const SNOWY = [4, 5, 9, 16, 36, 80, 170, 150, 62, 24, 10, 6]; // 夏季多雨、冬季寒冷：春天融雪成春汛，夏天降水成更大的夏汛
/** 春汛从哪天到哪天：气温升到 0 ℃ 开始涨水，到峰顶过后、流量落到峰顶的 75% 为止 */
export function springFlood(r) { const t = r.total.slice(0, 150), top = peak(t); return { from: r.T.findIndex((v, d) => d > 60 && v >= 0), top, to: r.total.findIndex((v, d) => d > top && v < .75 * t[top]) }; }
/** 五种补给各取一条典型的河 */
export const KIND = {
  rain: { name: '雨水补给', P: SUMMER, mean: 17, amp: 11, soak: .22 },
  snow: { name: '季节性积雪融水补给', P: SNOWY, mean: 2, amp: 19, soak: .12, quick: 22, high: [0, -.75, -1.5, -2.25, -3] },
  ice: { name: '永久性积雪和冰川融水补给', P: DRY, mean: 2, amp: 15, ice: .55, soak: .1 },
  lake: { name: '湖泊水补给', P: SUMMER, mean: 17, amp: 11, soak: .22, lake: 75 },
  ground: { name: '地下水补给', P: EVEN, mean: 14, amp: 10, soak: .92, kg: 320 },
};
export const ratio = (a) => Math.max(...a) / Math.max(1e-6, Math.min(...a));

// ---------- 场景 5：水位和补给方向 ----------
export const LV = { ground: 0, dead: .06 }; // 地下水位取作 0；水位差小于 dead 时看作不补给
/** 河水位 r（−1 枯水期—1 洪水期）。返回河与地下水、河与湖各自的方向：1 河水流出去，−1 流进河里，0 基本不动 */
export const lakeLevel = (r) => .42 * r;
export function exchange(r, ground = LV.ground) { const dir = (d) => (Math.abs(d) < LV.dead ? 0 : d > 0 ? 1 : -1); return { ground: dir(r - ground), lake: dir(r - lakeLevel(r)) }; }
/** 一次洪水（30 天）经过湖泊。size：湖泊大小 0—1。返回入湖和出湖的流量 */
export function pass(size) {
  const N = 241, dt = 30 / (N - 1), inn = Array.from({ length: N }, (_, i) => { const t = i * dt - 5; return 12 + (t > 0 ? 88 * (t / 4) * Math.exp(1 - t / 4) : 0); }), k = size * 11; let S = 12 * k; const out = [], lv = [];
  inn.forEach((q) => { if (k < .05) { out.push(q); lv.push(0); return; } const n = 20; for (let i = 0; i < n; i++) S += (q - S / k) * dt / n; out.push(S / k); lv.push(S / k); }); return { inn, out, lv, dt, cut: 1 - Math.max(...out) / Math.max(...inn), late: (peak(out) - peak(inn)) * dt };
}
