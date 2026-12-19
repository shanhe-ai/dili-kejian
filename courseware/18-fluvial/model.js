// 各场景的示意模型：河谷（长、深、宽可调）、冲积扇、河漫滩、村落选址用的谷地。不依赖 three，可以在 Node 里测试。
import { NX, NZ, N, DX, SX, SY, clamp, lerp, smooth, noise, fbm, ridge, grid, at, Near, curvature } from './core.js';
import { carve, layers } from './film.js';

// ---------- 场景 1：三种侵蚀 ----------
const G = { plat: grid((x, y) => .40 + .045 * (1 - x / SX) + .035 * (ridge(x * 1.6 + 5, y * 1.6 + 2) - .5) + .006 * fbm(x * 13, y * 13, 3)), cut: grid((x, y) => ridge(x * 3.6 + 1.7, y * .9 + (y < .625 ? 4 : 11), 4)), wob: grid((x, y) => fbm(x * 8, y * 8, 4)), layer: grid((x, y) => noise(x * 2, y * 2)) };
export const gorgeAxis = (x) => .625 + .055 * Math.sin(x * 2.3 + .4) + .022 * Math.sin(x * 5.6 + 1);
/** len、deep、wide 都是 0–1。返回沟头位置、谷底宽、谷口深度（模型单位） */
export function gorge(L, { len, deep, wide }) {
  L.clear(); const head = lerp(1.42, .22, len), D = lerp(.045, .31, deep), wb = lerp(.016, .30, wide), river = .030, mouth = .40 - D, bed = (x) => mouth + (.44 - mouth) * Math.pow(clamp(1 - (x - head) / (SX - head), 0, 1), lerp(3.2, 5.5, len)) * .55; // 纵剖面上陡下缓
  const k0 = lerp(1.65, 1.15, wide);
  for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) {
    const x = i * DX, y = j * DX, p = G.plat[k], t = clamp((x - head) / (SX - head), 0, 1), w = (river + (wb * smooth(0, .45, t))) / 2, a = y - gorgeAxis(Math.max(x, head)), d = x < head ? Math.sqrt((head - x) * (head - x) * 1.32 + a * a) : Math.abs(a), side = lerp(.55, 1.5, G.cut[k]), v = Math.max(0, d * (1 + .55 * (side - 1) * smooth(.01, .10, d)) - w), slope = k0 * (1 + .25 * Math.sin((p - v) * 60)), z = bed(Math.max(x, head + .001)) + .004 + v * slope + .010 * G.wob[k] * smooth(0, .05, v);
    const e = p - z, r = .010; const h = e > r ? z : e < -r ? p : p - (e + r) * (e + r) / (4 * r); L.h[k] = h; L.base[k] = v <= 0 && x > head ? h - .016 : h - .004; L.fresh[k] = v < .004 && x > head && wide > .04 ? .75 * smooth(0, .25, wide) : 0;
  }
  const line = []; for (let x = head - .02; x < SX + .06; x += .02) line.push(x, gorgeAxis(Math.max(x, head)) + Math.min(wb * .32, .05) * smooth(head + .1, head + .5, x) * Math.sin((x - head) * 8.5)); const X = (s) => line[Math.min(line.length / 2 - 1, Math.round(s)) * 2];
  carve(L, Float32Array.from(line), { w: (s) => lerp(.018, river, smooth(0, 8, s)), level: (s) => bed(clamp(X(s), head + .001, SX)) + .006, depth: .012, flow: 1.15, reach: 1.5, soft: 2.5 });
  return { head, D, wb: wb + river, mouth, bed, line };
}
/** 河谷某处的横剖面：谷肩之间的宽和深 */
export function sectionOf(h, x, n = 125) { const r = []; for (let i = 0; i <= n; i++) { const y = SY * i / n; r.push([y, at(h, x, y)]); } return r; }

