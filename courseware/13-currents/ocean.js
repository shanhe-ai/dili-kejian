// 洋流的数据读取和计算。不依赖浏览器和 three，可以在 Node 里测试。
export const D2R = Math.PI / 180, KM = 111.19;
const wrap = (d) => ((d + 180) % 360 + 360) % 360 - 180;

/** 表层洋流网格（单位：米/秒）。字节是开平方编码的 int8，−128 表示没有数据。at(纬度, 经度, 月) 返回 [向东, 向北] 或 null */
export function flowGrid(b, { w, h, lat0, lon0, step = .5, top, months = 1, around = true }) {
  const s = new Int8Array(b.buffer, b.byteOffset, b.length), N = w * h, V = N * months, dec = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const q = i > 127 ? i - 256 : i; dec[i] = q === -128 ? NaN : Math.sign(q) * (q / 127) ** 2 * top; }
  const one = (m, la, lo) => {
    const y = (lat0 - la) / step, x = around ? wrap(lo - lon0 - 180) / step + 180 / step : (lo - lon0) / step, i = Math.floor(y), j = Math.floor(x), fy = y - i, fx = x - j;
    let u = 0, v = 0, g = 0;
    for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) {
      const r = i + a; let k = j + c; if (r < 0 || r >= h) continue; if (around) k = (k + w) % w; else if (k < 0 || k >= w) continue;
      const p = m * N + r * w + k; if (s[p] === -128) continue; const q = (a ? fy : 1 - fy) * (c ? fx : 1 - fx); u += dec[s[p] & 255] * q; v += dec[s[V + p] & 255] * q; g += q;
    }
    return g > .45 ? [u / g, v / g] : null;
  };
  return { w, h, step, lat0, lon0, at(la, lo, month = 0) {
    if (months === 1) return one(0, la, lo);
    const m = ((month % 12) + 12) % 12, m0 = Math.floor(m), f = m - m0, a = one(m0, la, lo); if (!f) return a; const c = one((m0 + 1) % 12, la, lo); return a && c ? [a[0] * (1 - f) + c[0] * f, a[1] * (1 - f) + c[1] * f] : a || c;
  } };
}
export const YEAR = { w: 720, h: 316, lat0: 84.75, lon0: -179.75, top: 2 };
export const INDIAN = { w: 150, h: 90, lat0: 29.75, lon0: 35.25, top: 2.5, months: 12, around: false };

/** 0.5° 标量网格（水温、叶绿素）。dec：字节 → 数值，0 表示陆地 */
export function scalarGrid(b, offset, dec, { w = 720, h = 360 } = {}) {
  const st = 180 / h;
  return { w, h, raw: (i, j) => { const q = b[offset + i * w + j]; return q ? dec(q) : NaN; }, at(la, lo) {
    const y = (90 - st / 2 - la) / st, x = wrap(lo) / st + w / 2 - .5, i = Math.floor(y), j = Math.floor(x), fy = y - i, fx = x - j; let t = 0, g = 0;
    for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) { const r = i + a; if (r < 0 || r >= h) continue; const q = b[offset + r * w + ((j + c) % w + w) % w]; if (!q) continue; const k = (a ? fy : 1 - fy) * (c ? fx : 1 - fx); t += dec(q) * k; g += k; }
    return g > .2 ? t / g : NaN;
  } };
}
export const decSst = (q) => (q - 1) * .15 - 2.2, decChl = (q) => 10 ** ((q - 1) / 254 * 3.6 - 2);
/** 每个纬度海面水温的平均值，和某点相对它的偏差：正数比同纬度暖 */
export function anomalyByLat(g) {
  const z = Array.from({ length: g.h }, (_, i) => { let s = 0, n = 0; for (let j = 0; j < g.w; j++) { const t = g.raw(i, j); if (t === t) { s += t; n++; } } return n > 20 ? s / n : NaN; });
  const mean = (la) => { const y = (90 - 90 / g.h - la) / (180 / g.h), i = Math.max(0, Math.min(g.h - 2, Math.floor(y))), f = Math.max(0, Math.min(1, y - i)); return z[i] * (1 - f) + z[i + 1] * f; };
  return { mean, row: z, at: (la, lo) => g.at(la, lo) - mean(la) };
}

