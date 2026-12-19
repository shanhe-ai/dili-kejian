// 地表演化的计算：内力让地面抬升、下沉，外力（流水为主）侵蚀高处，把泥沙搬到低处堆积。
// 每一步：抬升 → 找出每一格的水往哪流 → 汇水越多、坡越陡，侵蚀越快 → 泥沙顺流而下，在平缓处和海里堆积。
// 坐标：x 从 −X 到 X，z 从 −Z 到 Z，高度 0 是海面。示意模型，速度和比例不是真实的。
export const BOX = { x: 1.35, z: .6, y: -.74 };
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return lerp(lerp(hash(i, j), hash(i + 1, j), a), lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b); }
export const fbm = (x, y, n = 4) => { let s = 0, a = .5; for (let i = 0; i < n; i++) { s += a * noise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 17.1; a *= .5; } return s; };

/** 内力的分布：左中部抬升，右边下沉。两端不动 */
export const UPLIFT = (x, z) => { const c = -.42 + .07 * Math.sin(z * 3.2), b = Math.exp(-(((x - c) / .34) ** 2)) * (.82 + .3 * noise(z * 2.6 + 4, x * 2 + 1)); return b * smooth(-1.35, -1.05, x) - .40 * Math.exp(-(((x - .98) / .34) ** 2)); };

export class Land {
  constructor({ nx = 180, nz = 80, uplift = UPLIFT, start } = {}) {
    const n = nx * nz; Object.assign(this, { nx, nz, n, dx: 2 * BOX.x / (nx - 1) });
    for (const k of ['h', 'sed', 'up', 'area', 'U', 'fill', 'qs', 'lap', 'lake']) this[k] = new Float32Array(n);
    this.rcv = new Int32Array(n); this.order = new Int32Array(n); this.seen = new Uint8Array(n); this.heap = new Int32Array(n + 1);
    for (let j = 0, i = 0; j < nz; j++) for (let k = 0; k < nx; k++, i++) { const x = this.x(k), z = this.z(j); this.U[i] = uplift(x, z); this.h[i] = start ? start(x, z) : this.flat(x, z); }
    this.edge = Float32Array.from({ length: nz }, (_, j) => this.h[j * nx]); this.t = 0; this.eroded = 0;
  }
  x(i) { return -BOX.x + 2 * BOX.x * i / (this.nx - 1); }
  z(j) { return -BOX.z + 2 * BOX.z * j / (this.nz - 1); }
  /** 开始时的地面：一块低平的陆地，右边是浅海 */
  flat(x, z) { return lerp(.055, -.035, smooth(.45, .95, x)) + .022 * (fbm(x * 5 + 3, z * 5 + 9) - .5); }
  clone() { const o = Object.create(Land.prototype); Object.assign(o, this); for (const k of ['h', 'sed', 'up', 'area']) o[k] = this[k].slice(); return o; }
  copy(s) { for (const k of ['h', 'sed', 'up', 'area']) this[k].set(s[k]); this.t = s.t; return this; }

