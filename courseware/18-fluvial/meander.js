// 河曲的演变：弯道的凹岸不断后退，弯得太厉害时裁弯取直，留下牛轭湖。
// 算法：Howard 和 Knutson（1984）的曲率驱动迁移模型。不依赖 three。
import { resample, curvature, lineLength, clamp } from './core.js';

export class Meander {
  /** line：初始中线；w：河宽；rate：每步迁移的快慢；ds：点距；fix：两端固定的长度 */
  constructor({ line, w = .06, rate = 1, ds = .022, fix = .12, neck = 1.15, memory = 5, box = null }) { Object.assign(this, { w, rate, ds, fix, neck, memory, box }); this.line = resample(line, Math.round(lineLength(line) / ds) + 1); this.lakes = []; this.t = 0; }
  step() {
    const { w, ds } = this; let l = this.line; const n = l.length / 2, c = curvature(l, 2), out = new Float32Array(l.length), R = new Float32Array(n), k = 1 / (this.memory * w);
    for (let i = 0; i < n; i++) R[i] = clamp(c[i] * w * 2, -1.1, 1.1);
    for (let i = 0; i < n; i++) {
      let s = 0, g = 0; for (let j = 0; j < 40 && i - j >= 0; j++) { const e = Math.exp(-j * ds * k); s += R[i - j] * e; g += e; }
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), tx = l[b * 2] - l[a * 2], ty = l[b * 2 + 1] - l[a * 2 + 1], T = Math.hypot(tx, ty) || 1, end = Math.min(i, n - 1 - i) * ds;
      let m = (-1 * R[i] + 2.5 * s / g) * .0021 * this.rate * clamp(end / this.fix, 0, 1); // 向凹岸方向移动
      if (this.box) { const y = l[i * 2 + 1], [y0, y1] = this.box, f = m > 0 ? -tx : tx; if (f < 0) m *= clamp((y - y0) / .1, 0, 1); else m *= clamp((y1 - y) / .1, 0, 1); }
      out[i * 2] = l[i * 2] + ty / T * m; out[i * 2 + 1] = l[i * 2 + 1] - tx / T * m;
    }
    for (let i = 1; i < n - 1; i++) { out[i * 2] = out[i * 2] * .9 + (out[i * 2 - 2] + out[i * 2 + 2]) * .05; out[i * 2 + 1] = out[i * 2 + 1] * .9 + (out[i * 2 - 1] + out[i * 2 + 3]) * .05; }
    this.line = resample(out, Math.round(lineLength(out) / ds) + 1); this.t++;
    return this.cutoff();
  }
  /** 两段河道几乎相碰：裁弯取直，切下来的一段成为牛轭湖。返回切下的那段中线，没有则返回 null */
  cutoff() {
    const l = this.line, n = l.length / 2, gap = Math.round(this.w * 3.5 / this.ds), lim = this.w * this.neck;
    for (let i = 0; i < n; i++) for (let j = n - 1; j > i + gap; j--) if (Math.hypot(l[i * 2] - l[j * 2], l[i * 2 + 1] - l[j * 2 + 1]) < lim) {
      const lake = l.slice((i + 1) * 2, j * 2), rest = new Float32Array(l.length - (j - i - 1) * 2); rest.set(l.slice(0, (i + 1) * 2)); rest.set(l.slice(j * 2), (i + 1) * 2);
      for (let q = 0; q < 6; q++) for (let k = Math.max(1, i - 4); k < Math.min(rest.length / 2 - 1, i + 6); k++) { rest[k * 2] = (rest[k * 2 - 2] + rest[k * 2] * 2 + rest[k * 2 + 2]) / 4; rest[k * 2 + 1] = (rest[k * 2 - 1] + rest[k * 2 + 1] * 2 + rest[k * 2 + 3]) / 4; }
      this.line = resample(rest, Math.round(lineLength(rest) / this.ds) + 1); const o = { line: lake, t: this.t }; this.lakes.push(o); return o;
    }
    return null;
  }
  get sinuosity() { const l = this.line; return lineLength(l) / Math.hypot(l[l.length - 2] - l[0], l[l.length - 1] - l[1]); }
}
