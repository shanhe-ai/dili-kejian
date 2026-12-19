// 预先算好三段“影片”：河谷演变、河曲演变、三角洲生长。每一帧是地面高度和“新近堆积”的程度，河道是矢量中线。
// 用法：node courseware/18-fluvial/tools/bake.mjs valley|meander|delta
// 产物：assets/<名称>.png（各帧拼成一张图，从第二帧起只存与上一帧的差）和 assets/<名称>.json（时间、河道）。
import { writeFileSync } from 'node:fs';
import { NX, NZ, N, DX, SX, SY, clamp, lerp, smooth, rng, noise, fbm, ridge, grid, resample, curvature, Near } from '../core.js';
import { Meander } from '../meander.js';
import { png } from './png.mjs';

const out = process.env.OUT ? new URL(`file://${process.env.OUT}/`) : new URL('../assets/', import.meta.url), name = process.argv[2], UNIT = 1 / 12000;
const r4 = (v) => Math.round(v * 1e4) / 1e4;
/** 截取图内的一段中线，重新取成固定点数 */
function clip(l, n = 150) { const m = l.length / 2; let a = 0, b = m - 1; while (a < m - 2 && l[a * 2 + 2] < -.12) a++; while (b > a + 2 && l[b * 2 - 2] > SX + .12) b--; return Array.from(resample(l.slice(a * 2, b * 2 + 2), n), r4); }
function save(frames, meta, cols = 8) {
  const rows = Math.ceil(frames.length / cols), W = cols * NX, rgb = new Uint8Array(W * rows * NZ * 3); let pq = new Int32Array(N), pf = new Uint8Array(N);
  frames.forEach((f, n) => { const q = new Int32Array(N), g = new Uint8Array(N), ox = (n % cols) * NX, oy = Math.floor(n / cols) * NZ; for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) { q[k] = Math.round(f.h[k] / UNIT); g[k] = Math.round(clamp(f.f[k], 0, 1) * 63) * 4; const d = (q[k] - pq[k]) & 65535, o = ((oy + j) * W + ox + i) * 3; rgb[o] = d >> 8; rgb[o + 1] = d & 255; rgb[o + 2] = (g[k] - pf[k]) & 255; } pq = q; pf = g; });
  const b = png(W, rows * NZ, rgb); writeFileSync(new URL(name + '.png', out), b); const s = JSON.stringify({ unit: UNIT, cols, n: frames.length, ...meta }); writeFileSync(new URL(name + '.json', out), s);
  console.log(name, frames.length, '帧', (b.length / 1048576).toFixed(2), 'MB', (s.length / 1024).toFixed(0), 'KB');
}
const start = (seed, amp = 1) => { const l = []; for (let x = -.9; x <= 3; x += .02) l.push(x, .625 + amp * (.09 * noise(x * 2.3 + seed * 13, seed * 3.7) + .05 * noise(x * 5 + seed * 7, 9.1))); return Float32Array.from(l); };

if (name === 'meander') {
  const w = .06, base = .2, m = new Meander({ line: start(1), w, memory: 1.6, ds: .018, box: [.08, 1.17], fix: .3 }), near = new Near(), land = grid((x, y) => base + .004 * fbm(x * 3, y * 3) + .003 * fbm(x * 11, y * 11, 3)), H = land.slice(), last = new Float32Array(N).fill(-400), frames = [], lakes = [], T0 = 260, T1 = 1010, EVERY = 14;
  const emit = (t) => { const f = new Float32Array(N); for (let k = 0; k < N; k++) f[k] = Math.exp(-Math.max(0, m.t - last[k]) / 85); frames.push({ h: H.slice(), f, t, line: clip(m.line) }); };
  for (let s = 0; s <= T1; s++) {
    if (s >= T0 && (s - T0) % EVERY === 0) emit(s);
    const before = m.line.slice(), cut = m.step(); near.add(before, w * .62); // 河道经过的地方：留下新的滩地，略低于老的地面，并带一道道弧形的滩脊
    for (let q = 0; q < near.n; q++) { const k = near.list[q], d = Math.abs(near.dist[k]); if (d < w * .56) { H[k] = base - .0125 + .0028 * Math.sin(s * .21) + .002 * noise((k % NX) * .07, (k / NX | 0) * .07); last[k] = s; } }
    for (let k = 0; k < N; k++) if (H[k] < land[k] - .0035) H[k] += (land[k] - .0035 - H[k]) * .0022; // 洪水带来的细泥慢慢把老滩地淤高
    if (cut && s >= T0) { const x = cut.line.slice(), inside = x.some((v, i) => i % 2 === 0 && v > .1 && v < 1.9); frames.push({ ...frames[frames.length - 1], h: H.slice(), f: frames[frames.length - 1].f, t: s, line: clip(before) }); if (inside) lakes.push({ t: s, line: Array.from(resample(x, 60), r4) }); emit(s); }
  }
  save(frames, { w, base, frames: frames.map((f) => ({ t: f.t, line: f.line })), lakes });
}

