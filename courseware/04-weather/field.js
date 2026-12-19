// 全球格点数据：从 PNG 读回数值，上色、画等值线、查某一点的数值。不依赖 three。
// 等距圆柱投影，左边缘 180°W，上边缘 90°N；格点在像素中心。

const loadImage = (url) => new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error('气候数据没能读出来')); i.src = url; });
const cache = new Map();

/** 读出灰度，返回 { w, h, d: Uint8Array } */
export function loadGray(url) {
  if (!cache.has(url)) cache.set(url, loadImage(url).then((i) => {
    const w = i.naturalWidth, h = i.naturalHeight, c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.drawImage(i, 0, 0); const p = g.getImageData(0, 0, w, h).data, d = new Uint8Array(w * h); for (let k = 0; k < d.length; k++) d[k] = p[k * 4]; return { w, h, d };
  }));
  return cache.get(url);
}
/** 灰度 → 数值。decode(0–255) */
export function toField({ w, h, d }, decode) { const lut = Float32Array.from({ length: 256 }, (_, i) => decode(i)), v = new Float32Array(w * h); for (let i = 0; i < v.length; i++) v[i] = lut[d[i]]; return { w, h, v }; }
export const tempOf = (g) => g / 2.2 - 70, rainOf = (g) => (g / 3.6) * (g / 3.6);

/** 双线性取样，经度循环 */
export function at(f, lat, lon) {
  const { w, h, v } = f, x = (((lon + 180) / 360 * w - .5) % w + w) % w, y = Math.min(h - 1, Math.max(0, (90 - lat) / 180 * h - .5)), i = Math.floor(x), j = Math.min(h - 2, Math.floor(y)), k = (i + 1) % w, fx = x - i, fy = y - j;
  return (v[j * w + i] * (1 - fx) + v[j * w + k] * fx) * (1 - fy) + (v[(j + 1) * w + i] * (1 - fx) + v[(j + 1) * w + k] * fx) * fy;
}

/** 缩到 w×h 并轻微平滑（地图册上的等值线也是概括过的）。sigma：格数 */
export function smooth(f, w, h, sigma) {
  let a = new Float32Array(w * h); const kx = f.w / w, ky = f.h / h;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let s = 0, n = 0; for (let y = Math.floor(j * ky); y < (j + 1) * ky - .01; y++) for (let x = Math.floor(i * kx); x < (i + 1) * kx - .01; x++) { s += f.v[y * f.w + x]; n++; } a[j * w + i] = s / n; }
  const R = Math.ceil(sigma * 2.5), K = []; let t = 0; for (let i = -R; i <= R; i++) { const q = Math.exp(-i * i / 2 / sigma / sigma); K.push(q); t += q; }
  for (const horiz of [true, false]) {
    const b = new Float32Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let s = 0; for (let q = -R; q <= R; q++) s += K[q + R] * (horiz ? a[j * w + (i + q + w) % w] : a[Math.min(h - 1, Math.max(0, j + q)) * w + i]); b[j * w + i] = s / t; }
    a = b;
  }
  return { w, h, v: a };
}

const rgb = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
/**
 * 分层设色，返回 canvas。edges：各级分界值（n 个），colors：n+1 种颜色。
 * mask：海陆灰度（255 为陆地）；sea：海洋的颜色。两个都写，就只给陆地分层设色
 */
export function paint(f, edges, colors, { W = 2048, H = 1024, mask, sea, alpha = 255 } = {}) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H), o = im.data, C = colors.map(rgb), n = edges.length, S = sea && rgb(sea);
  const row0 = new Float32Array(W), X = new Int32Array(W), X1 = new Int32Array(W), FX = new Float32Array(W);
  for (let x = 0; x < W; x++) { const q = ((x + .5) / W * f.w - .5 + f.w) % f.w; X[x] = Math.floor(q); X1[x] = (X[x] + 1) % f.w; FX[x] = q - X[x]; }
  const mk = S && mask && mask.w === W && mask.h === H ? mask.d : null;
  for (let y = 0; y < H; y++) {
    const q = Math.min(f.h - 1, Math.max(0, (y + .5) / H * f.h - .5)), j = Math.min(f.h - 2, Math.floor(q)), fy = q - j, a = j * f.w, b = a + f.w, v = f.v; let prev = 0;
    for (let x = 0; x < W; x++) {
      const i = X[x], k = X1[x], u = FX[x], t = (v[a + i] * (1 - u) + v[a + k] * u) * (1 - fy) + (v[b + i] * (1 - u) + v[b + k] * u) * fy, up = y ? row0[x] : t; row0[x] = t;
      let e = 0; while (e < n && t >= edges[e]) e++;
      // 分界处按坡度混合约 1 个像素，边缘不出锯齿
      const s = Math.abs(t - (x ? prev : t)) + Math.abs(t - up) + 1e-4; prev = t; let col = C[e], m = null, r = 0;
      if (e < n && edges[e] - t < s * .5) { m = C[e + 1]; r = .5 - (edges[e] - t) / s; } else if (e > 0 && t - edges[e - 1] < s * .5) { m = C[e - 1]; r = .5 - (t - edges[e - 1]) / s; }
      let R = col[0], G = col[1], B = col[2]; if (m) { R += (m[0] - R) * r; G += (m[1] - G) * r; B += (m[2] - B) * r; }
      const z = (y * W + x) * 4;
      if (mk) {
        const p = y * W + x, L = (mk[p] + mk[y * W + (x + 1) % W] + mk[Math.min(H - 1, y + 1) * W + x] + mk[y * W + (x + W - 1) % W] + mk[Math.max(0, y - 1) * W + x]) / 1275;
        R = S[0] + (R - S[0]) * L; G = S[1] + (G - S[1]) * L; B = S[2] + (B - S[2]) * L;
      }
      o[z] = R; o[z + 1] = G; o[z + 2] = B; o[z + 3] = alpha;
    }
  }
  g.putImageData(im, 0, 0); return c;
}

