// 读取 tools/bake.mjs 算好的“影片”，任意时刻都能给出地面和河道；以及把矢量河道刻到地面上。不依赖 three。
import { NX, NZ, N, DX, SX, SY, at, clamp, lerp, smooth, curvature, bedShape, speedAt, Near } from './core.js';

export class Film {
  constructor(meta, frames) { Object.assign(this, meta); this.info = meta.frames; this.data = frames; this.h = new Float32Array(N); this.fresh = new Float32Array(N); this.t0 = this.info[0].t; this.t1 = this.info[this.info.length - 1].t; }
  /** rgba：拼图的像素（每像素 step 个数）；从第二帧起存的是差值 */
  static decode(meta, px, width, step = 4) {
    const frames = []; let pq = null, pf = null;
    for (let n = 0; n < meta.n; n++) { const q = new Uint16Array(N), f = new Uint8Array(N), ox = (n % meta.cols) * NX, oy = Math.floor(n / meta.cols) * NZ; for (let j = 0, k = 0; j < NZ; j++) for (let i = 0, o = ((oy + j) * width + ox) * step; i < NX; i++, k++, o += step) { q[k] = (pq ? pq[k] : 0) + px[o] * 256 + px[o + 1]; f[k] = (pf ? pf[k] : 0) + px[o + 2]; } frames.push({ q, f }); pq = q; pf = f; }
    return new Film(meta, frames);
  }
  static async load(url, meta) {
    const raw = atob(url.slice(url.indexOf(',') + 1)), b = new Uint8Array(raw.length); for (let i = 0; i < b.length; i++) b[i] = raw.charCodeAt(i); const src = URL.createObjectURL(new Blob([b], { type: 'image/png' })); // 几 MB 的 data 地址直接交给图片会卡住，先转成二进制
    const img = new Image(); await new Promise((ok, bad) => { img.onload = ok; img.onerror = () => bad(new Error('地形数据加载失败')); img.src = src; }); URL.revokeObjectURL(src);
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' }); g.drawImage(img, 0, 0); const f = Film.decode(meta, g.getImageData(0, 0, c.width, c.height).data, c.width); c.width = c.height = 1; return f;
  }
  /** 只要某一时刻的河道中线 */
  lineAt(t) { const F = this.info; let i = 0; while (i < F.length - 2 && F[i + 1].t <= t) i++; const a = F[i], b = F[i + 1], s = clamp((t - a.t) / (b.t - a.t || 1), 0, 1); return a.line.map((v, k) => lerp(v, b.line[k], s)); }
  /** 拨到时间 t：更新 h、fresh，返回 { line, z } */
  at(t) {
    const F = this.info; let i = 0; while (i < F.length - 2 && F[i + 1].t <= t) i++; const a = F[i], b = F[i + 1], s = clamp((t - a.t) / (b.t - a.t || 1), 0, 1), p = this.data[i], q = this.data[i + 1], { h, fresh, unit } = this;
    for (let k = 0; k < N; k++) { h[k] = (p.q[k] + (q.q[k] - p.q[k]) * s) * unit; fresh[k] = (p.f[k] + (q.f[k] - p.f[k]) * s) / 252; }
    let line = null; if (a.line) { line = new Float32Array(a.line.length); for (let k = 0; k < line.length; k++) line[k] = lerp(a.line[k], b.line[k], s); } return { line, z: a.z === undefined ? 0 : lerp(a.z, b.z, s), i, s };
  }
}

/** 三角洲的一条河道在 t 时已经长出来的那一段：born 是每个点出现的时间，越往下游越晚；不到三个点就先不画 */
export function grown(b, t) { let n = 0; while (n < b.born.length && b.born[n] <= t) n++; return n < 3 ? null : b.pts.slice(0, n * 2); }