if (name === 'valley') {
  const w = .05, TOP = .40, DEEP = .315, STEPS = 420, KEEP = 40, m = new Meander({ line: start(1, .8), w, memory: 1.75, ds: .018, box: [.27, .98], fix: .3 }), near = new Near();
  for (let i = 0; i < 150; i++) m.step();
  const tilt = (x) => .03 * (1 - x / SX), land = grid((x, y) => TOP + tilt(x) + .05 * (ridge(x * 1.7 + 3, y * 1.7 + 1, 4) - .55) + .035 * smooth(.1, .6, Math.abs(y - .625)) + .008 * fbm(x * 14, y * 14, 3)), H = land.slice(), last = new Float32Array(N).fill(-9), hard = grid((x, y) => 1 + .5 * fbm(x * 5, y * 5, 4) + .55 * noise(x * 41, y * 41) + .4 * noise(x * 83, y * 83)), lakes = [];
  const zr = (t) => TOP - .035 - DEEP * (1 - Math.exp(-5.2 * t)) / (1 - Math.exp(-5.2)); // 河面高度：下蚀先快后慢
  const area = new Float32Array(N), rec = new Int32Array(N), order = new Int32Array(N), F = new Float32Array(N), seen = new Uint8Array(N), river = new Uint8Array(N), NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [-1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  const jit = grid((x, y) => .006 * fbm(x * 19, y * 19, 3)), heapV = new Float32Array(N + 8), heapK = new Int32Array(N + 8); let hn = 0;
  const push = (v, k) => { let i = hn++; while (i) { const p = (i - 1) >> 1; if (heapV[p] <= v) break; heapV[i] = heapV[p]; heapK[i] = heapK[p]; i = p; } heapV[i] = v; heapK[i] = k; };
  const pop = () => { const r = heapK[0], v = heapV[--hn], k = heapK[hn]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= hn) break; if (c + 1 < hn && heapV[c + 1] < heapV[c]) c++; if (heapV[c] >= v) break; heapV[i] = heapV[c]; heapK[i] = heapK[c]; i = c; } heapV[i] = v; heapK[i] = k; return r; };
  /** 水流汇集的路线：从河道往坡上搜，每一格流向先到的邻格，洼地自动填平 */
  function route() { seen.fill(0); hn = 0; let n = 0; for (let k = 0; k < N; k++) if (river[k]) { seen[k] = 1; rec[k] = k; F[k] = H[k]; push(H[k], k); } while (hn) { const k = pop(); order[n++] = k; const i = k % NX, j = (k / NX) | 0; for (const [a, b] of NB) { const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= NX || q >= NZ) continue; const l = q * NX + p; if (seen[l]) continue; seen[l] = 1; rec[l] = k; F[l] = Math.max(H[l], F[k] + 1e-6); push(F[l] + jit[l], l); } } return n; }
  const frames = [], emit = (t) => { const f = new Float32Array(N); for (let k = 0; k < N; k++) f[k] = last[k] < 0 ? 0 : Math.exp(-(t - last[k]) / .16); frames.push({ t, h: H.slice(), f, line: clip(m.line), z: r4(zr(t)) }); };
  for (let s = 0; s <= STEPS; s++) {
    const t = s / STEPS, z = zr(t);
    if (s % (STEPS / KEEP) < 1) emit(t);
    m.rate = lerp(.08, 1.5, smooth(.12, .5, t)); const prev = m.line, cut = m.step(); if (cut && cut.line.some((v, i) => i % 2 === 0 && v > .05 && v < 1.95)) lakes.push({ t: r4(t), line: Array.from(resample(cut.line, 60), r4) }); if (cut && s % (STEPS / KEEP)) { const l = frames[frames.length - 1]; frames.push({ ...l, t, line: clip(prev), z: r4(z) }); emit(t); }
    near.add(m.line, w * .6); river.fill(0); for (let q = 0; q < near.n; q++) { const k = near.list[q]; if (Math.abs(near.dist[k]) < w * .56) { river[k] = 1; H[k] = Math.min(H[k], z + .0035 + .0015 * noise((k % NX) * .09, ((k / NX) | 0) * .09)); last[k] = t; } }
    { const n = route(); area.fill(1); for (let q = n - 1; q >= 0; q--) { const k = order[q]; if (rec[k] !== k) area[rec[k]] += area[k]; }
      const K = (+process.env.K || .03) * lerp(1, .12, smooth(.2, .9, t)), A0 = +process.env.A0 || 3; for (let q = 0; q < n; q++) { const k = order[q], r = rec[k]; if (r === k) continue; const d = (Math.abs(k - r) === 1 || Math.abs(k - r) === NX) ? 1 : Math.SQRT2, c = K * Math.max(0, Math.sqrt(area[k]) - A0) / d * hard[k] * .5; if (H[k] > H[r]) H[k] = (H[k] + c * H[r]) / (1 + c); } }
    const Sc = lerp(1.18, .46, smooth(.22, 1, t)) * DX; // 谷坡的最大坡度，随时间变缓
    const lim = (k) => Sc * hard[k] * (1 + lerp(.34, .10, t) * (2 * smooth(-.2, .3, Math.sin(H[k] * 88 + 2 * Math.sin(H[k] * 31))) - 1)); // 软硬相间的岩层，谷坡上出现一级级陡坎
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i; if (river[k]) continue; const L = lim(k); let h = H[k]; if (i) h = Math.min(h, H[k - 1] + L); if (j) { h = Math.min(h, H[k - NX] + L); if (i) h = Math.min(h, H[k - NX - 1] + L * 1.414); if (i < NX - 1) h = Math.min(h, H[k - NX + 1] + L * 1.414); } H[k] = h; }
    for (let j = NZ - 1; j >= 0; j--) for (let i = NX - 1; i >= 0; i--) { const k = j * NX + i; if (river[k]) continue; const L = lim(k); let h = H[k]; if (i < NX - 1) h = Math.min(h, H[k + 1] + L); if (j < NZ - 1) { h = Math.min(h, H[k + NX] + L); if (i < NX - 1) h = Math.min(h, H[k + NX + 1] + L * 1.414); if (i) h = Math.min(h, H[k + NX - 1] + L * 1.414); } H[k] = h; }
    const D = lerp(.03, .07, t); for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) { const k = j * NX + i; if (!river[k]) F[k] = H[k] + D * (H[k - 1] + H[k + 1] + H[k - NX] + H[k + NX] - 4 * H[k]); else F[k] = H[k]; } for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) { const k = j * NX + i; H[k] = F[k]; }
  }
  save(frames, { w, frames: frames.map((f) => ({ t: r4(f.t), z: f.z, line: f.line })), lakes });
}