/** 近地面风，2.5° 网格，逐月 */
export function windGrid(b) {
  const s = new Int8Array(b.buffer, b.byteOffset, b.length), N = 73 * 144, K = .12;
  const at = (k, month, la, lo) => {
    const m = ((month % 12) + 12) % 12, m0 = Math.floor(m), m1 = (m0 + 1) % 12, fm = m - m0, y = Math.min(71.999, Math.max(0, (90 - la) / 2.5)), x = ((lo % 360 + 360) % 360) / 2.5, i = Math.floor(y), j = Math.floor(x) % 144, q = (j + 1) % 144, fy = y - i, fx = x - Math.floor(x), c = (mm, a, e) => s[(k * 12 + mm) * N + a * 144 + e];
    const one = (mm) => (c(mm, i, j) * (1 - fx) + c(mm, i, q) * fx) * (1 - fy) + (c(mm, i + 1, j) * (1 - fx) + c(mm, i + 1, q) * fx) * fy; return (fm ? one(m0) * (1 - fm) + one(m1) * fm : one(m0)) * K;
  };
  const year = (k) => { let z = null; return (la, lo) => { if (!z) { z = new Float32Array(N); for (let m = 0; m < 12; m++) for (let i = 0; i < N; i++) z[i] += s[(k * 12 + m) * N + i] * K / 12; } const y = Math.min(71.999, Math.max(0, (90 - la) / 2.5)), x = ((lo % 360 + 360) % 360) / 2.5, i = Math.floor(y), j = Math.floor(x) % 144, q = (j + 1) % 144, fy = y - i, fx = x - Math.floor(x); return (z[i * 144 + j] * (1 - fx) + z[i * 144 + q] * fx) * (1 - fy) + (z[i * 144 + 144 + j] * (1 - fx) + z[i * 144 + 144 + q] * fx) * fy; }; };
  const yu = year(0), yv = year(1);
  return { at: (la, lo, month) => (month === undefined || month === null ? [yu(la, lo), yv(la, lo)] : [at(0, month, la, lo), at(1, month, la, lo)]) };
}

/** 让一个点随海水漂 days 天。碰到岸就沿岸滑动，滑不动就停。o：{ la, lo }；jitter：随机扰动（度/√天） */
export function drift(f, o, days, { month, jitter = 0, rnd = Math.random } = {}) {
  const n = Math.max(1, Math.ceil(days / 1)), dt = days / n; let moved = 0;
  for (let i = 0; i < n; i++) {
    const c = f.at(o.la, o.lo, month) || [0, 0], k = 86.4 / KM * dt, cs = Math.max(.1, Math.cos(o.la * D2R)), j = jitter * Math.sqrt(dt);
    const dy = c[1] * k + (jitter ? (rnd() - .5) * 2 * j : 0), dx = (c[0] * k + (jitter ? (rnd() - .5) * 2 * j : 0)) / cs; let a = o.la + dy, e = o.lo + dx;
    if (!f.at(a, e, month)) { if (f.at(o.la, e, month)) a = o.la; else if (f.at(a, o.lo, month)) e = o.lo; else { a = o.la; e = o.lo; } }
    moved += Math.hypot((a - o.la), (e - o.lo) * cs) * KM; o.la = a; o.lo = e < -180 ? e + 360 : e > 180 ? e - 360 : e;
  }
  return moved;
}

/** 漂流瓶走到环流的哪一段：0 向西，1 在西岸转向北，2 向东，3 在东岸转向南。按位置切换，只往后走 */
export function legOf(i, la, lo) { if (i === 0) return lo > 0 && lo < 126 && la > 16 ? 1 : 0; if (i === 1) return lo < 0 || lo > 142 && la > 30 ? 2 : 1; return i === 2 && lo > -130 && lo < -100 ? 3 : i; }

/** 船沿航线走一趟要几天。knots：船在静水里的速度；k：洋流放大几倍（0 表示没有洋流） */
export function voyage(f, path, knots, k = 1) {
  const v0 = knots * .5144; let t = 0; const at = [[0, ...path[0]]];
  for (let s = 1; s < path.length; s++) {
    const [a, b] = path[s - 1], [c, d] = path[s], dl = wrap(d - b), n = Math.ceil(Math.hypot(c - a, dl) / .5);
    for (let i = 0; i < n; i++) {
      const la = a + (c - a) * (i + .5) / n, lo = b + dl * (i + .5) / n, cs = Math.cos(la * D2R), dy = (c - a) / n * KM, dx = dl / n * KM * cs, L = Math.hypot(dx, dy), q = f.at(la, lo) || [0, 0], al = (q[0] * dx + q[1] * dy) / L * k; t += L / ((v0 + al) * 86.4); at.push([t, a + (c - a) * (i + 1) / n, b + dl * (i + 1) / n]);
    }
  }
  return { days: t, at(day) { let i = at.findIndex((e) => e[0] >= day); if (i < 0) return at[at.length - 1].slice(1); if (!i) return at[0].slice(1); const p = at[i - 1], q = at[i], g = (day - p[0]) / (q[0] - p[0]); return [p[1] + (q[1] - p[1]) * g, p[2] + (q[2] - p[2]) * g]; } };
}