/** t 时三角洲上的全部河道。最末一级汊道都通到海里：自己停下来以后，陆地还在长，就顺着原来的方向延长到 h 低于 sea 的地方；碰到别的河道就汇进去 */
export function channels(branches, t, h, sea) {
  const on = branches.map((b) => ({ b, pts: grown(b, t) })).filter((c) => c.pts), STEP = .01, land = (x, y) => x > 0 && x < SX && y > 0 && y < SY && at(h, x, y) >= sea - .0004;
  for (const c of on) {
    const p = Array.from(c.pts), n = p.length; let x = p[n - 2], y = p[n - 1]; if (c.pts.length < c.b.pts.length || on.some((o) => o !== c && Math.hypot(o.b.pts[0] - x, o.b.pts[1] - y) < .025)) continue;
    const k = Math.max(0, n - 10), e = Math.hypot(x - p[k], y - p[k + 1]) || 1, ux = (x - p[k]) / e * STEP, uy = (y - p[k + 1]) / e * STEP, near = () => on.some((o) => { if (o === c) return false; for (let i = 0; i < o.pts.length; i += 2) if (Math.hypot(o.pts[i] - x, o.pts[i + 1] - y) < .012) return true; return false; });
    for (let i = 0; i < 90 && land(x, y); i++) { x += ux; y += uy; p.push(x, y); if (i > 3 && near()) break; } c.pts = Float32Array.from(p);
  }
  return on.map((c) => ({ w: c.b.w, pts: c.pts }));
}

/** 一块地的全部网格，交给 block.set() */
export function layers() { const o = {}; for (const k of ['h', 'base', 'water', 'fresh', 'fx', 'fy', 'veg', 'farm', 'ero', 'dep', 'coarse', 'wet']) o[k] = new Float32Array(N); o.clear = () => { o.water.fill(-9); for (const k of ['fx', 'fy', 'farm', 'ero', 'dep', 'coarse', 'wet']) o[k].fill(0); o.veg.fill(1); return o; }; return o; }

const near = new Near();
/**
 * 把一条河刻进 L：line 中线，w 河宽（数或 f(点号)），level 水位（数或 f(点号)），depth 水深
 * bend：是否按弯道做出凹岸深、凸岸浅；flow：流速倍数；silt 0–1：废弃河道淤浅的程度
 */
export function carve(L, line, { w = .06, level = .2, depth = .022, bend = 1, flow = 1, silt = 0, reach = 2.1, glow = 0, sand = .9, soft = .5 } = {}) {
  const m = line.length / 2, C = curvature(line, 2), W = typeof w === 'function' ? w : () => w, Z = typeof level === 'function' ? level : () => level, big = typeof w === 'function' ? Math.max(w(0), w((m - 1) / 2), w(m - 1)) : w; near.add(line, big * reach);
  for (let q = 0; q < near.n; q++) {
    const k = near.list[q], s = near.pos[k], i = Math.min(m - 2, s | 0), ww = W(s), u = near.dist[k] / (ww / 2); if (Math.abs(u) > reach * 2) continue;
    const z = Z(s), kk = clamp(lerp(C[i], C[i + 1], s - i) * ww * 1.5, -1, 1) * bend, au = Math.abs(u), d = depth * (1 - silt * .75);
    if (au < 1) { L.h[k] = Math.min(L.h[k], z - d * bedShape(u, kk) + silt * depth * .1); L.fresh[k] = Math.max(L.fresh[k], sand); } else { const inner = u * kk > 0 ? Math.abs(kk) : 0, o = (au - 1) * ww / 2, slope = lerp(soft * 2.4, .10, Math.min(1, inner * 1.5)); L.h[k] = Math.min(L.h[k], z + .0008 + o * slope + .10 * smooth(reach * 1.1, reach * 1.95, au)); }
    if (L.water[k] < z && (au - 1) * ww / 2 < DX * 1.5) L.water[k] = z;
    if (flow && au < 1.15) { const ex = line[i * 2 + 2] - line[i * 2], ey = line[i * 2 + 3] - line[i * 2 + 1], e = Math.sqrt(ex * ex + ey * ey) || 1, v = speedAt(Math.min(1, au) * Math.sign(u), kk) * flow; L.fx[k] = ex / e * v; L.fy[k] = ey / e * v; }
    if (glow) { const side = u * kk; if (side < 0 && au > .72 && au < 1.75) L.ero[k] = Math.max(L.ero[k], glow * Math.min(1, Math.abs(kk) * 2.2) * (1 - Math.abs(au - 1.2) / .6)); if (side > 0 && au > .55 && au < 1.8) L.dep[k] = Math.max(L.dep[k], glow * Math.min(1, Math.abs(kk) * 2.2) * (1 - Math.abs(au - 1.15) / .7)); }
  }
  return near;
}