if (name === 'delta') {
  const SEA = .2, COAST = .5, R = rng(+process.env.SEED || 63), sea = grid((x, y) => { const c = COAST + .05 * noise(y * 4, 3) + .02 * noise(y * 11, 8), d = x - c; return d < 0 ? SEA + .008 + .012 * smooth(0, -.4, d) + .004 * fbm(x * 8, y * 8, 3) : SEA + .008 - .022 * smooth(0, .05, d) - .10 * smooth(0, 1.5, d) + .003 * fbm(x * 7, y * 7, 3); });
  // 河道像树枝一样向海里伸长、分汊。每个点记下自己出现的时间
  const branches = [], V = .0052, tips = [{ x: COAST - .03, y: .62, a: 0, w: .05, o: 0, t: 0, left: .20, from: null }];
  { const pts = []; for (let x = -.1; x <= COAST - .03; x += .02) pts.push(x, .62 + .06 * Math.sin((COAST - .03 - x) * 5.2)); tips[0].a = -.31 * .6; branches.push({ w: .05, pts: [...pts], born: pts.filter((_, i) => i % 2 === 0).map(() => -1) }); tips[0].b = branches[0]; }
  const all = []; const free = (x, y, b, r) => !all.some((p) => p.b !== b && p.b !== b.parent && (p.b.parent !== b.parent || r < 0) && Math.hypot(p.x - x, p.y - y) < r);
  for (let s = 0; s < 400 && tips.length; s++) for (const p of tips.slice()) {
    if (s / 400 < p.t) continue; const step = V * (.62 ** p.o * .55 + .45); p.a += (noise(s * .05 + p.o * 7, p.seed || 1) * .07 - (p.a - (p.aim || 0)) * .05); p.x += Math.cos(p.a) * step; p.y += Math.sin(p.a) * step; p.left -= step;
    const stop = p.x > 1.86 || p.y < .07 || p.y > 1.18 || (all.length && ((p.run > .06 && !free(p.x, p.y, p.b, .05)) || (p.run > .16 && all.some((q) => q.b.parent === p.b.parent && q.b !== p.b && Math.hypot(q.x - p.x, q.y - p.y) < .045)))); p.run = (p.run || 0) + step; if (stop) { tips.splice(tips.indexOf(p), 1); continue; }
    const L = p.b.pts, n = L.length; if (Math.hypot(L[n - 2] - p.x, L[n - 1] - p.y) > .011) { L.push(p.x, p.y); p.b.born.push(s / 400); all.push({ x: p.x, y: p.y, b: p.b }); }
    if (p.left <= 0 && p.o < 4) { tips.splice(tips.indexOf(p), 1); for (const q of [-1, 1]) { const b = { w: p.w * .74, pts: [p.x, p.y], born: [s / 400], parent: p.b }; branches.push(b); tips.push({ x: p.x, y: p.y, a: p.a + q * (.50 + .16 * R()), aim: clamp(p.a + q * (.42 + .2 * R()), -1.25, 1.25), w: b.w, o: p.o + 1, t: 0, left: (.26 - .025 * p.o) * (.75 + .5 * R()), b, seed: R() * 99 }); } }
  }
  const P = []; branches.forEach((b) => b.born.forEach((t, i) => { if (b.pts[i * 2] > COAST - .12) P.push([b.pts[i * 2], b.pts[i * 2 + 1], Math.max(0, t), b.w]); })); const wob = grid((x, y) => fbm(x * 9, y * 9, 4)), frames = [], KEEP = +process.env.KEEP || 36;
  for (let q = 0; q < KEEP; q++) {
    const t = q / (KEEP - 1), h = sea.slice(), f = new Float32Array(N);
    for (const [x, y, born, w] of P) { const age = t - born; if (age < 0) continue; const r = .016 + w * .4 + .105 * (1 - Math.exp(-age / .22)), R0 = r * 1.6 + .34, i0 = Math.max(0, Math.ceil((x - R0) / DX)), i1 = Math.min(NX - 1, Math.floor((x + R0) / DX)), j0 = Math.max(0, Math.ceil((y - R0) / DX)), j1 = Math.min(NZ - 1, Math.floor((y + R0) / DX)), up = smooth(0, .05, age);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * NX + i, d = Math.hypot(i * DX - x, j * DX - y), e = r * (1 + .75 * wob[k]); let v = d < e ? SEA + .0045 - .004 * (d / e) : SEA + .0005 - .15 * (1 - Math.exp(-(d - e) / .16)); v += .0075 * Math.exp(-(((d - w * .62) / (w * .5)) ** 2)) * up; v = lerp(sea[k], v, up); if (v > h[k]) h[k] = v; const g = Math.exp(-age / .20) * (d < e + .03 ? 1 : 0); if (g > f[k]) f[k] = g; } }
    frames.push({ t, h, f });
  }
  save(frames, { sea: SEA, coast: COAST, frames: frames.map((f) => ({ t: r4(f.t) })), branches: branches.map((b) => ({ w: r4(b.w), pts: b.pts.map(r4), born: b.born.map(r4) })) });
}
