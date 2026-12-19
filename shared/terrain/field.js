// 高程场：取高度、坡度、等高线、剖面。不依赖 three，除 loadField 外都能在 Node 里测试。
// 平面坐标一律用米：x 从左边缘向东，y 从上边缘向南（上北下南的地图习惯）。

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class Field {
  /** data 按行排列（第一行是最北边）；width、height 是实地边长（米） */
  constructor({ w, h, data, width, height }) {
    Object.assign(this, { w, h, data, width, height: height || width * (h - 1) / (w - 1) });
    this.dx = width / (w - 1); this.dy = this.height / (h - 1);
    let a = Infinity, b = -Infinity; for (const v of data) { if (v < a) a = v; if (v > b) b = v; } this.min = a; this.max = b;
  }
  /** 海拔（双线性插值），超出边缘按边缘算 */
  at(x, y) {
    const u = clamp(x / this.dx, 0, this.w - 1), v = clamp(y / this.dy, 0, this.h - 1), i = Math.min(this.w - 2, u | 0), j = Math.min(this.h - 2, v | 0), p = u - i, q = v - j, k = j * this.w + i, d = this.data;
    return (d[k] * (1 - p) + d[k + 1] * p) * (1 - q) + (d[k + this.w] * (1 - p) + d[k + this.w + 1] * p) * q;
  }
  inside(x, y) { return x >= 0 && y >= 0 && x <= this.width && y <= this.height; }
  /** 上坡方向和陡缓：[向东每米升高, 向南每米升高]。r 是取样半径（米） */
  grad(x, y, r = this.dx) { return [(this.at(x + r, y) - this.at(x - r, y)) / (2 * r), (this.at(x, y + r) - this.at(x, y - r)) / (2 * r)]; }
  /** 坡度（度） */
  slope(x, y, r) { const g = this.grad(x, y, r); return Math.atan(Math.hypot(g[0], g[1])) * 180 / Math.PI; }
  /** 沿直线的剖面：[{ d, x, y, h }]，d 是离起点的实地距离 */
  profile(a, b, n = 240) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; return { d: L * t, x, y, h: this.at(x, y) }; });
  }
  /** 等高线：返回 [{ pts: [[x, y], …], closed }]。走向固定：沿线前进时高处在右手边。tol 是化简误差（米） */
  contour(level, { tol = 0, minLen = 0 } = {}) {
    const { w, h, data: d, dx, dy } = this, next = new Map(), pts = new Map(), L = level + 1e-4; // 避开正好等于格点值的情况
    const H = (i, j) => 2 * (j * w + i), V = (i, j) => 2 * (j * w + i) + 1; // 边的编号：水平边、竖直边
    const cut = (key, i0, j0, i1, j1) => { if (!pts.has(key)) { const a = d[j0 * w + i0], b = d[j1 * w + i1], t = (L - a) / (b - a); pts.set(key, [(i0 + (i1 - i0) * t) * dx, (j0 + (j1 - j0) * t) * dy]); } return key; };
    for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) {
      const k = j * w + i, a = d[k], b = d[k + 1], c = d[k + w + 1], e = d[k + w];
      const m = (a > L ? 1 : 0) | (b > L ? 2 : 0) | (c > L ? 4 : 0) | (e > L ? 8 : 0); if (m === 0 || m === 15) continue;
      const T = () => cut(H(i, j), i, j, i + 1, j), B = () => cut(H(i, j + 1), i, j + 1, i + 1, j + 1), Lf = () => cut(V(i, j), i, j, i, j + 1), R = () => cut(V(i + 1, j), i + 1, j, i + 1, j + 1);
      const go = (p, q) => next.set(p, q);
      switch (m) { // 高处在前进方向的右手边（y 轴向下）
        case 1: go(T(), Lf()); break; case 2: go(R(), T()); break; case 3: go(R(), Lf()); break; case 4: go(B(), R()); break;
        case 6: go(B(), T()); break; case 7: go(B(), Lf()); break; case 8: go(Lf(), B()); break; case 9: go(T(), B()); break;
        case 11: go(R(), B()); break; case 12: go(Lf(), R()); break; case 13: go(T(), R()); break; case 14: go(Lf(), T()); break;
        case 5: if ((a + b + c + e) / 4 > L) { go(T(), R()); go(B(), Lf()); } else { go(T(), Lf()); go(B(), R()); } break;
        case 10: if ((a + b + c + e) / 4 > L) { go(R(), B()); go(Lf(), T()); } else { go(R(), T()); go(Lf(), B()); } break;
      }
    }
    const ends = new Set(next.values()), out = [];
    const walk = (s) => { const r = [pts.get(s)]; let k = s; while (next.has(k)) { const n = next.get(k); next.delete(k); r.push(pts.get(n)); k = n; if (k === s) return { pts: r, closed: true }; } return { pts: r, closed: false }; };
    for (const s of [...next.keys()]) if (!ends.has(s) && next.has(s)) out.push(walk(s));       // 先走从边缘开始的
    for (const s of [...next.keys()]) if (next.has(s)) out.push(walk(s));
    return out.map((c) => (tol ? { pts: simplify(c.pts, tol), closed: c.closed, len: length(c.pts) } : { ...c, len: length(c.pts) })).filter((c) => c.len >= minLen);
  }
  /** 一组等高线：[{ level, lines }] */
  contours(step, { from = this.min, to = this.max, ...o } = {}) {
    const r = []; for (let l = Math.ceil(from / step) * step; l < to; l += step) r.push({ level: l, lines: this.contour(l, o) }); return r;
  }
  /** 局部最高点，按海拔从高到低。r 是排他半径（米） */
  peaks(r = 300) {
    const a = Math.round(r / this.dx), b = Math.round(r / this.dy), { w, h, data: d } = this, out = [];
    for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
      const v = d[j * w + i]; let ok = true;
      for (let q = -1; q <= 1 && ok; q++) for (let p = -1; p <= 1; p++) if ((p || q) && d[(j + q) * w + i + p] > v) { ok = false; break; }
      for (let q = Math.max(0, j - b); ok && q <= Math.min(h - 1, j + b); q++) for (let p = Math.max(0, i - a); p <= Math.min(w - 1, i + a); p++) if (d[q * w + p] > v) { ok = false; break; }
      if (ok) out.push({ x: i * this.dx, y: j * this.dy, h: v });
    }
    return out.sort((p, q) => q.h - p.h);
  }
  /** 两点之间“最低处尽量高”的路线上的最低点，也就是鞍部：{ x, y, h } */
  pass(a, b) {
    const { w, h, data: d } = this, id = (p) => Math.round(p[1] / this.dy) * w + Math.round(p[0] / this.dx), s = id(a), t = id(b);
    const best = new Float64Array(w * h).fill(-Infinity), low = new Int32Array(w * h), heap = []; // 按高度取最大的二叉堆
    const push = (v, k) => { let i = heap.length; heap.push([v, k]); while (i && heap[(i - 1) >> 1][0] < heap[i][0]) { const p = (i - 1) >> 1;[heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] > heap[m][0]) m = c; if (m === i) break;[heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return r; };
    best[s] = d[s]; low[s] = s; push(d[s], s);
    while (heap.length) {
      const [v, k] = pop(); if (k === t) { const m = low[k]; return { x: (m % w) * this.dx, y: ((m / w) | 0) * this.dy, h: d[m] }; } if (v < best[k]) continue;
      const x = k % w, y = (k / w) | 0;
      for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { if ((!p && !q) || x + p < 0 || y + q < 0 || x + p >= w || y + q >= h) continue; const n = k + q * w + p, nv = Math.min(v, d[n]); if (nv > best[n]) { best[n] = nv; low[n] = d[n] < v ? n : low[k]; push(nv, n); } }
    }
    return null;
  }
}