// ---------- 场景 4：冲积扇 ----------
export const FAN = { edge: .78, apex: [.70, .625], plain: .11 };
const F = {
  mount: grid((x, y) => { const e = FAN.edge + .05 * noise(y * 3.1, 2) + .018 * noise(y * 11, 5), d = e - x; return d < 0 ? 0 : (1 - Math.exp(-d / .20)) * (.30 + .32 * ridge(x * 2.3 + 1, y * 2.3 + 8, 5)) + .05 * smooth(0, .05, d) * ridge(x * 6, y * 6, 3); }),
  rough: grid((x, y) => fbm(x * 7, y * 7, 4)), fine: grid((x, y) => fbm(x * 24, y * 24, 3)), lobe: grid((x, y) => fbm(x * 3.3 + 9, y * 3.3, 3)),
};
/** 出山口的峡谷中线 */
const canyon = (cy, s) => (x) => cy + (FAN.apex[0] - x) * .30 * Math.sin((x + s) * 5.2) * .6;
/**
 * vol 0–1：堆了多少泥沙；slope 0–1：山口外原来的坡度（0 平缓，1 陡）；apexes：山口的 y 坐标；turn：河道摆动的相位
 * 返回每个扇的半径和顶高
 */
export function fan(L, { vol = 1, slope = 0, apexes = [FAN.apex[1]], turn = 0, flow = 1, size = 1, water = true } = {}) {
  L.clear(); const ax = FAN.apex[0], S = lerp(.02, .20, slope), V = Math.pow(clamp(vol, 0, 1), .42) * size, Rr = V * lerp(.80, .40, slope) + .001, top = V * lerp(.135, .045, slope);
  const plain = (x) => FAN.plain + (SX - x) * S * .55, cans = apexes.map((y, i) => canyon(y, i * 1.7)), info = [];
  for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) {
    const x = i * DX, y = j * DX, p = plain(Math.max(x, .2)) + .0035 * F.rough[k]; let h = p + F.mount[k], gr = 0, fr = 0; const bedrock0 = h;
    if (x < ax + .08) for (const c of cans) { const d = Math.abs(y - c(x)), w = .020 + .012 * F.rough[k], z = plain(ax) + top * .96 + (ax - x) * .34 + Math.max(0, d - w) * (1.55 + .5 * F.lobe[k]); if (x < ax + .02 && z < h) { h = z; if (d < w + .006) { fr = .8; gr = 1; } } }
    const bedrock = Math.min(bedrock0, h); let add = 0, rr = 1;
    for (const yy of apexes) { const dx = x - ax, r = Math.sqrt(dx * dx + (y - yy) * (y - yy)) * (1 + .13 * F.lobe[k]), q = r / Rr; if (q < 1 && dx > -.05) { const z = plain(ax) + (plain(ax + r) - plain(ax)) + top * Math.pow(1 - q, 1.35) * (1 - .0 * q) + .0022 * F.fine[k] * (1 - q); if (z - h > add) { add = z - h; rr = q; } } }
    if (add > 0) { h += add; fr = Math.max(fr, smooth(0, .004, add) * (.62 + .3 * (1 - rr))); gr = 1 - rr; }
    L.h[k] = h; L.base[k] = Math.min(bedrock, h - .003); L.fresh[k] = fr; L.coarse[k] = gr * gr * 1.2; L.veg[k] = 1; if (add > 0 && rr > .80) L.wet[k] = .28 * smooth(.8, .95, rr);
  }
  if (water) apexes.forEach((yy, n) => {
    const c = cans[n], up = []; for (let x = .06; x < ax; x += .02) up.push(x, c(x)); const a0 = Math.sin(turn * 1.9 + n * 2) * .62 + Math.sin(turn * .73 + n) * .30, reach = Math.max(.04, Rr * 1.02), arms = vol < .02 ? [0] : [-.36, 0, .30];
    const lvl = (x, y) => at(L.h, x, y) + .0015; carve(L, Float32Array.from([...up, ax + .01, yy]), { w: .022, level: (s) => lvl(up[Math.min(up.length - 2, Math.round(s) * 2)], up[Math.min(up.length - 1, Math.round(s) * 2 + 1)]), depth: .007, flow: 1.5 * flow, bend: 0, reach: 1.1, soft: 3 });
    for (const [m, e] of arms.entries()) { const l = [ax - .005, yy]; let x = ax, y = yy, a = a0 * .5; for (let r = 0; r < reach; r += .014) { a += (a0 + e - a) * .10 + .16 * noise(r * 16 + n * 5 + m * 9, turn * 1.3 + 4); x += Math.cos(a) * .014; y += Math.sin(a) * .014; l.push(x, y); if (x > SX + .03 || y < -.03 || y > SY + .03) break; } if (l.length < 6) continue; const H0 = l.map((v, i) => (i % 2 ? 0 : lvl(v, l[i + 1]))).filter((_, i) => i % 2 === 0), z = (s) => { const i = Math.min(H0.length - 2, s | 0); return lerp(H0[i], H0[i + 1], s - i); }, nn = l.length / 2; carve(L, Float32Array.from(l), { w: (s) => lerp(.016, .009, s / nn), level: z, depth: .005, flow: lerp(1.2, .5, vol) * flow, bend: 0, reach: 1.2, soft: 1.2 }); }
  });
  info.push({ R: Rr, top, plain }); return info[0];
}
/** 扇面按离扇顶的相对距离 q（0–1）分三段，每段一种颗粒：按钮、点击和平面图都用这一套。mm 是这一段两头的颗粒大小（示意） */
export const FAN_PARTS = [{ to: .30, name: '扇顶', grain: '砾石', mm: [120, 2] }, { to: .68, name: '扇中', grain: '沙', mm: [2, .0625] }, { to: 1, name: '扇缘', grain: '粉沙、黏土', mm: [.0625, .008] }];
export const fanPart = (q) => FAN_PARTS.find((p) => q < p.to) || FAN_PARTS[2];
export const grainAt = (q) => { const p = fanPart(q), a = p === FAN_PARTS[0] ? 0 : FAN_PARTS[FAN_PARTS.indexOf(p) - 1].to; return p.mm[0] * Math.pow(p.mm[1] / p.mm[0], clamp((q - a) / (p.to - a), 0, 1)); };

