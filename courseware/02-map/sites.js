// 主地形上的地形部位。坐标是米：x 从左边缘向东，y 从上边缘向南。
// 位置都由高程数据算出并核对过，tests/02-map.test.mjs 每次运行都会重新核对。
export const SIZE = 4600, STEP = 100;
export const PEAKS = [{ id: 'P1', x: 2827, y: 234, h: 2763 }, { id: 'P2', x: 675, y: 1872, h: 2666 }, { id: 'P3', x: 2665, y: 2800, h: 2419 }, { id: 'P4', x: 1494, y: 2683, h: 2361 }];
export const SADDLE = { x: 1890, y: 2890, h: 2242, between: ['P4', 'P3'] };
export const SADDLES = [SADDLE, { x: 1269, y: 1422, h: 2474, between: ['P1', 'P2'] }];
export const RIDGES = [
  { id: 'R1', path: [[558, 2079], [603, 2124], [615, 2350], [672, 2458], [675, 2845], [650, 2950]] },
  { id: 'R2', path: [[2350, 350], [1900, 700], [1510, 1130], [1300, 1420]] },
];
export const VALLEYS = [
  { id: 'V1', path: [[837, 2332], [845, 2530], [882, 2620], [912, 2773], [963, 2880], [1005, 3100]] },
  { id: 'V2', path: [[2872, 1377], [2850, 1500], [2790, 1660], [2818, 2060], [2890, 2151], [3124, 2196], [3304, 2323], [3592, 2620]] },
];
export const CLIFFS = [
  { id: 'K1', x: 4205, y: 2130, path: [[4060, 2250], [4150, 2165], [4250, 2080], [4330, 1960]] },
  { id: 'K2', x: 3330, y: 3150, path: [[3540, 2900], [3420, 3030], [3300, 3170], [3180, 3330]] },
];
/** 缓坡和陡坡，沿同一道南坡和东侧崖壁各取一段，水平距离相同 */
export const SLOPES = { gentle: [[1900, 3350], [1900, 3950]], steep: [[3080, 2960], [3560, 3320]] };

/** 点图认部位时：坡度到 STEEP 度叫陡坡，不到 FLAT 度叫平缓的地方 */
export const STEEP = 35, FLAT = 8;

/** 圆周上高于中心的比例 up 和高低交替次数 turn：山峰 up≈0，山脊 up 小，山谷 up 大，鞍部 turn≥4 */
export function around(f, x, y, r = 180, n = 48) {
  const c = f.at(x, y), s = Array.from({ length: n }, (_, i) => f.at(x + r * Math.cos(i / n * 2 * Math.PI), y + r * Math.sin(i / n * 2 * Math.PI)) > c); let turn = 0; s.forEach((v, i) => { if (v !== s[(i + 1) % n]) turn++; });
  return { up: s.filter(Boolean).length / n, turn };
}
export const distToPath = (x, y, path) => path.slice(1).reduce((m, b, i) => { const a = path[i], ex = b[0] - a[0], ey = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey))); return Math.min(m, Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t)); }, 1e9);
/** 这一点上下各 60 米的范围里，落差 100 米最少要走多远（米），也就是相邻两条等高线最近相隔多少；不到 100 米落差时返回 Infinity */
export function spacing(f, x, y) { const g = f.grad(x, y, 12), m = Math.hypot(g[0], g[1]) || 1, at = (d) => f.at(x + g[0] / m * d, y + g[1] / m * d); let best = Infinity; for (let a = -60; a <= 0; a += 3) for (let b = 0; b <= 60 && b - a < best; b += 3) if (at(b) - at(a) >= 100) best = b - a; return best; }
/** 陡崖：这一点自己的坡度到 70°，或者相邻等高线相隔不到 25 米。标注过的陡崖上，手指点偏 30 米以内也算 */
function cliffAt(f, x, y) { const s = (a, b) => f.slope(a, b, 9) >= 70; if (s(x, y) || spacing(f, x, y) < 25) return true; if (!CLIFFS.some((r) => distToPath(x, y, r.path) < 60)) return false; for (let i = 0; i < 16; i++) for (const r of [10, 20, 30]) if (s(x + r * Math.cos(i * Math.PI / 8), y + r * Math.sin(i * Math.PI / 8))) return true; return false; }
/** 这一点是哪种地形部位；坡度大但不是陡崖时返回 '陡坡'，哪种都不明显时返回 ''。标准从严，宁可不认，不能认错 */
export function formAt(f, x, y) {
  const near = (list, d) => list.some((p) => Math.hypot(p.x - x, p.y - y) < d); if (near(PEAKS, 130)) return '山峰'; if (near(SADDLES, 110)) return '鞍部';
  if (cliffAt(f, x, y)) return '陡崖'; const rest = f.slope(x, y, 40) >= STEEP ? '陡坡' : '';
  if (RIDGES.some((r) => distToPath(x, y, r.path) < 60)) return '山脊'; if (VALLEYS.some((r) => distToPath(x, y, r.path) < 60)) return '山谷';
  if (Math.min(x, y, SIZE - x, SIZE - y) < 200) return rest; // 离图边太近，周围看不全
  if (f.slope(x, y, 150) < 8) return rest; // 平缓的地方，弯曲不明显
  const u = [130, 200, 270].map((r) => around(f, x, y, r)), up = u.reduce((a, b) => a + b.up, 0) / 3; if (u.some((q) => q.turn !== 2)) return rest;
  return up <= .36 ? '山脊' : up >= .64 ? '山谷' : rest;
}
/** 经过这一点的等高线，截取离它 R 米以内的一段 */
export function contourThrough(f, x, y, R = 420) {
  let best = null, m = 1e9; for (const c of f.contour(f.at(x, y), { tol: 2 })) c.pts.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < m) { m = d; best = [c, i]; } }); if (!best) return [];
  const [c, i] = best, P = c.pts, n = P.length, at = (k) => (c.closed ? P[((k % (n - 1)) + n - 1) % (n - 1)] : P[k]), out = [P[i]]; for (const s of [1, -1]) for (let k = 1; k < n - 1; k++) { const q = at(i + s * k); if (!q || Math.hypot(q[0] - x, q[1] - y) > R) break; if (s > 0) out.push(q); else out.unshift(q); } return out;
}
/** 从 (x, y) 顺着最陡的方向往下流，返回流过的路线 */
export function flowDown(f, x, y, { step = 14, n = 120 } = {}) { const out = [[x, y]]; for (let i = 0; i < n; i++) { const g = f.grad(x, y, 24), m = Math.hypot(g[0], g[1]); if (m < .02) break; x -= g[0] / m * step; y -= g[1] / m * step; if (!f.inside(x, y)) break; out.push([x, y]); } return out; }
