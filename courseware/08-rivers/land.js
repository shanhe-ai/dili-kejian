// 场景 1 的地形：有山、有平原、有海、有内陆盆地。地形、河道和“一滴雨往哪里流”都由同一份高程算出。
// 不依赖 three，可以在 Node 里测试。X 向东，Z 向南，海面是 0。示意地形，不对应任何真实地点。
export const LAND = { x: 1.7, z: .95, w: 512, h: 288 };
const sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, bump = (x, w) => Math.exp(-x * x / (w * w));
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = sm(0, 1, x - i), b = sm(0, 1, y - j); return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b); };
const ridged = (x, y) => { let s = 0, a = .5, w = 1; for (let i = 0; i < 5; i++) { let n = 1 - Math.abs(noise(x, y) * 2 - 1); n *= n; s += n * a * w; w = Math.min(1, n * 1.7); a *= .5; const t = x * 1.7 + y * 1.1; y = y * 1.7 - x * 1.1 + 5; x = t; } return s; };

export const coast = (z) => 1.22 + .07 * Math.sin(z * 3.2 + .6) + .03 * Math.sin(z * 9);
/** 两个湖：closed 只有河流进来；open 有河流进来，也有河流出去 */
export const LAKES = { closed: { x: -1.06, z: -.40, rx: .25, rz: .17, level: .120 }, open: { x: .74, z: -.20, rx: .165, rz: .125, level: .062 } };
export const SINK = { x: -1.12, z: .46, r: .13 };
/** 河道。to：1 海洋，2 内陆湖，3 消失在盆地里 */
export const RIVERS = [
  { to: 1, w: 1, pts: [[-.02, -.60], [.10, -.50], [.22, -.40], [.36, -.36], [.50, -.28], [.64, -.23], [.74, -.20], [.86, -.14], [.94, -.02], [1.04, .04], [1.12, .12], [1.24, .14], [1.40, .16]] },
  { to: 1, w: .8, pts: [[.02, .60], [.16, .52], [.30, .50], [.44, .40], [.58, .34], [.70, .22], [.82, .16], [.94, .05], [1.04, .04]] },
  { to: 1, w: .6, pts: [[.04, -.06], [.18, -.12], [.28, -.24], [.36, -.36]] },
  { to: 2, w: .8, pts: [[-.36, -.62], [-.50, -.56], [-.62, -.60], [-.74, -.50], [-.86, -.46], [-1.0, -.42], [-1.06, -.40]] },
  { to: 2, w: .55, pts: [[-.40, -.16], [-.54, -.22], [-.66, -.32], [-.74, -.50]] },
  { to: 3, w: .75, pts: [[-.34, .26], [-.48, .34], [-.60, .30], [-.72, .40], [-.86, .40], [-.98, .48], [-1.10, .46]] },
];
/** 没有刻河道以前的地形 */
function rough(x, z) {
  const xr = -.17 + .07 * Math.sin(z * 2.6 + .5), e = bump(x - xr, .30), west = 1 - sm(-.35, -.05, x - xr + .1), c = coast(z), n = noise(x * 5 + 9, z * 5) - .5;
  let h = mix(.030 + .105 * (1 - sm(.15, 1.05, x)), .165, west) + n * mix(.022, .03, west);
  h += e * (.10 + .57 * ridged(x * 2.6 + 4, z * 2.6 + 1.3) + .05 * noise(x * 24, z * 24));
  h += west * (sm(-1.36, -1.62, x) * (.06 + .24 * ridged(x * 2.1 + 1, z * 2.1) + .05 * noise(x * 22, z * 22)) + sm(-.66, -.92, z) * (.05 + .22 * ridged(x * 2.3, z * 2.3 + 7) + .04 * noise(x * 22, z * 22)) + sm(.72, .93, z) * .055 + .05 * bump(z - .06, .12));
  if (x > c - .35) h = mix(h, .012, sm(c - .35, c - .02, x)); h = mix(h, -.15, sm(c - .015, c + .20, x));
  for (const k of ['closed', 'open']) { const L = LAKES[k], d = Math.hypot((x - L.x) / L.rx, (z - L.z) / L.rz) + .12 * (noise(x * 14, z * 14) - .5); h = mix(h, L.level + .05 * Math.max(0, d - 1) * L.rx * 2 - .085 * (1 - sm(.35, 1.02, d)), 1 - sm(1, 1.9, d)); }
  { const d = Math.hypot(x - SINK.x, z - SINK.z) / SINK.r; h = mix(h, .118, 1 - sm(.5, 2.6, d)); }
  return h;
}
/** 圆滑的折线，每隔一小段取一点 */
export function curve(pts, step = .006) {
  const out = []; for (let i = 0; i < pts.length - 1; i++) { const p = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]], n = Math.max(2, Math.round(Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]) / step));
    for (let k = 0; k < n; k++) { const t = k / n, f = (j) => .5 * (2 * p[1][j] + (p[2][j] - p[0][j]) * t + (2 * p[0][j] - 5 * p[1][j] + 4 * p[2][j] - p[3][j]) * t * t + (3 * p[1][j] - p[0][j] - 3 * p[2][j] + p[3][j]) * t * t * t); out.push([f(0), f(1)]); } }
  out.push(pts[pts.length - 1].slice()); return out;
}
export function buildLand() {
  const { w, h, x: X, z: Z } = LAND, H = new Float32Array(w * h), W = new Float32Array(w * h).fill(-9), S = new Float32Array(w * h).fill(0), D = new Float32Array(w * h).fill(9), px = (i) => -X + 2 * X * i / (w - 1), pz = (j) => -Z + 2 * Z * j / (h - 1);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) H[j * w + i] = rough(px(i), pz(j));
  const at = (a, x, z) => { const u = Math.min(w - 1.001, Math.max(0, (x + X) / 2 / X * (w - 1))), v = Math.min(h - 1.001, Math.max(0, (z + Z) / 2 / Z * (h - 1))), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, k = j * w + i; return (a[k] * (1 - f) + a[k + 1] * f) * (1 - g) + (a[k + w] * (1 - f) + a[k + w + 1] * f) * g; };
  // 河道：沿途只降不升，两侧刻成山谷
  const lines = RIVERS.map((r) => {
    const p = curve(r.pts), N = p.length, end = r.to === 1 ? (r === RIVERS[2] ? .0 : -.01) : r.to === 2 ? LAKES.closed.level : .124; let y = 9;
    const pts = p.map(([x, z], i) => { y = Math.min(y, Math.max(at(H, x, z) - .012, end)); return { x, z, y, s: i / (N - 1) }; });
    for (let k = 0; k < 40; k++) for (let i = 1; i < N - 1; i++) pts[i].y = (pts[i - 1].y + 2 * pts[i].y + pts[i + 1].y) / 4; // 两次抬升之间取平，河床顺着往下走
    if (r === RIVERS[0]) pts.forEach((q) => { const L = LAKES.open, d = Math.hypot((q.x - L.x) / L.rx, (q.z - L.z) / L.rz); q.y = d < 1.15 ? L.level - .008 : q.x < L.x ? Math.max(q.y, L.level - .006) : Math.min(q.y, L.level - .010); });
    return { ...r, pts };
  });
  // 支流并入干流的地方，高度对齐
  const near = (L, q) => L.pts.reduce((a, b) => (Math.hypot(b.x - q.x, b.z - q.z) < Math.hypot(a.x - q.x, a.z - q.z) ? b : a));
  for (const [a, b] of [[2, 0], [4, 3], [1, 0]]) { const e = lines[a].pts[lines[a].pts.length - 1], y1 = near(lines[b], e).y; lines[a].pts.forEach((q) => { q.y = Math.max(q.y, y1); }); e.y = y1; const s1 = near(lines[b], e).s, n = lines[a].pts.length; lines[a].pts.forEach((q, i) => { q.s = s1 * i / (n - 1); }); }
  const base = H.slice(), R = 22;
  for (const L of lines) L.pts.forEach((q, i) => {
    const ci = Math.round((q.x + X) / 2 / X * (w - 1)), cj = Math.round((q.z + Z) / 2 / Z * (h - 1)), t = i / (L.pts.length - 1), fade = L.to === 3 ? 1 - sm(.55, 1, t) : 1, half = (.0085 + .0115 * t) * L.w * (L.to === 3 ? mix(1, .25, sm(.5, 1, t)) : 1);
    for (let j = Math.max(0, cj - R); j <= Math.min(h - 1, cj + R); j++) for (let k = Math.max(0, ci - R); k <= Math.min(w - 1, ci + R); k++) {
      const d = Math.hypot(px(k) - q.x, pz(j) - q.z), o = j * w + k; if (d > .12) continue;
      const bed = q.y - .016 * (1 - sm(half * .5, half * 1.25, d)) * (.3 + .7 * fade) + .22 * Math.max(0, d - half) * sm(half, .05, d), c = mix(bed, base[o], sm(.012, .10, d));
      if (d < D[o]) { D[o] = d; S[o] = q.s; W[o] = d < .05 ? q.y - .003 - .014 * (1 - fade) : -9; H[o] = Math.min(base[o] + .004, c); }
    }
  });
  const id = (x, z) => (x > coast(z) - .01 ? 1 : 0);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = px(i), z = pz(j), o = j * w + i; if (id(x, z)) { W[o] = Math.max(W[o] > -1 && x < coast(z) + .02 ? W[o] : 0, 0); if (H[o] < 0) S[o] = 0; }
    for (const k of ['closed', 'open']) { const L = LAKES[k], d = Math.hypot((x - L.x) / L.rx, (z - L.z) / L.rz); if (d < 1.35 && (W[o] < L.level || d < 1)) { W[o] = L.level; if (H[o] < L.level - .004) { S[o] = k === 'closed' ? 1 : .55; D[o] = Math.min(D[o], .05); } } }
  }
  return { H, W, S, D, lines, at, h: (x, z) => at(H, x, z) };
}
/** 每个格子里的雨水最后流到哪里：先把洼地填平，再一格一格往低处走。outlet：1 海洋，2 内陆湖，3 盆地 */
export function drain(L, gw = 256, gh = 144) {
  const { x: X, z: Z } = LAND, n = gw * gh, f = new Float32Array(n), to = new Int32Array(n).fill(-1), id = new Uint8Array(n), seen = new Uint8Array(n), q = [], px = (i) => -X + 2 * X * i / (gw - 1), pz = (j) => -Z + 2 * Z * j / (gh - 1);
  const push = (k, v) => { q.push([v, k]); let i = q.length - 1; while (i) { const p = (i - 1) >> 1; if (q[p][0] <= q[i][0]) break; [q[p], q[i]] = [q[i], q[p]]; i = p; } }, pop = () => { const r = q[0], e = q.pop(); if (q.length) { q[0] = e; let i = 0; for (;;) { let m = i; const a = 2 * i + 1, b = a + 1; if (a < q.length && q[a][0] < q[m][0]) m = a; if (b < q.length && q[b][0] < q[m][0]) m = b; if (m === i) break; [q[m], q[i]] = [q[i], q[m]]; i = m; } } return r; };
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const k = j * gw + i, x = px(i), z = pz(j), C = LAKES.closed; f[k] = L.h(x, z); const o = x > coast(z) && f[k] < 0 ? 1 : Math.hypot((x - C.x) / C.rx, (z - C.z) / C.rz) < .7 ? 2 : Math.hypot(x - SINK.x, z - SINK.z) < SINK.r * .5 ? 3 : 0; if (o) { id[k] = o; seen[k] = 1; push(k, f[k]); } }
  while (q.length) { const [v, k] = pop(), i = k % gw, j = (k - i) / gw; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = i + a, y = j + b, m = y * gw + x; if ((!a && !b) || x < 0 || y < 0 || x >= gw || y >= gh || seen[m]) continue; seen[m] = 1; to[m] = k; id[m] = id[k]; push(m, Math.max(f[m], v + 1e-6 * Math.hypot(a, b))); } }
  const cell = (x, z) => Math.round((z + Z) / 2 / Z * (gh - 1)) * gw + Math.round((x + X) / 2 / X * (gw - 1));
  return { gw, gh, id, where: (x, z) => id[cell(x, z)], path(x, z) { let k = cell(x, z); const p = [[x, z]]; for (let i = 0; i < 2000 && to[k] >= 0; i++) { k = to[k]; p.push([px(k % gw), pz(Math.floor(k / gw))]); } return p; } };
}
