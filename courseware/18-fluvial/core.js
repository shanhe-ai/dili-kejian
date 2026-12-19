// 河流地块模型的公用计算：网格、噪声、河道中线。不依赖 three，课件和 tools/bake.mjs 都用它，也可以在 Node 里测试。
// 坐标：图上 x 从左到右 0–2，y 从后到前 0–1.25，高度与水平同单位。示意模型，没有真实比例。
export const NX = 401, NZ = 251, SX = 2, SY = 1.25, DX = SX / (NX - 1), N = NX * NZ;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const rng = (seed) => { let q = seed % 2147483647 || 1; return () => ((q = q * 16807 % 2147483647) - 1) / 2147483646; };

// ---------- 噪声 ----------
const G = new Float32Array(512 * 2), P = new Uint16Array(1024);
{ const r = rng(90210), p = Array.from({ length: 512 }, (_, i) => i); for (let i = 511; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; } for (let i = 0; i < 1024; i++) P[i] = p[i & 511]; for (let i = 0; i < 512; i++) { const a = r() * 6.28318; G[i * 2] = Math.cos(a); G[i * 2 + 1] = Math.sin(a); } }
/** 梯度噪声，约 −0.7 到 0.7 */
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = i & 511, b = j & 511, g = (p, q, dx, dy) => { const k = P[P[(a + p) & 511] + ((b + q) & 511)] * 2; return G[k] * dx + G[k + 1] * dy; };
  const s = u * u * u * (u * (u * 6 - 15) + 10), t = v * v * v * (v * (v * 6 - 15) + 10);
  return lerp(lerp(g(0, 0, u, v), g(1, 0, u - 1, v), s), lerp(g(0, 1, u, v - 1), g(1, 1, u - 1, v - 1), s), t);
}
export function fbm(x, y, o = 4) { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; a *= .5; } return s; }
/** 尖脊噪声，0 到 1 */
export function ridge(x, y, o = 4) { let a = .5, s = 0; for (let i = 0; i < o; i++) { const n = 1 - Math.abs(noise(x, y)) * 1.8; s += a * n * n; x = x * 2.07 + 9.7; y = y * 2.07 + 3.1; a *= .5; } return s; }
/** 把一个函数算成整张网格，存起来反复用 */
export function grid(f) { const a = new Float32Array(N); for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) a[k] = f(i * DX, j * DX); return a; }
export const at = (a, x, y) => { const u = clamp(x / DX, 0, NX - 1.001), v = clamp(y / DX, 0, NZ - 1.001), i = u | 0, j = v | 0, p = u - i, q = v - j, k = j * NX + i; return (a[k] * (1 - p) + a[k + 1] * p) * (1 - q) + (a[k + NX] * (1 - p) + a[k + NX + 1] * p) * q; };

// ---------- 河道中线 ----------
/** 中线：平铺的 [x, y, x, y, …]。重新取点，共 n 个，间隔相等 */
export function resample(l, n) {
  const m = l.length / 2, L = new Float64Array(m); for (let i = 1; i < m; i++) L[i] = L[i - 1] + Math.hypot(l[i * 2] - l[i * 2 - 2], l[i * 2 + 1] - l[i * 2 - 1]);
  const out = new Float32Array(n * 2); let k = 0; for (let i = 0; i < n; i++) { const s = L[m - 1] * i / (n - 1); while (k < m - 2 && L[k + 1] < s) k++; const t = (s - L[k]) / (L[k + 1] - L[k] || 1); out[i * 2] = lerp(l[k * 2], l[k * 2 + 2], t); out[i * 2 + 1] = lerp(l[k * 2 + 1], l[k * 2 + 3], t); } return out;
}
export const lineLength = (l) => { let s = 0; for (let i = 2; i < l.length; i += 2) s += Math.hypot(l[i] - l[i - 2], l[i + 1] - l[i - 1]); return s; };
/** 曲率（正数：向右转弯，也就是顺着水流看，左手边是凹岸），略作平滑 */
export function curvature(l, w = 2) {
  const n = l.length / 2, c = new Float32Array(n), o = new Float32Array(n);
  for (let i = 1; i < n - 1; i++) { const ax = l[i * 2] - l[i * 2 - 2], ay = l[i * 2 + 1] - l[i * 2 - 1], bx = l[i * 2 + 2] - l[i * 2], by = l[i * 2 + 3] - l[i * 2 + 1]; let d = Math.atan2(by, bx) - Math.atan2(ay, ax); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; c[i] = d / ((Math.hypot(ax, ay) + Math.hypot(bx, by)) / 2 || 1); }
  c[0] = c[1]; c[n - 1] = c[n - 2]; for (let i = 0; i < n; i++) { let s = 0, k = 0; for (let j = -w; j <= w; j++) if (i + j >= 0 && i + j < n) { s += c[i + j]; k++; } o[i] = s / k; } return o;
}
/** 离中线最近的位置：dist 带符号的距离（右岸为正），pos 沿线的点号（小数）。只算 r 以内的格子，其余 dist = 9 */
export class Near {
  constructor() { this.dist = new Float32Array(N).fill(9); this.pos = new Float32Array(N); this.list = new Int32Array(N); this.n = 0; }
  clear() { const { dist, list } = this; for (let i = 0; i < this.n; i++) dist[list[i]] = 9; this.n = 0; return this; }
  add(l, r, keep) {
    if (!keep) this.clear(); const { dist, pos, list } = this, m = l.length / 2;
    for (let s = 0; s < m - 1; s++) {
      const x0 = l[s * 2], y0 = l[s * 2 + 1], ex = l[s * 2 + 2] - x0, ey = l[s * 2 + 3] - y0, L2 = ex * ex + ey * ey || 1e-12, i0 = Math.max(0, Math.ceil((Math.min(x0, x0 + ex) - r) / DX)), i1 = Math.min(NX - 1, Math.floor((Math.max(x0, x0 + ex) + r) / DX)), j0 = Math.max(0, Math.ceil((Math.min(y0, y0 + ey) - r) / DX)), j1 = Math.min(NZ - 1, Math.floor((Math.max(y0, y0 + ey) + r) / DX));
      const iL = 1 / L2, r2 = r * r;
      for (let j = j0; j <= j1; j++) { const py = j * DX - y0; for (let i = i0, k = j * NX + i0; i <= i1; i++, k++) { const px = i * DX - x0, q = (px * ex + py * ey) * iL, t = q < 0 ? 0 : q > 1 ? 1 : q, a = px - ex * t, b = py - ey * t, d2 = a * a + b * b, o = dist[k]; if (d2 < r2 && d2 < o * o) { if (o === 9) list[this.n++] = k; const d = Math.sqrt(d2) + 1e-6; dist[k] = ex * py - ey * px >= 0 ? d : -d; pos[k] = s + t; } } }
    }
    return this;
  }
}
/** 弯道里的河床：u 是 −1（左岸）到 1（右岸），k 是弯曲程度（正数向右转，左岸是凹岸）。返回 0–1 的水深 */
export function bedShape(u, k) { const b = 1 - u * u; if (b <= 0) return 0; const c = clamp(k, -1, 1) * .62, s = u + c, e = s < 0 ? 1 + c - .02 : 1 - c + .02; const q = 1 - (s / (s < 0 ? 1 - c : 1 + c)) ** 2; return Math.max(0, q) * (1 + .35 * Math.abs(c)) * (e > 0 ? 1 : 1); }
/** 弯道里的流速：凹岸一侧快，凸岸一侧慢 */
export const speedAt = (u, k) => Math.max(0, 1 - u * u * u * u) * (1 - .62 * clamp(k, -1, 1) * u);
