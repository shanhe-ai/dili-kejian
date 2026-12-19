// 天气系统的计算部分，不依赖 three，可以在 Node 里测试。画面、曲线、平面图都从这里取数，所以始终对得上。
// 剖面坐标：x 向右，y 向上。锋线在 x = F。d 是到锋线的水平距离，冷气团一侧为正、暖气团一侧为负。
// side = 1：冷气团在左；side = −1：冷气团在右。三种锋都从左向右看。
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/**
 * 云贵高原一带的地面起伏（0–1，左高右低），只有昆明准静止锋用。昆明在左边的高处，贵阳也在高原上，
 * 高度是昆明的 GUI（真实约为 1100 米比 1900 米），再往右（东北方向）继续降低。与 front.js 着色器里的 gy 同一个式子
 */
export const GUI = .58;
export const land = (x) => 1 - (1 - GUI) * smooth(-2.6, 1.4, x) - (GUI - .18) * smooth(3, 6, x);
/** 锋面高度 = A · d^P；cl：云的范围（d），th：云的厚度（近锋线、远端）；r：雨区范围（d）；rain：雨的强度；cv：冷气团移动的方向和快慢 */
export const KIND = {
  cold: { name: '冷锋', side: 1, A: 2.05, P: .60, cl0: -.55, cl1: 2.5, th0: 1.75, th1: .5, r0: -.30, r1: 1.90, rain: .85, cv: 1, symC: 1, symW: 0 },
  warm: { name: '暖锋', side: -1, A: .74, P: .95, cl0: -.1, cl1: 5.4, th0: 1.25, th1: .18, r0: -.05, r1: 3.7, rain: .34, cv: -.8, symC: 0, symW: 1 },
  still: { name: '准静止锋', side: 1, A: .50, P: .95, cl0: -.1, cl1: 6.4, th0: 1.0, th1: .4, r0: -.05, r1: 4.9, rain: .30, cv: .45, symC: 1, symW: 1 },
};
// 昆明准静止锋：冷气团在右（贵阳一侧），锋面更平缓；kun0 是锋面到来之前。只给平面图用，数值与场景 4 的立体模型相同
KIND.kun = { ...KIND.still, side: -1, A: .34, r0: .4, r1: 5.6 }; KIND.kun0 = KIND.kun;
/** d 处的降水强度，0–1。与 front.js 着色器里的 wetAt 同一个式子 */
export const rainAt = (k, d) => k.rain * smooth(k.r0, k.r0 + .35, d) * (1 - smooth(mix(k.r0, k.r1, .55), k.r1, d));
/** 锋过境时某地的位置：t 是过境前后的小时数 */
export const HOURS = { cold: 12, warm: 24 };
export const REACH = 5;
/** t（小时）→ 锋线位置 F。锋总是从左向右移动 */
export const frontAt = (kind, t) => REACH * t / HOURS[kind];
/** t → 当地到锋线的距离 d（当地在 x = 0） */
export const dAt = (kind, t) => frontAt(kind, t) * KIND[kind].side;

/** 过境时一个地方的气温、气压（示意数值）。t0、t1：过境前后气温；p0、p1：气压 */
export const CASE = {
  cold: { kind: 'cold', name: '秋雨', t0: 20, t1: 9, p0: 1008, p1: 1021 },
  storm: { kind: 'cold', name: '夏季暴雨', t0: 32, t1: 23, p0: 999, p1: 1007 },
  wave: { kind: 'cold', name: '寒潮', t0: 6, t1: -7, p0: 1018, p1: 1039 },
  dust: { kind: 'cold', name: '沙尘暴', t0: 18, t1: 6, p0: 1005, p1: 1020 },
  warm: { kind: 'warm', name: '暖锋', t0: 8, t1: 17, p0: 1018, p1: 1008 },
};
export function tempAt(c, t) {
  if (c.kind === 'cold') return mix(c.t0, c.t1, .82 * smooth(-.6, 3.2, t) + .18 * smooth(2, 12, t));
  return mix(c.t0, c.t1, .20 * smooth(-22, -3, t) + .80 * smooth(-3.5, 3.5, t)); // 暖锋：升温比较缓
}
export function pressAt(c, t) {
  if (c.kind === 'cold') return c.p0 - 2 * smooth(-11, 0, t) * (1 - smooth(0, 2, t)) + (c.p1 - c.p0) * smooth(0, 10, t); // 锋线处最低，过后上升
  return mix(c.p0, c.p1, smooth(-22, 1.5, t)); // 锋前下降，过后变化不大
}
export const rainNow = (c, t) => rainAt(KIND[c.kind], dAt(c.kind, t));
/** 过境前、过境时、过境后：下雨的时段算“过境时”，曲线、底色和文字共用 */
export function phases(c) {
  const H = HOURS[c.kind]; let a = null, b = null;
  for (let t = -H; t <= H; t += .05) if (rainNow(c, t) > .012 || Math.abs(t) < .3) { if (a === null) a = t; b = t; }
  return [a, b];
}
export const phaseOf = (c, t) => { const [a, b] = phases(c); return t < a ? 0 : t <= b ? 1 : 2; };

// ---------- 气旋和反气旋 ----------
/**
 * 近地面气流的旋转方向，从上往下看，1 逆时针，−1 顺时针。
 * 空气由高压流向低压，北半球向右偏、南半球向左偏。
 */
export function spin(type, hemi) { const d = deflect(type === 'low' ? [-1, 0] : [1, 0], hemi); return Math.sign(d[1]); } // 在中心的东侧（x = 1）看：北分量为正就是逆时针
/** 近地面的风向与水平气压梯度力的夹角（示意值；摩擦力使风斜穿等压线） */
export const DEFLECT = 45;
/** 气旋模型上三条等压线的半径 */
export const RINGS = [1.15, 2.25, 3.35];
/** 把水平气压梯度力的方向（x 东、y 北）偏转成近地面风向。k：偏转的程度，1 是实际情况 */
export function deflect([x, y], hemi, k = 1) { const a = (hemi === 'N' ? -1 : 1) * DEFLECT * k * Math.PI / 180; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; }
/** 近地面气流的一条流线（从上往下看，x 东、y 北，外圈半径 1）。a0：外圈上的角度；顺着气流方向排列 */
export function streamline(type, hemi, a0, r0 = 1, r1 = .2, k = 1, n = 40) {
  const p = [], S = hemi === 'N' ? 1 : -1, tn = Math.tan(DEFLECT * k * Math.PI / 180);
  for (let i = 0; i <= n; i++) { const r = mix(r0, r1, i / n), a = a0 + S * tn * Math.log(1 / r); p.push([r * Math.cos(a), r * Math.sin(a)]); }
  return type === 'low' ? p : p.reverse();
}
const DIR8 = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
/** 风的去向（x 东、y 北）→ 风向名称（风从哪里来） */
export const windName = ([x, y]) => DIR8[Math.round(((Math.atan2(-x, -y) * 180 / Math.PI + 360) % 360) / 45) % 8] + '风';
