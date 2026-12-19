// 《大气受热与热力环流》的计算模型：不依赖画面，由 tests/16-heating.test.mjs 逐条核对。都是示意模型，只保证方向和大小关系正确。
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---------- 受热过程 ----------
/** 云量 0–1 → 各部分能量，到达大气上界的太阳辐射记为 100。云量 0.6 时等于 NASA 给出的全球平均：反射和散射 29、大气吸收 23、地面吸收 48、地面辐射 117、大气逆辐射 100、大气射向宇宙空间 59。直接射向宇宙空间的地面辐射随云量减少，但阴天也不为 0 */
export function budget(c) {
  const refl = 14 + 25 * c, air = 20 + 5 * c, up = 117, window = 30 * .4 ** (c / .6), back = 84 + 16 * c / .6;
  return { sun: 100, refl, air, ground: 100 - refl - air, up, window, trapped: up - window, back, space: 100 - refl - window };
}

// ---------- 一昼夜的气温 ----------
export const SUNRISE = 6, SUNSET = 18;
export const sunAt = (t) => Math.max(0, Math.sin((t - SUNRISE) / (SUNSET - SUNRISE) * Math.PI));
/** cloud 云量 0–1；gas 温室气体 0.5–1.5，1 是现在；mean 平均气温；smoke 夜里人造烟雾 0–1。返回 0–24 时每小时气温（25 个数） */
export function dayTemps({ cloud = 0, gas = 1, mean = 15, smoke = 0 } = {}) {
  const A = 6.6 * (1 - .72 * cloud) * (1 - .16 * (gas - 1)), L = A * 2 / Math.PI / 2, r = .33, n = 20, m = mean - .5 * cloud + 5 * (gas - 1);
  let T = 0; const out = [];
  for (let d = 0; d < 6; d++) for (let i = 0; i < 24 * n; i++) {
    const t = i / n; if (d === 5 && i % n === 0) out.push(m + T);
    const net = L + r * T, hold = sunAt(t) <= 0 && net > 0 ? .7 * smoke * (1 - cloud) : 0; // 夜里净散失的热量；烟雾和云一样增强大气逆辐射，散失得少
    T += (A * sunAt(t) - net * (1 - hold)) / n;
  }
  out.push(out[0]); return out;
}
export const hourTemp = (a, t) => { const i = Math.min(23, Math.floor(t)); return a[i] + (a[i + 1] - a[i]) * (t - i); };
export const range = (a) => ({ max: Math.max(...a), min: Math.min(...a), diff: Math.max(...a) - Math.min(...a) });
/** 某一时刻地面的能量收支，给箭头的粗细用。地面辐射跟着气温走 */
export const fluxes = (t, T, { cloud = 0, gas = 1, smoke = 0 } = {}) => { const up = 117 * (1 + .012 * (T - 15)), k = clamp(.66 + .26 * cloud + .10 * (gas - 1) + .2 * smoke * (1 - cloud), 0, .97); return { sun: 150 * sunAt(t) * (1 - .72 * cloud), up, back: up * k }; };

// ---------- 等压面 ----------
/** 两地的位置、等压面不弯曲的高度、地面气压、每单位高度降低的气压 */
export const PAIR = { xa: -.82, xb: .82, w: .55, ym: .52, k: .26, p0: 1011.25, dp: 31.25, levels: [.20, .36, .52, .68, .84], high: .93 };
/** 冷热 → −1 到 1 的偏差。只和两地的差有关 */
export const anomaly = (ta, tb) => { const d = clamp((ta - tb) / 20, -1, 1); return [d, -d]; };
export const heatAt = (x, [a, b]) => a * Math.exp(-(((x - PAIR.xa) / PAIR.w) ** 2)) + b * Math.exp(-(((x - PAIR.xb) / PAIR.w) ** 2));
/** 原来在 y0 高度的等压面，弯曲以后在 x 处有多高：热的地方近地面下凹、高空上凸 */
export const sheetY = (y0, x, h) => y0 + PAIR.k * heatAt(x, h) * (y0 - PAIR.ym);
/** 某一点的气压（百帕），由等压面反算，所以与画面永远一致 */
export const pressure = (x, y, h) => { const q = PAIR.k * heatAt(x, h); return PAIR.p0 - PAIR.dp * (y + q * PAIR.ym) / (1 + q); };

// ---------- 风 ----------
// 坐标：x 向右，n 指向低压（平面图的上方）。G 水平气压梯度力，f 地转偏向力系数，k 摩擦力系数，hemi 1 北半球、−1 南半球
/** 受力平衡时的风。turn：从气压梯度力方向转过的角度（度），cross：风向与等压线的夹角 */
export function wind({ G = 1, f = 1, k = 0, hemi = 1 }) {
  if (!f && !k) return { v: 1.15 * G, turn: 0, cross: 90, hemi };
  const v = G / Math.hypot(f, k), turn = Math.atan2(f, k) * 180 / Math.PI; return { v, turn, cross: 90 - turn, hemi };
}
/** 各个力的向量 [x, n]。风速 v、风向转角 a（度） */
export function forces({ G = 1, f = 1, k = 0, hemi = 1 }, v, a) {
  const r = a * Math.PI / 180, d = [Math.sin(r) * hemi, Math.cos(r)], right = [d[1], -d[0]];
  return { wind: [d[0] * v, d[1] * v], press: [0, G], coriolis: [right[0] * hemi * f * v, right[1] * hemi * f * v], friction: [-d[0] * k * v, -d[1] * k * v] };
}
/** 空气从静止开始运动的路线：风向从垂直于等压线慢慢偏到平衡方向。返回 N+1 个 { x, n, a, v } */
export function track(o, N = 120, len = 1.9) {
  const e = wind(o), out = []; let x = 0, n = 0;
  for (let i = 0; i <= N; i++) { const t = i / N, a = e.turn * smooth(0, .62, t), v = e.v * smooth(-.12, .5, t); out.push({ x, n, a, v }); const r = a * Math.PI / 180; x += Math.sin(r) * e.hemi * v / e.v * len / N; n += Math.cos(r) * v / e.v * len / N; }
  return out;
}
/** 陆地 30° 左右；海面较光滑，更小 */
export const ROUGH = { land: Math.tan(30 * Math.PI / 180), sea: Math.tan(15 * Math.PI / 180) };
