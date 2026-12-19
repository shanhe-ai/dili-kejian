// 天气图的计算部分，不依赖 three 和页面，可以在 Node 里测试。气压场是解析函数，等压线、风向、雨区和各地的天气都从它算出。
// 地图坐标：x 向东 −6…6，y 向北 −4…4，北半球。等压线图是虚构的示意图，不对应真实地点。
import { deflect, windName, clamp, smooth } from './core.js';
export const MX = 6, MY = 4, STEP = 5;
/** 折点 → 平滑的曲线（Catmull–Rom） */
const curve = (p, n = 10) => { const o = []; for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(i - 1, 0)], b = p[i], c = p[i + 1], d = p[Math.min(i + 2, p.length - 1)]; for (let k = 0; k < n; k++) { const t = k / n, f = (j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); o.push([f(0), f(1)]); } } o.push(p[p.length - 1]); return o; };
/** 雨区离锋线的范围（冷气团一侧为正）：冷锋窄、在锋后；暖锋宽、在锋前；准静止锋宽，在冷气团一侧 */
export const BAND = { cold: [0, .85], warm: [0, 1.6], still: [0, 1.5] };
const front = (kind, warm, pts) => ({ kind, warm, pts: curve(pts) }); // warm：沿折点顺序走，暖气团在左手边（1）还是右手边（−1）
/** c：高低压中心 [x, y, 强度, 东西半径, 南北半径]；tr：锋所在的低压槽有多深；v：整个系统向东移动多远（播放用） */
export const MAPS = {
  // 高压在西、低压在东
  pair: { base: 1012, c: [[-3, .2, 22, 2.5, 2.5], [3.1, -.1, -22, 2.4, 2.4]], f: [], v: 0 },
  // 高压在北、低压在南
  ns: { base: 1012, c: [[-.4, 2.6, 21, 3.4, 1.9], [.2, -2.5, -21, 3.2, 1.9]], f: [], v: 0 },
  // 低压在北、高压在南
  sn: { base: 1012, c: [[.4, 2.5, -21, 3.2, 1.9], [-.2, -2.6, 21, 3.4, 1.9]], f: [], v: 0 },
  // 等压线疏密不同：低压西边密、东边疏
  dense: { base: 1014, c: [[-3.9, .5, 19, 2.0, 2.6], [-.6, 0, -27, 1.7, 2.2], [3.8, -.4, 5, 3.0, 3.0]], f: [], v: 0 },
  cold: { base: 1011, c: [[-.9, 3.7, -20, 2.7, 2.4], [-5.0, -.6, 19, 2.5, 3.0], [4.6, -1.6, 9, 2.8, 2.6]], f: [front('cold', 1, [[-.9, 3.6], [-1.0, 1.8], [-1.6, -.4], [-2.7, -3.0]])], tr: 7, v: 6 },
  warm: { base: 1012, c: [[-3.4, 3.3, -20, 2.7, 2.3], [3.8, 1.6, 12, 2.6, 2.4], [-1.8, -3.6, 9, 3.4, 1.8]], f: [front('warm', -1, [[-3.4, 3.2], [-2.0, 1.8], [-.6, -.2], [.2, -2.6]])], tr: 6, v: 5.4 },
  still: { base: 1011, c: [[-.5, 3.9, 15, 5.2, 2.0], [.6, -3.9, 13, 5.2, 2.0]], f: [front('still', -1, [[-5.9, -.6], [-3, -.1], [0, .25], [3, .1], [5.9, .5]])], tr: 7, v: 0 },
  // 锋面气旋：低压中心向西南伸出冷锋，向东南伸出暖锋
  cyclone: { base: 1013, c: [[-2.6, 1.5, -25, 2.6, 2.4], [-5.7, -1.8, 11, 2.0, 2.4], [3.8, 1.8, 8, 2.4, 2.6], [1.6, -4.2, 8, 3.0, 1.8]], f: [front('cold', 1, [[-2.6, 1.5], [-3.0, .3], [-3.8, -1.2], [-4.9, -2.7]]), front('warm', -1, [[-2.6, 1.5], [-1.2, 1.0], [.1, .1], [1.1, -1.1]])], tr: 7, v: 7.9 },
};
/** 点到锋线：d 为有正负的距离（冷气团一侧为正），t 为沿锋线的位置 0–1 */
export function toFront(f, x, y, s = 0) {
  let best = 1e9, d = 0, t = 0; const p = f.pts, n = p.length - 1; x -= s;
  for (let i = 0; i < n; i++) { const ax = p[i][0], ay = p[i][1], bx = p[i + 1][0] - ax, by = p[i + 1][1] - ay, L = bx * bx + by * by, k = clamp(((x - ax) * bx + (y - ay) * by) / L), ex = x - ax - bx * k, ey = y - ay - by * k, q = ex * ex + ey * ey; if (q < best) { best = q; d = (bx * ey - by * ex) > 0 ? 1 : -1; t = (i + k) / n; } }
  return { d: Math.sqrt(best) * d * -f.warm, t };
}
/** 海平面气压（百帕）。s：系统已经向东移动的距离 */
export function pressure(m, x, y, s = 0) {
  let p = m.base; for (const [a, b, h, sx, sy] of m.c) p += h * Math.exp(-(((x - s - a) / sx) ** 2 + ((y - b) / sy) ** 2));
  for (const f of m.f) { const { d, t } = toFront(f, x, y, s); p -= m.tr * Math.exp(-Math.sqrt(d * d + .002) / .85) * (f.kind === 'still' ? 1 : smooth(0, .25, t) * (1 - .6 * t)); } return p;
}
/** 水平气压梯度力的方向（单位向量，从高压指向低压）和大小（每单位距离多少百帕） */
export function force(m, x, y, s = 0) { const e = .06, gx = (pressure(m, x + e, y, s) - pressure(m, x - e, y, s)) / 2 / e, gy = (pressure(m, x, y + e, s) - pressure(m, x, y - e, s)) / 2 / e, k = Math.hypot(gx, gy) || 1e-9; return { dir: [-gx / k, -gy / k], k }; }
/** 近地面的风：dir 是风的去向，name 是风向 */
export function wind(m, x, y, s = 0) { const f = force(m, x, y, s), dir = deflect(f.dir, 'N'); return { dir, name: windName(dir), k: f.k }; }
/** 某地的天气：rain 雨、front 在哪种锋的雨区里、air 受冷气团还是暖气团控制（没有锋的图上为空） */
export function weatherOf(m, x, y, s = 0) {
  let rain = '', near = false, warm = m.f.length > 0;
  for (const f of m.f) { const { d, t } = toFront(f, x, y, s), b = BAND[f.kind]; if (d > 0) warm = false; if (t > .001 && t < .999) { if (d > b[0] && d <= b[1]) rain = f.kind; else if (d > b[0] - .35 && d < b[1] + .35) near = true; } }
  const low = m.c.find((c) => c[2] < -15 && Math.hypot((x - s - c[0]), y - c[1]) < .9);
  return { rain: rain || (low ? 'low' : ''), id: rain === 'cold' ? 'rain2' : rain || low ? 'rain1' : near ? 'cloudy' : 'sunny', air: m.f.length ? (warm ? '暖气团' : '冷气团') : '' };
}
/** 等压线：[{ v: 数值, pts: 折线, loop: 是否闭合 }]。系统整体平移，所以只算一次，范围向西多算 m.v；播放时平移即可 */
export function contours(m) {
  if (m.lines) return m.lines; const s = 0, ny = 64, nx = Math.round(8 * (2 * MX + m.v));
  const V = [], X = (i) => -MX - m.v + (2 * MX + m.v) * i / nx, Y = (j) => -MY + 2 * MY * j / ny; let lo = 1e9, hi = -1e9; for (let j = 0; j <= ny; j++) { V[j] = []; for (let i = 0; i <= nx; i++) { const v = V[j][i] = pressure(m, X(i), Y(j), s) + 1e-4; lo = Math.min(lo, v); hi = Math.max(hi, v); } }
  const out = [];
  for (let L = Math.ceil(lo / STEP) * STEP; L < hi; L += STEP) {
    const link = new Map(), P = new Map(), add = (a, b) => { for (const [p, q] of [[a, b], [b, a]]) { if (!link.has(p)) link.set(p, []); link.get(p).push(q); } };
    const H = (i, j) => { const k = `h${i},${j}`; if (!P.has(k)) P.set(k, [X(i + (L - V[j][i]) / (V[j][i + 1] - V[j][i])), Y(j)]); return k; }, W = (i, j) => { const k = `v${i},${j}`; if (!P.has(k)) P.set(k, [X(i), Y(j + (L - V[j][i]) / (V[j + 1][i] - V[j][i]))]); return k; };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = V[j][i] > L, b = V[j][i + 1] > L, c = V[j + 1][i + 1] > L, d = V[j + 1][i] > L, e = []; if (a !== b) e.push(H(i, j)); if (b !== c) e.push(W(i + 1, j)); if (c !== d) e.push(H(i, j + 1)); if (d !== a) e.push(W(i, j));
      if (e.length === 2) add(e[0], e[1]); else if (e.length === 4) { if (a === ((V[j][i] + V[j][i + 1] + V[j + 1][i] + V[j + 1][i + 1]) / 4 > L)) { add(e[0], e[1]); add(e[2], e[3]); } else { add(e[0], e[3]); add(e[1], e[2]); } }
    }
    const used = new Set(), walk = (k) => { const p = [k]; used.add(k); for (;;) { const n = (link.get(p[p.length - 1]) || []).find((q) => !used.has(q)); if (!n) break; used.add(n); p.push(n); } return p; };
    const ends = [...link.keys()].filter((k) => link.get(k).length === 1); for (const k of [...ends, ...link.keys()]) if (!used.has(k)) { const p = walk(k), loop = link.get(p[0]).length > 1; if (p.length > 3) { const q = p.map((a) => P.get(a)); if (loop) q.push(q[0]); out.push({ v: L, pts: q, loop }); } }
  }
  return (m.lines = out);
}
/** 锋线旁边的带子（雨区），返回多边形 */
export function bandOf(f, d0 = BAND[f.kind][0], d1 = BAND[f.kind][1]) {
  const side = (d) => f.pts.map((p, i) => { const a = f.pts[Math.max(i - 1, 0)], b = f.pts[Math.min(i + 1, f.pts.length - 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = i / (f.pts.length - 1), w = f.kind === 'still' ? 1 : Math.min(1, .45 + t * 1.6); return [p[0] + (b[1] - a[1]) / L * d * f.warm * w, p[1] - (b[0] - a[0]) / L * d * f.warm * w]; });
  return [...side(d0), ...side(d1).reverse()];
}
export const inPoly = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