/** 等值线（marching squares），接成折线。返回 [{ v, pts: [[纬度, 经度], …], closed }]；经度可以略超过 ±180 */
export function contours(f, levels, { min = 0 } = {}) {
  const { w, h } = f, V = (i, j) => f.v[j * w + (i % w)], out = [];
  for (const lv of levels) {
    const next = new Map(), add = (a, b) => { if (!next.has(a)) next.set(a, []); next.get(a).push(b); }, P = new Map();
    // 边的编号：横边 (i,j,0)，竖边 (i,j,1)；经度循环，所以 i 取模
    const id = (i, j, k) => (j * w + (i % w)) * 2 + k;
    const hx = (i, j) => { const k = id(i, j, 0); if (!P.has(k)) { const a = V(i, j), b = V(i + 1, j); P.set(k, [j, i % w + (lv - a) / (b - a)]); } return k; };
    const vy = (i, j) => { const k = id(i, j, 1); if (!P.has(k)) { const a = V(i, j), b = V(i, j + 1); P.set(k, [j + (lv - a) / (b - a), i % w]); } return k; };
    for (let j = 0; j < h - 1; j++) for (let i = 0; i < w; i++) {
      const a = V(i, j) >= lv, b = V(i + 1, j) >= lv, c = V(i + 1, j + 1) >= lv, d = V(i, j + 1) >= lv, n = a + 2 * b + 4 * c + 8 * d; if (n === 0 || n === 15) continue;
      const T = () => hx(i, j), B = () => hx(i, j + 1), L = () => vy(i, j), R = () => vy(i + 1, j), seg = (p, q) => { add(p, q); add(q, p); };
      if (n === 1 || n === 14) seg(T(), L()); else if (n === 2 || n === 13) seg(T(), R()); else if (n === 3 || n === 12) seg(L(), R()); else if (n === 4 || n === 11) seg(R(), B()); else if (n === 6 || n === 9) seg(T(), B()); else if (n === 7 || n === 8) seg(L(), B());
      else { const mid = (V(i, j) + V(i + 1, j) + V(i, j + 1) + V(i + 1, j + 1)) / 4 >= lv; if ((n === 5) === mid) { seg(T(), R()); seg(L(), B()); } else { seg(T(), L()); seg(R(), B()); } }
    }
    const used = new Set(), ek = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);
    const walk = (s) => { const path = [s]; let cur = s, go = true; while (go) { go = false; for (const q of next.get(cur)) { const k = ek(cur, q); if (!used.has(k)) { used.add(k); path.push(q); cur = q; go = true; break; } } } return path; };
    const starts = [...next.keys()].sort((a, b) => next.get(a).length - next.get(b).length); // 先从断头开始
    for (const s of starts) {
      if (next.get(s).every((q) => used.has(ek(s, q)))) continue;
      const path = walk(s); if (path.length < 3 || path.length < min) continue;
      const pts = path.map((k) => { const [j, i] = P.get(k); return [90 - (j + .5) / h * 180, ((i + .5) / w * 360) - 180]; });
      out.push({ v: lv, pts, closed: path[0] === path[path.length - 1] });
    }
  }
  return out;
}
/** 一圈闭合线是不是绕了地球一周（不是，才是围住一块地方的“闭合”） */
export function loops(c) { if (!c.closed) return false; let s = 0; for (let i = 1; i < c.pts.length; i++) { let d = c.pts[i][1] - c.pts[i - 1][1]; if (d > 180) d -= 360; if (d < -180) d += 360; s += d; } return Math.abs(s) < 180; }