  /** 从出水口往上游找：得到从低到高的顺序和每一格的下游 */
  route() {
    const { nx, nz, n, h, fill, seen, order, rcv, heap } = this; seen.fill(0); let size = 0, m = 0;
    const push = (i) => { let c = ++size; const v = fill[i]; while (c > 1) { const p = c >> 1; if (fill[heap[p]] <= v) break; heap[c] = heap[p]; c = p; } heap[c] = i; };
    const pop = () => { const r = heap[1], l = heap[size--], v = fill[l]; let c = 1; for (;;) { let k = c * 2; if (k > size) break; if (k < size && fill[heap[k + 1]] < fill[heap[k]]) k++; if (fill[heap[k]] >= v) break; heap[c] = heap[k]; c = k; } heap[c] = l; return r; };
    for (let j = 0; j < nz; j++) for (const k of [0, nx - 1]) { const i = j * nx + k; seen[i] = 1; fill[i] = Math.max(h[i], 0); rcv[i] = i; push(i); }
    while (size) {
      const i = pop(); order[m++] = i; const x = i % nx, y = (i / nx) | 0, f = fill[i];
      for (let b = -1; b <= 1; b++) { const v = y + b; if (v < 0 || v >= nz) continue; for (let a = -1; a <= 1; a++) { const u = x + a; if (u < 0 || u >= nx || (!a && !b)) continue; const q = v * nx + u; if (seen[q]) continue; seen[q] = 1; fill[q] = Math.max(h[q], 0, f + 1e-6); rcv[q] = i; push(q); } }
    }
    // 坡地上改成流向最陡的邻格
    for (let k = 0; k < n; k++) { const i = order[k], x = i % nx, y = (i / nx) | 0; if (x === 0 || x === nx - 1 || fill[i] > h[i] + 1e-9) continue; let best = 1e-7, r = rcv[i]; for (let b = -1; b <= 1; b++) { const v = y + b; if (v < 0 || v >= nz) continue; for (let a = -1; a <= 1; a++) { const u = x + a; if (u < 0 || u >= nx || (!a && !b)) continue; const q = v * nx + u, s = (fill[i] - fill[q]) / (a && b ? 1.41421 : 1); if (s > best) { best = s; r = q; } } } rcv[i] = r; }
  }
  /** 走一步。inner：内力强度，outer：外力强度 */
  step(dt, inner, outer, { cap = .74 } = {}) {
    const { nx, nz, n, h, sed, up, U, fill, area, qs, rcv, order, dx, lap, lake } = this; this.t += dt;
    if (inner > 0) { const r = this.range(), a = clamp((cap - r.hi) / .12), b = clamp((r.lo + .52) / .1); for (let i = 0; i < n; i++) { const u = U[i], d = u * inner * dt * .12 * (u > 0 ? a : b); h[i] += d; up[i] += d; } }
    if (outer <= 0) return this;
    this.route(); area.fill(1); qs.fill(0); for (let i = 0; i < n; i++) lake[i] = fill[i] - h[i]; // 侵蚀之前就低于出水口的才是洼地
    for (let k = n - 1; k >= 0; k--) { const i = order[k], r = rcv[i]; if (r !== i) area[r] += area[i]; }
    const K = outer * dt * 5; let total = 0;
    for (let k = 0; k < n; k++) { // 从下游往上游：侵蚀
      const i = order[k], r = rcv[i]; if (r === i || h[i] <= 0 || lake[i] > 1e-5) continue; const hr = Math.max(h[r], 0); if (h[i] <= hr) continue;
      const di = Math.abs(i - r) === 1 || Math.abs(i - r) === nx ? 1 : 1.41421, f = K * Math.sqrt(area[i]) / di, v = (h[i] + f * hr) / (1 + f), e = h[i] - v; h[i] = v; sed[i] = Math.max(0, sed[i] - e); qs[i] += e; total += e;
    }
    for (let k = n - 1; k >= 0; k--) { // 从上游往下游：搬运、堆积
      const i = order[k], r = rcv[i]; let q = qs[i]; if (q <= 0) continue; let d = 0;
      if (h[i] < -.004) d = Math.min(q * .16, -.004 - h[i]); else if (lake[i] > 1e-5) d = Math.min(q, lake[i]); else d = q * .10 * (1 - smooth(.001, .010, h[i] - h[r])); // 只在平缓处堆积
      if (r === i) continue; h[i] += d; sed[i] += d; qs[r] += q - d;
    }
    // 山坡上的风化碎屑慢慢往下移动；海底的泥沙铺开
    const D = outer * dt * .00030 / (dx * dx), S = Math.min(.2, outer * dt * .0030 / (dx * dx));
    for (let j = 0, i = 0; j < nz; j++) for (let k = 0; k < nx; k++, i++) { const c = h[i], l = k ? h[i - 1] : c, r = k < nx - 1 ? h[i + 1] : c, u = j ? h[i - nx] : c, d = j < nz - 1 ? h[i + nx] : c; lap[i] = l + r + u + d - 4 * c; }
    for (let i = 0; i < n; i++) { const d = lap[i] * (h[i] < 0 || sed[i] > .004 ? S : D); h[i] += d; sed[i] = Math.max(0, sed[i] + d); }
    for (let j = 0; j < nz; j++) { const i = j * nx; h[i] = this.edge[j]; sed[i] = 0; } // 左边缘是出水口，高度不变
    this.eroded = total; return this;
  }
  sample(a, x, z) { const { nx, nz } = this, u = clamp((x / BOX.x + 1) / 2) * (nx - 1), v = clamp((z / BOX.z + 1) / 2) * (nz - 1), i = Math.min(nx - 2, u | 0), j = Math.min(nz - 2, v | 0), f = u - i, g = v - j, k = j * nx + i; return lerp(lerp(a[k], a[k + 1], f), lerp(a[k + nx], a[k + nx + 1], f), g); }
  height(x, z) { return this.sample(this.h, x, z); }
  /** 起伏：最高处、最低处 */
  range() { let a = 1e9, b = -1e9; const { h, n } = this; for (let i = 0; i < n; i++) { const v = h[i]; if (v < a) a = v; if (v > b) b = v; } return { lo: a, hi: b, relief: b - a }; }
}