// ---------- 场景 5：河漫滩 ----------
const P = { rough: grid((x, y) => fbm(x * 6, y * 6, 4)), wig: grid((x) => .05 * Math.sin(x * 3.4 + .5) + .02 * Math.sin(x * 8 + 2)) };
export const FP = { low: .155, bank: .215, w: .20, stages: ['水下堆积', '枯水季节露出', '洪水季节再堆积', '连成平原'] };
/**
 * t 0–4：河漫滩形成的四个阶段；flood 0–1：水位从枯水到洪水。
 * 沿着河看过去：河道从左往右移（右岸是凹岸，左岸是凸岸），在左边留下越来越宽的河漫滩
 */
export function floodplain(L, t, flood) {
  L.clear(); const s = clamp(t / 4, 0, 1), right = lerp(1.02, 1.62, smooth(0, 1, s)), left0 = .42, bar = smooth(0, 1, t), mud = .030 * smooth(1.6, 4, t), w = FP.w, lev = lerp(FP.low, FP.bank + .026, flood), thal = FP.low - .058;
  for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) {
    const x = i * DX - P.wig[j * NX + Math.round(j * DX / SX * (NX - 1))] * 0 - .05 * Math.sin(j * DX * 3.6 + .6), old = FP.bank + .03 + .010 * P.rough[k] + .12 * smooth(.30, -.05, x) + .10 * smooth(1.75, 2.1, x), wallL = FP.low - .058 + Math.max(0, left0 - x) * 2.2, wallR = thal + Math.max(0, x - right) * 3.4;
    const rock = Math.min(old, Math.max(wallL, wallR, thal - .004)); // 河谷的基岩面：河道移动时削平的底面
    const c = right - .035, q = (c - x) / (c - left0), incl = thal + (FP.low + .012 * bar - thal + .004 * P.rough[k]) * smooth(0, lerp(1.9, .34 * w / (c - left0) * 2.6, bar), clamp((c - x) / w, 0, 9) / 1.9 * (bar > .0 ? 1 : 0)); let dep = Math.max(rock, Math.min(old, lerp(rock, incl, bar))); // 凸岸的水下堆积体：先粗砾石
    const top = dep + (dep > FP.low - .006 ? mud * smooth(0, .12, (c - w * .55 - x)) * (1 + .12 * P.rough[k]) : 0); const h = Math.min(old, Math.max(dep, top)); L.h[k] = h; L.base[k] = x > left0 - .12 && x < right + .02 ? Math.min(rock, h) : h - .005;
    const sed = h - rock; L.fresh[k] = sed > .003 && x < right ? lerp(.9, .18, smooth(2.2, 4, t) * smooth(.02, .2, c - w - x)) * smooth(.002, .01, sed) : x > left0 && x < right ? .8 : 0; L.coarse[k] = clamp(1 - mud / .016, 0, 1); L.water[k] = lev; L.fy[k] = h < lev ? clamp((lev - h) / .05, 0, 1.2) * (x > c - w ? 1.2 : .35) : 0; L.veg[k] = 1; if (t > 3.2 && sed > .01) L.farm[k] = smooth(3.2, 3.8, t) * smooth(.04, .10, c - w - x);
  }
  return { lev, right, left0, coarse: FP.low + .014 };
}

