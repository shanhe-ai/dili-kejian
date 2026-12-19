// 泥石流的计算：哪里会被冲到、什么时候冲到、人跑不跑得掉。不依赖三维引擎，可以在 Node 里测试。
export const SPEED = 8, WARN = 620; // 泥石流前锋每秒走多少米；前锋离人还有多远时听到轰鸣声（米）
/** 雨的大小 → 泥石流的规模（1 是沟谷刚好被灌满） */
export const RAIN = [{ name: '小雨', size: .1 }, { name: '中雨', size: .24 }, { name: '大雨', size: .62 }, { name: '暴雨', size: 1.08 }];
/** F：{ n, size, T, Q, D }，T 是沿沟到出口的距离（米），Q 是离沟底的相对高度，D 是泥石流厚度（米） */
export function look(F, k, x, y) {
  const u = Math.max(0, Math.min(F.n - 1.001, x / F.size * (F.n - 1))), v = Math.max(0, Math.min(F.n - 1.001, y / F.size * (F.n - 1))), i = u | 0, j = v | 0, p = u - i, q = v - j, a = F[k], o = j * F.n + i;
  return (a[o] * (1 - p) + a[o + 1] * p) * (1 - q) + (a[o + F.n] * (1 - p) + a[o + F.n + 1] * p) * q;
}
/** 前锋到了离出口 front 米处时，这一点是不是在泥石流里 */
export const inMud = (F, x, y, front, size, extra = 0) => { const q = look(F, 'Q', x, y); return q < size + extra && look(F, 'T', x, y) > front; };
/** 跑步速度：平地 3 米/秒，坡越陡越慢 */
export const pace = (f, x, y, dx, dy) => { const g = f.grad(x, y, 8), s = g[0] * dx + g[1] * dy; return Math.max(.55, 3 * Math.exp(-2.4 * Math.abs(s + .04))); };
/** 沿主沟离出口 d 米的位置 */
export function onStem(stem, d) { let i = 1; while (i < stem.length - 1 && stem[i][2] < d) i++; const a = stem[i - 1], b = stem[i], t = Math.max(0, Math.min(1, (d - a[2]) / (b[2] - a[2] || 1))); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
/** 从 a 沿折线 pts 跑，返回逐秒的位置和结局。d0 是人所在处离出口的距离 */
export function escape(F, f, pts, d0, size, { max = 260 } = {}) {
  let [x, y] = pts[0], k = 1, front = d0 + WARN, safe = -1; const track = [[x, y]], dt = .5;
  for (let t = dt; t < max; t += dt) {
    front -= SPEED * dt; let left = dt;
    while (left > 0 && k < pts.length) { const dx = pts[k][0] - x, dy = pts[k][1] - y, L = Math.hypot(dx, dy); if (L < .5) { k++; continue; } const v = pace(f, x, y, dx / L, dy / L), m = Math.min(L, v * left); x += dx / L * m; y += dy / L * m; left -= m / v; }
    track.push([x, y]); if (inMud(F, x, y, front, size)) return { track, dt, caught: true, time: t };
    const high = look(F, 'Q', x, y) > size + .12; if (high && safe < 0) safe = t; if (!high) safe = -1;
    if (k >= pts.length && front < d0 - 500) return { track, dt, caught: false, time: safe };
  }
  return { track, dt, caught: false, time: safe };
}
/** 选的方向是哪一类：'up' 沟的上游，'down' 下游，'side' 两侧山坡 */
export function direction(stem, d0, from, to) { const a = onStem(stem, d0 + 90), b = onStem(stem, Math.max(0, d0 - 90)), u = [a[0] - b[0], a[1] - b[1]], L = Math.hypot(...u), v = [to[0] - from[0], to[1] - from[1]], M = Math.hypot(...v) || 1, c = (u[0] * v[0] + u[1] * v[1]) / L / M; return c > .75 ? 'up' : c < -.75 ? 'down' : 'side'; }
/** 点了地形上的 p，人怎么跑：点在沟里就顺着沟跑，否则直着跑过去，最远 m 米 */
export function path(F, stem, d0, p, m = 420) {
  const a = onStem(stem, d0); let k = 0, b = 1e9; stem.forEach((q, i) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < b) { b = L; k = i; } });
  const v = [p[0] - a[0], p[1] - a[1]], L = Math.hypot(...v) || 1, along = stem[k][2] - d0;
  if (b < 55 && Math.abs(along) > 60) { const s = Math.sign(along), P = []; for (let d = 0; d <= m; d += 20) P.push(onStem(stem, Math.max(0, d0 + s * d))); return { pts: P, dir: s > 0 ? 'up' : 'down' }; }
  const q = Math.min(1, m / L), to = [a[0] + v[0] * q, a[1] + v[1] * q]; return { pts: [a, to], dir: direction(stem, d0, a, to) };
}