/** 等值线：marching squares。返回折线段 [[[纬度, 经度], [纬度, 经度]], …] 连成的线 */
export function contour(get, level, { la0, la1, lo0, lo1, step }) {
  const nx = Math.round((lo1 - lo0) / step), ny = Math.round((la1 - la0) / step), v = []; for (let i = 0; i <= ny; i++) { v.push([]); for (let j = 0; j <= nx; j++) { const z = get(la0 + i * step, lo0 + j * step) - level; v[i].push(z === 0 ? 1e-9 : z); } } // 没有数据的地方保持 NaN，下面整格跳过，线在海岸处断开
  const seg = [], cut = (i, j, a, b) => { if (a < i || b < j) [i, j, a, b] = [a, b, i, j]; const p = v[i][j], q = v[a][b], t = p / (p - q); return [+(la0 + (i + (a - i) * t) * step).toFixed(3), +(lo0 + (j + (b - j) * t) * step).toFixed(3)]; };
  for (let i = 0; i < ny; i++) for (let j = 0; j < nx; j++) {
    const a = v[i][j], b = v[i][j + 1], c = v[i + 1][j + 1], d = v[i + 1][j]; if (a !== a || b !== b || c !== c || d !== d) continue; const p = [];
    if (a * b < 0) p.push(cut(i, j, i, j + 1)); if (b * c < 0) p.push(cut(i, j + 1, i + 1, j + 1)); if (c * d < 0) p.push(cut(i + 1, j + 1, i + 1, j)); if (d * a < 0) p.push(cut(i + 1, j, i, j)); for (let k = 0; k + 1 < p.length; k += 2) seg.push([p[k], p[k + 1]]);
  }
  const key = (p) => p.join(), ends = new Map(), out = []; seg.forEach((s, i) => s.forEach((p) => { const k = key(p); ends.has(k) ? ends.get(k).push(i) : ends.set(k, [i]); })); const used = new Set();
  const follow = (line, push) => { for (;;) { const p = push ? line[line.length - 1] : line[0], i = (ends.get(key(p)) || []).find((q) => !used.has(q)); if (i === undefined) return; used.add(i); const n = key(seg[i][0]) === key(p) ? seg[i][1] : seg[i][0]; if (push) line.push(n); else line.unshift(n); } };
  seg.forEach((s, i) => { if (used.has(i)) return; used.add(i); const l = s.slice(); follow(l, true); follow(l, false); out.push(l); });
  return out;
}

