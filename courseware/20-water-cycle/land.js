// 场景 1、2、4 和封面的地形：右边是海，往左依次是平原、高山、内陆盆地。一条大河从高山的冰川流到海里，途中经过一个湖。
// 不依赖 three，可以在 Node 里测试。X 向东，Z 向南（正面 +Z），海面是 0。示意地形，不对应任何真实地点。
export const LAND = { x: 1.8, z: .95, y: -.50, w: 512, h: 270 };
const sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, bump = (x, w) => Math.exp(-x * x / (w * w));
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = sm(0, 1, x - i), b = sm(0, 1, y - j); return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b); };
const ridged = (x, y) => { let s = 0, a = .5, w = 1; for (let i = 0; i < 5; i++) { let n = 1 - Math.abs(noise(x, y) * 2 - 1); n *= n; s += n * a * w; w = Math.min(1, n * 1.7); a *= .5; const t = x * 1.7 + y * 1.1; y = y * 1.7 - x * 1.1 + 5; x = t; } return s; };

export const coast = (z) => .62 + .06 * Math.sin(z * 3 + .4) + .025 * Math.sin(z * 9);
export const axis = (z) => -.78 + .05 * Math.sin(z * 2.4 + .6);
/** inland：内陆湖，只有河流进来；fresh：大河上的湖，有进有出 */
export const LAKES = { inland: { x: -1.46, z: .28, rx: .19, rz: .15, level: .152 }, fresh: { x: -.02, z: -.06, rx: .17, rz: .125, level: .070 } };
/** to：1 海洋，2 内陆湖 */
export const RIVERS = [
  { to: 1, w: 1.9, pts: [[-.66, -.44], [-.56, -.36], [-.46, -.34], [-.36, -.24], [-.26, -.18], [-.16, -.10], [-.02, -.06], [.12, -.02], [.20, .10], [.32, .14], [.42, .24], [.54, .24], [.66, .30], [.84, .34]] },
  { to: 1, w: 1.1, pts: [[-.62, .34], [-.50, .36], [-.38, .28], [-.24, .30], [-.10, .22], [.04, .24], [.16, .16], [.32, .14]] },
  { to: 2, w: 1.1, pts: [[-.94, -.34], [-1.06, -.28], [-1.14, -.16], [-1.26, -.10], [-1.32, .04], [-1.42, .12], [-1.46, .28]] },
];
function rough(x, z) {
  const xr = axis(z), d = x - xr, e = bump(d, d > 0 ? .30 : .25), west = 1 - sm(-.30, -.04, d + .06), c = coast(z), n = noise(x * 5 + 9, z * 5) - .5;
  const amp = mix(.66, .34, sm(.15, .92, z)) * mix(1, .8, sm(-.6, -.95, z));
  let h = mix(.034 + .105 * (1 - sm(-.42, .60, x)), .185, west) + n * mix(.020, .030, west);
  h += e * (.07 + amp * (.30 + .95 * ridged(x * 2.5 + 4.6, z * 2.5 + 1.3)) + .05 * noise(x * 24, z * 24));
  h += west * (sm(-1.60, -1.80, x) * (.03 + .12 * ridged(x * 2.1 + 1, z * 2.1)) + sm(-.62, -.95, z) * (.04 + .16 * ridged(x * 2.3, z * 2.3 + 7)));
  if (x > c - .30) h = mix(h, .012, sm(c - .30, c - .02, x)); h = mix(h, -.045, sm(c - .015, c + .10, x)); h = mix(h, -.27 + .05 * noise(x * 3, z * 3), sm(c + .10, c + .62, x));
  for (const k of ['inland', 'fresh']) { const L = LAKES[k], q = Math.hypot((x - L.x) / L.rx, (z - L.z) / L.rz) + .12 * (noise(x * 14, z * 14) - .5); h = mix(h, L.level + .05 * Math.max(0, q - 1) * L.rx * 2 - .085 * (1 - sm(.35, 1.02, q)), 1 - sm(1, 1.9, q)); }
  return h;
}
/** 圆滑的折线，每隔一小段取一点 */
export function curve(pts, step = .006) {
  const out = []; for (let i = 0; i < pts.length - 1; i++) { const p = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]], n = Math.max(2, Math.round(Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]) / step));
    for (let k = 0; k < n; k++) { const t = k / n, f = (j) => .5 * (2 * p[1][j] + (p[2][j] - p[0][j]) * t + (2 * p[0][j] - 5 * p[1][j] + 4 * p[2][j] - p[3][j]) * t * t + (3 * p[1][j] - p[0][j] - 3 * p[2][j] + p[3][j]) * t * t * t); out.push([f(0), f(1)]); } }
  out.push(pts[pts.length - 1].slice()); return out;
}
export function buildLand() {
  const { w, h, x: X, z: Z } = LAND, H = new Float32Array(w * h), W = new Float32Array(w * h).fill(-9), S = new Float32Array(w * h), D = new Float32Array(w * h).fill(9), px = (i) => -X + 2 * X * i / (w - 1), pz = (j) => -Z + 2 * Z * j / (h - 1);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) H[j * w + i] = rough(px(i), pz(j));
  const at = (a, x, z) => { const u = Math.min(w - 1.001, Math.max(0, (x + X) / 2 / X * (w - 1))), v = Math.min(h - 1.001, Math.max(0, (z + Z) / 2 / Z * (h - 1))), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, k = j * w + i; return (a[k] * (1 - f) + a[k + 1] * f) * (1 - g) + (a[k + w] * (1 - f) + a[k + w + 1] * f) * g; };
  // 河道：沿途只降不升，两侧刻成山谷
  const lines = RIVERS.map((r, ri) => {
    const p = curve(r.pts), N = p.length, end = r.to === 1 ? -.01 : LAKES.inland.level; let y = 9;
    const pts = p.map(([x, z], i) => { y = Math.min(y, Math.max(at(H, x, z) - .012, end)); return { x, z, y, s: i / (N - 1) }; });
    for (let k = 0; k < 40; k++) for (let i = 1; i < N - 1; i++) pts[i].y = (pts[i - 1].y + 2 * pts[i].y + pts[i + 1].y) / 4;
    if (ri === 0) pts.forEach((q) => { const L = LAKES.fresh, d = Math.hypot((q.x - L.x) / L.rx, (q.z - L.z) / L.rz); q.y = d < 1.15 ? L.level - .008 : q.x < L.x ? Math.max(q.y, L.level - .006) : Math.min(q.y, L.level - .010); });
    return { ...r, pts };
  });
  { // 支流并入干流的地方，高度对齐
    const A = lines[1].pts, e = A[A.length - 1], m = lines[0].pts.reduce((a, b) => (Math.hypot(b.x - e.x, b.z - e.z) < Math.hypot(a.x - e.x, a.z - e.z) ? b : a)); A.forEach((q, i) => { q.y = Math.max(q.y, m.y); q.s = m.s * i / (A.length - 1); });
  }
  const base = H.slice(), R = 22;
  for (const L of lines) L.pts.forEach((q, i) => {
    const ci = Math.round((q.x + X) / 2 / X * (w - 1)), cj = Math.round((q.z + Z) / 2 / Z * (h - 1)), t = i / (L.pts.length - 1), half = (.0075 + .0125 * t) * L.w;
    for (let j = Math.max(0, cj - R); j <= Math.min(h - 1, cj + R); j++) for (let k = Math.max(0, ci - R); k <= Math.min(w - 1, ci + R); k++) {
      const d = Math.hypot(px(k) - q.x, pz(j) - q.z), o = j * w + k; if (d > .12) continue;
      const bed = q.y - .018 * (1 - sm(half * .5, half * 1.25, d)) + .22 * Math.max(0, d - half) * sm(half, .05, d), c = mix(bed, base[o], sm(.012, .10, d));
      if (d < D[o]) { D[o] = d; S[o] = q.s; W[o] = d < .058 ? q.y - .003 : -9; H[o] = Math.min(base[o] + .004, c); }
    }
  });
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = px(i), z = pz(j), o = j * w + i, c = coast(z); if (x > c - .01) { W[o] = Math.max(W[o] > -1 && x < c + .02 ? W[o] : 0, 0); if (H[o] < 0) S[o] = 0; }
    for (const k of ['inland', 'fresh']) { const L = LAKES[k], d = Math.hypot((x - L.x) / L.rx, (z - L.z) / L.rz); if (d < 1.35 && (W[o] < L.level || d < 1)) { W[o] = L.level; if (H[o] < L.level - .004) { S[o] = k === 'inland' ? 1 : .5; D[o] = Math.min(D[o], .05); } } }
  }
  return { H, W, S, D, lines, at, h: (x, z) => at(H, x, z) };
}
/** 地下水面（剖面上的位置）：起伏跟着地面走，但平缓得多；海边与海面相接 */
export const table = (x) => { const c = .655; return x > c ? 0 : .125 * sm(c, -.62, x) + .055 * bump(x + .80, .36) - .02 * sm(-1.0, -1.5, x); };