// ---------- 场景 3：一段弯曲的河 ----------
/** 正弦派生曲线：天然河弯最接近的样子。w 河宽，turn 最大偏角（弧度） */
export const BEND = { w: .125, level: .2, depth: .062, turn: 1.12 };
export function bendLine(turn = BEND.turn, M = 1.62, n = 260) { const l = [], ds = 3.1 / n; let x = 0, y = 0; for (let i = 0; i <= n; i++) { l.push(x, y); const a = turn * Math.sin(2 * Math.PI * (i + .5) * ds / M); x += Math.cos(a) * ds; y += Math.sin(a) * ds; } const xs = l[l.length - 2], k = 2.36 / xs, m = l.filter((_, i) => i % 2).reduce((a, b) => a + b, 0) / (n + 1); return Float32Array.from(l.map((v, i) => (i % 2 ? (v - m) * k + .625 : v * k - .18))); }
const B = { h: grid((x, y) => .232 + .010 * fbm(x * 4, y * 4, 4) + .003 * fbm(x * 18, y * 18, 2)) };
export function bendland(L, line, { glow = 0, flow = 1.25 } = {}) {
  L.clear(); for (let k = 0; k < N; k++) { L.h[k] = B.h[k]; L.fresh[k] = 0; } carve(L, line, { w: BEND.w, level: BEND.level, depth: BEND.depth, flow, glow, reach: 1.9, soft: .9 });
  for (let k = 0; k < N; k++) { const d = L.h[k] - BEND.level; if (d > .022) L.fresh[k] = 0; L.base[k] = Math.min(L.h[k] - .002, .105 + .012 * B.h[k]); } return L;
}
/** 沿河的位置 s（点号）、离中线 d（右岸为正）处的坐标和流向 */
export function along(line, s, d = 0) { const m = line.length / 2, i = clamp(s | 0, 0, m - 2), t = clamp(s - i, 0, 1), ex = line[i * 2 + 2] - line[i * 2], ey = line[i * 2 + 3] - line[i * 2 + 1], e = Math.hypot(ex, ey) || 1; return { x: line[i * 2] + ex * t - ey / e * d, y: line[i * 2 + 1] + ey * t + ex / e * d, tx: ex / e, ty: ey / e }; }