// ---------- 一个简化的大洋：风推水、遇岸转向、地转偏向 ----------
// 线性浅水方程，有摩擦。东西两边相连，陆地是一整块，南边留出环绕的水道（像南极大陆外围）。单位都是格和步，只看形状不看数值。
const S0 = -72, S1 = 76;
export function makeSea({ nx = 96, ny = 70 } = {}) {
  const N = nx * ny, u = new Float32Array(N), v = new Float32Array(N), e = new Float32Array(N), mask = new Uint8Array(N), tau = new Float32Array(ny), cor = new Float32Array(ny), o = { nx, ny, u, v, e, mask, wind: 1, land: true, turn: true };
  const C2 = .16, R = .02, F0 = .13, latOf = (j) => S0 + (S1 - S0) * (j + .5) / ny; o.latOf = latOf; o.yOf = (la) => (la - S0) / (S1 - S0);
  /** 某纬度的盛行风（东西向），正数向东 */
  o.windAt = (la) => { const a = Math.abs(la); return a < 30 ? -(.25 + .75 * Math.sin(Math.PI * a / 30)) * Math.min(1, (30 - a) / 8) : a < 62 ? Math.sin(Math.PI * (a - 30) / 32) : -.5 * Math.sin(Math.PI * Math.min(1, (a - 62) / 20)); };
  /** 陆地的左右边界，x 是 0–1 的位置。中间是大洋 */
  o.coast = (la) => { const k = la / 72, w = .13 + .035 * Math.sin(la * .085) + (la > 25 ? (la - 25) * .0016 : 0) + (la < -10 ? .018 * Math.sin((la + 10) * .07) : 0), q = .865 - .03 * Math.sin(la * .06 + .6) - (la > 30 ? (la - 30) * .0015 : 0) + (la < -5 ? .02 * k : 0); return [w, q]; };
  o.isLand = (x, la) => { if (!o.land) return false; if (la > 66) return true; if (la < -50) return la < -68; const [a, b] = o.coast(la); return x < a || x > b; };
  o.build = () => { for (let j = 0; j < ny; j++) { tau[j] = o.windAt(latOf(j)) * .0016; cor[j] = F0 * Math.sin(latOf(j) * D2R); for (let i = 0; i < nx; i++) { const k = j * nx + i; mask[k] = o.isLand((i + .5) / nx, latOf(j)) ? 0 : 1; if (!mask[k]) e[k] = u[k] = v[k] = 0; } } };
  const E = new Int32Array(nx), Wt = new Int32Array(nx); for (let i = 0; i < nx; i++) { E[i] = (i + 1) % nx; Wt[i] = (i + nx - 1) % nx; }
  const tiny = (x) => (x < 1e-12 && x > -1e-12 ? 0 : x); // 极小的数会拖慢计算
  o.step = (n = 1) => {
    const W = o.wind, T = o.turn ? 1 : 0, M = (ny - 1) * nx;
    for (let s = 0; s < n; s++) {
      for (let j = 0, r = 0; j < ny; j++, r += nx) { const up = r < M ? nx : 0, f = T * cor[j], t = W * tau[j]; for (let i = 0; i < nx; i++) { // u 在格子左边，v 在格子下边
        const k = r + i, l = r + Wt[i]; if (!(mask[k] & mask[l])) { u[k] = 0; continue; }
        const av = (v[k] + v[l] + (up ? v[k + up] + v[l + up] : 0)) / 4; u[k] = tiny(u[k] * (1 - R) - C2 * (e[k] - e[l]) + f * av + t);
      } }
      for (let j = 1, r = nx; j < ny; j++, r += nx) { const f = T * (cor[j] + cor[j - 1]) / 2; for (let i = 0; i < nx; i++) {
        const k = r + i, d = k - nx; if (!(mask[k] & mask[d])) { v[k] = 0; continue; }
        const q = r + E[i], au = (u[k] + u[q] + u[d] + u[q - nx]) / 4; v[k] = tiny(v[k] * (1 - R) - C2 * (e[k] - e[d]) - f * au);
      } }
      for (let j = 0, r = 0; j < ny; j++, r += nx) for (let i = 0; i < nx; i++) { const k = r + i; if (mask[k]) e[k] = tiny(e[k] - u[r + E[i]] + u[k] - (r < M ? v[k + nx] : 0) + v[k]); }
    }
  };
  /** 表层的流速：x、y 都是 0–1。偏向力打开时，表层再加上风直接带动、偏离风向的一部分（北半球向右，南半球向左） */
  o.at = (x, y) => {
    const a = ((x % 1) + 1) % 1 * nx, b = Math.max(0, Math.min(ny - 1.001, y * ny)), i = Math.floor(a), j = Math.floor(b), k = j * nx + i % nx; if (!mask[k]) return null;
    const r = j * nx + (i + 1) % nx, fx = a - i, fy = b - j; let U = u[k] * (1 - fx) + u[r] * fx, V = v[k] * (1 - fy) + (j < ny - 1 ? v[k + nx] : 0) * fy;
    const la = S0 + (S1 - S0) * y, w = o.windAt(la) * o.wind * .012; if (o.turn) { const t = Math.min(1, Math.abs(la) / 12) * 45 * D2R * -Math.sign(la); U += w * Math.cos(t); V += w * Math.sin(t); } else U += w; return [U, V];
  };
  o.clear = () => { u.fill(0); v.fill(0); e.fill(0); };
  o.speed = () => { let s = 0, n = 0; for (let k = 0; k < N; k++) if (mask[k]) { s += Math.hypot(u[k], v[k]); n++; } return s / n; };
  o.build(); return o;
}

export const DIR8 = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
export const dirOf = (u, v) => DIR8[Math.round(((Math.atan2(u, v) / D2R + 360) % 360) / 45) % 8];
/** 固定种子的随机数，每次播放结果都一样 */
export const random = (seed) => { let s = seed * 48271 % 2147483647 || 1; return () => ((s = s * 16807 % 2147483647) - 1) / 2147483646; };