export const length = (p) => { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s; };
/** 道格拉斯-普克化简 */
export function simplify(p, tol) {
  if (p.length < 3) return p;
  const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1; const st = [];
  const a0 = p[0], z = p[p.length - 1];
  if (Math.hypot(a0[0] - z[0], a0[1] - z[1]) < 1e-6) { const m = p.length >> 1; keep[m] = 1; st.push([0, m], [m, p.length - 1]); } else st.push([0, p.length - 1]); // 闭合线先从中间断开
  while (st.length) {
    const [a, b] = st.pop(); let m = 0, k = -1; const [x0, y0] = p[a], ex = p[b][0] - x0, ey = p[b][1] - y0, L = ex * ex + ey * ey || 1e-12;
    for (let i = a + 1; i < b; i++) { const t = clamp(((p[i][0] - x0) * ex + (p[i][1] - y0) * ey) / L, 0, 1), e = Math.hypot(p[i][0] - x0 - ex * t, p[i][1] - y0 - ey * t); if (e > m) { m = e; k = i; } }
    if (m > tol) { keep[k] = 1; st.push([a, k], [k, b]); }
  }
  return p.filter((_, i) => keep[i]);
}

/** 读取高程 PNG：高度 = base + (R × 256 + G) × unit。meta：{ base, unit, size 或 km } */
export async function loadField(url, { base = 0, unit = 1, width, height }) {
  const img = new Image(); await new Promise((ok, bad) => { img.onload = ok; img.onerror = () => bad(new Error('高程数据加载失败')); img.src = url; });
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
  const g = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' }); g.drawImage(img, 0, 0);
  const p = g.getImageData(0, 0, c.width, c.height).data, data = new Float32Array(c.width * c.height);
  for (let i = 0; i < data.length; i++) data[i] = base + (p[i * 4] * 256 + p[i * 4 + 1]) * unit;
  return new Field({ w: c.width, h: c.height, data, width, height });
}