// ---------- 场景 6：选址用的谷地，和平原上的村落 ----------
/** level 平时水位，years 一般洪水的最高水位，max 大洪水的最高水位。h 没有河槽的地面，top 画面上的地面；dist、side、pos 到河道中线的距离、在哪一侧、对着中线的哪一点 */
export const SITE = { level: .120, years: .14208, max: .166, line: null, dist: null, h: null, hill: .24 };
const siteAxis = (x) => .56 + .05 * Math.sin(x * 2.1 + .4);
/** 北边（画面里面）是陡坡和一条山沟，南边（靠近看的人）由河漫滩过渡到地势较高的平地 */
function siteBuild() {
  if (SITE.h) return; const line = []; for (let x = -.06; x <= SX + .07; x += .02) line.push(x, siteAxis(x) + .085 * Math.sin(x * 5.2 + .6)); SITE.line = Float32Array.from(line); const near = new Near().add(SITE.line, 3); SITE.dist = Float32Array.from(near.dist, Math.abs); SITE.side = near.dist.slice(); SITE.pos = near.pos; SITE.bend = curvature(SITE.line, 2); SITE.sharp = Math.max(...SITE.bend.slice(4, -4).map(Math.abs));
  SITE.h = grid((x, y) => {
    const a = y - siteAxis(x) + .020 * noise(x * 5, y * 5), r = fbm(x * 7, y * 7, 4); if (a > 0) return .133 + .006 * smooth(0, .18, a) + .034 * smooth(.19, .29, a) + .018 * smooth(.3, .75, a) + .0035 * r;
    const b = -a, gx = 1.36 + .05 * Math.sin(y * 9), gully = Math.exp(-(((x - gx) / .055) ** 2)), fanD = Math.hypot(x - gx, (b - .235) * 1.3), f = .133 + .006 * smooth(0, .15, b) + .0035 * r, hill = Math.max(0, b - SITE.hill - .03 * noise(x * 4, 3)) * .62 * (.72 + .6 * ridge(x * 2.2 + 3, y * 2.2, 3)) * (1 - .62 * gully);
    return Math.max(f + hill, f + .055 * Math.pow(clamp(1 - fanD / .17, 0, 1), 1.2) * (b < .36 ? 1 : 0));
  }); const T = layers(); T.clear(); T.h.set(SITE.h); riverbed(T); SITE.top = T.h;
}
const riverbed = (L) => carve(L, SITE.line, { w: .062, level: SITE.level, depth: .020, flow: 1.1, reach: 1.8, soft: .8 });
/** flood：水位；farm 0–1：耕地显示多少；glow 0–1：耕地高亮 */
export function site(L, { flood = SITE.level, farm = 1, glow = 0 } = {}) {
  siteBuild(); L.clear(); L.h.set(SITE.h); L.fresh.fill(0); riverbed(L);
  for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) {
    const x = i * DX, y = j * DX, a = y - siteAxis(x), d = SITE.dist[k]; L.base[k] = a > -SITE.hill && a < .26 ? Math.min(L.h[k] - .002, SITE.level - .026) : L.h[k] - .005; const f = a > 0 ? smooth(.06, .085, d) : smooth(.06, .085, d) * smooth(-.225, -.20, a) * (Math.hypot(x - 1.36, (a + .235) * 1.3) > .19 ? 1 : 0); L.farm[k] = f * farm; if (glow && f > .5) L.dep[k] = glow * .55; if (a < -.15 && Math.hypot(x - 1.36, (a + .235) * 1.3) < .15) L.fresh[k] = .6;
    if (flood > SITE.level + .0005 && L.h[k] < flood) { L.water[k] = flood; if (!L.fx[k]) L.fx[k] = .4 * smooth(0, .02, flood - L.h[k]); }
  }
  return L;
}
/** 一个村落的房子：河里和画面以外的不盖。top 是每座房子脚下的地面高度（画面上的地面） */
export function settle(x, y, n = 13, seed = 1) { siteBuild(); return village(x, y, n, { seed }).filter((o) => at(SITE.dist, o.x, o.y) > .045 && o.x > .012 && o.x < SX - .012 && o.y > .012 && o.y < SY - .012).map((o) => ({ ...o, top: at(SITE.top, o.x, o.y) })); }
/** 一座房子在水位 level 时是不是被淹。面板、村名标签、房子的颜色都用这一个判断 */
export const under = (o, level) => level > o.top + .001;
/** 水位 level 时一个村落：0 没有被淹，1 部分被淹，2 被淹（一半以上的房子） */
export function drowned(huts, level) { const k = huts.filter((o) => under(o, level)).length; return k === 0 ? 0 : k * 2 < huts.length ? 1 : 2; }
/** 一处村址的条件，都是示意地形里的相对远近。返回面板上每一行的 [名称, 文字, 0 好｜1 一般｜2 不利] */
export function judge(x, y, huts = settle(x, y)) {
  siteBuild(); const d = at(SITE.dist, x, y), a = y - siteAxis(x), slope = Math.hypot(at(SITE.h, x + .03, y) - at(SITE.h, x - .03, y), at(SITE.h, x, y + .03) - at(SITE.h, x, y - .03)) / .06;
  let lo = 9, hi = 0; for (let i = 0; i <= 24; i++) { const r = i ? (i % 2 ? .10 : .05) : 0, v = at(SITE.h, x + Math.cos(i * .524) * r, y + Math.sin(i * .524) * r); lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const steep = hi - lo > .06, step = slope > .24, gully = a < 0 && Math.hypot(x - 1.36, (a + .235) * 1.3) < .21, foot = a < -(SITE.hill - .09); // 四周高低差大才算陡坡；河漫滩边上的矮坎只是一小段斜坡
  const k = Math.round(y / DX) * NX + Math.round(x / DX), c = SITE.bend[Math.round(SITE.pos[k])], bank = d > .16 ? 0 : Math.abs(c) < .25 * SITE.sharp ? 1 : c * SITE.side[k] < 0 ? 3 : 2; // 和场景 3 一样：曲率为负时右岸是凹岸
  const low = drowned(huts, SITE.years), top = drowned(huts, SITE.max), o = { d, inRiver: d < .036, steep, water: d < .42 ? (steep ? 1 : 0) : d < .56 ? 1 : 2, farm: steep ? 2 : step || foot ? 1 : 0, flood: low === 2 ? 5 : low === 1 ? 2 + top : top, slide: gully || steep ? 2 : foot ? 1 : 0, bank };
  o.rows = [['用水', d < .42 && steep ? '近，但要爬坡' : ['近，方便', '较远', '远，不便'][o.water], o.water], ['耕地', ['平坦开阔', '较少', '坡陡，难耕种'][o.farm], o.farm], ['洪水', ['淹不到', '大洪水时部分被淹', '大洪水时被淹', '经常部分被淹', '经常部分被淹，大洪水时被淹', '经常被淹'][o.flood], [0, 1, 1, 1, 1, 2][o.flood]], ['滑坡、泥石流', ['远离', '靠近山坡', '危险'][o.slide], o.slide], ['河岸', ['不受影响', '河道较直，变化小', '凸岸：泥沙堆积', '凹岸：受侵蚀，河岸会后退'][bank], bank === 3 ? 1 : 0]]; return o;
}
const PL = { rough: grid((x, y) => .002 * fbm(x * 5, y * 5, 4)) };
export const PLAIN = {
  big: { rivers: [{ w: .05, f: (x) => .20 + .04 * Math.sin(x * 3) }], towns: [[.42, .62, 54], [1.12, .88, 62], [1.64, .52, 50]] },
  net: { rivers: [.16, .42, .70, .98].map((y, i) => ({ w: i === 1 ? .04 : .028, f: (x) => y + .035 * Math.sin(x * 4 + i * 1.8) })), cross: [.32, .78, 1.22, 1.68].map((x, i) => ({ w: .024, f: (y) => x + .04 * Math.sin(y * 5 + i * 2.1) })), towns: [[.18, .30, 9], [.55, .29, 8], [1.0, .31, 10], [1.46, .28, 8], [1.84, .30, 8], [.16, .56, 8], [.55, .57, 10], [1.0, .55, 9], [1.45, .57, 8], [1.85, .56, 9], [.17, .85, 8], [.56, .84, 9], [1.0, .85, 8], [1.46, .84, 10], [1.84, .85, 8], [.4, 1.12, 9], [1.05, 1.12, 10], [1.6, 1.12, 8]] },
};
/** 平原：kind 为 big（耕地连片）或 net（河网密布） */
export function plainland(L, kind) {
  L.clear(); const q = PLAIN[kind]; for (let k = 0; k < N; k++) { L.h[k] = .132 + PL.rough[k]; L.fresh[k] = 0; L.farm[k] = 1; } const path = (r, v) => { const l = []; for (let s = -.06; s <= (v ? SY : SX) + .07; s += .03) l.push(...(v ? [r.f(s), s] : [s, r.f(s)])); return Float32Array.from(l); };
  for (const [list, v] of [[q.rivers, 0], [q.cross || [], 1]]) for (const r of list) { const n = carve(L, path(r, v), { w: r.w, level: .124, depth: .014, flow: v ? .5 : .8, reach: 2, soft: .8 }); for (let i = 0; i < n.n; i++) if (Math.abs(n.dist[n.list[i]]) < r.w / 2 + .010) L.farm[n.list[i]] = 0; }
  for (let k = 0; k < N; k++) L.base[k] = L.h[k] - .006; for (const [x, y, n] of q.towns) { const r = .0175 * Math.sqrt(n) + .012; for (let j = Math.max(0, (y - r) / DX | 0); j <= Math.min(NZ - 1, (y + r) / DX); j++) for (let i = Math.max(0, (x - r) / DX | 0); i <= Math.min(NX - 1, (x + r) / DX); i++) if (Math.hypot(i * DX - x, j * DX - y) < r) L.farm[j * NX + i] = 0; } return q;
}
/** 一个村落的房子：围着中心一圈圈排开 */
export function village(x, y, n = 14, { s = .025, gap = .0165, seed = 1 } = {}) { const r = []; for (let i = 0; i < n; i++) { const a = i * 2.39996 + seed, d = gap * 1.75 * Math.sqrt(i + .3); r.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, s: s * (.86 + .28 * ((i * 7 + seed) % 5) / 4), a: (i % 3) * 1.57 + .12 * Math.sin(i * 5) }); } return r; }
