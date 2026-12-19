// 河谷与阶地的模型：一串“稳定”“抬升”阶段，任意时刻都能算出河谷的形状。不依赖 three。
// 河面的高度始终不变（YR），地壳抬升时整块陆地上升，河流在原来的谷底上往下切。
import { BOX, clamp, lerp, smooth, rough } from './model.js';
export const YR = -.2, CH = .052, THICK = .05; // 河面高度；河道半宽；冲积物厚度
const { sin, min, max, abs, PI } = Math, K = 4.2;
/** 默认的谷底半宽：越晚的谷底越窄，早先的谷底才留得下来 */
export const WIDE = [.98, .74, .52, .31, .17];
export const stable = (w, o) => ({ type: 'stable', name: '地壳稳定', dur: 4, w, ...o }); // w：谷底半宽，或 [左, 右]
export const uplift = (h = .17, o) => ({ type: 'uplift', name: '地壳抬升', dur: 3, h, ...o });

export class Valley {
  constructor({ phases, tail = .4, dip = .04 }) {
    this.dip = dip; let t = 0, u = 0, sides = [CH, CH], cut = null; this.floors = []; this.phases = phases.map((p) => ({ ...p, t0: t, t1: (t += p.dur) }));
    for (const p of this.phases) {
      if (p.type === 'stable') { const w = Array.isArray(p.w) ? p.w : [p.w, p.w]; const cur = this.floors[this.floors.length - 1]; p.from = cur && !cut ? cur.w : [CH * 1.5, CH * 1.5]; if (cur && !cut) { p.floor = cur; cur.w = w.map((v, i) => max(v, cur.w[i])); cur.t1 = p.t1; p.to = cur.w; } else { p.floor = { u, w, t0: p.t0, t1: p.t1, i: this.floors.length }; p.to = w; this.floors.push(p.floor); } cut = null; } else { p.u0 = u; u += p.h; p.u1 = u; cut = p; }
    }
    this.end = t; this.total = t + tail; this.rise = u; this.at(0);
  }
  at(t) {
    this.t = t; let u = 0, cur = null; this.cuts = []; this.river = { amp: 0, ph: 0 };
    for (const p of this.phases) {
      if (t <= p.t0 && p.t0 > 0) break; const s = clamp((t - p.t0) / p.dur, 0, 1), e = s * s * (3 - 2 * s); cur = p; p.s = s;
      if (p.type === 'stable') { const w = p.to.map((v, i) => lerp(p.from[i], v, e)), c = this.cuts.find((q) => q.floor === p.floor); if (c) c.w = w; else this.cuts.push({ floor: p.floor, u: p.floor.u, w }); this.river = { w, s }; } else { u = p.u0 + p.h * e; if (s < 1) this.cuts.push({ u, w: [CH * 1.15, CH * 1.15], v: 1 }); this.river = { w: null, s }; }
    }
    this.u = u; this.now = cur; if (cur && cur.type === 'uplift' && cur.s >= 1) this.cuts.push({ u, w: [CH * 1.15, CH * 1.15], v: 1 });
    return this;
  }
  /** 谷底中线：每一期都略有弯曲 */
  axis(z) { return .05 * sin(z * 3.1 + .7) + .018 * sin(z * 8.3 + 2); }
  /** 河道中线。稳定时河流左右摆动，把谷底拓宽 */
  channel(z) { const r = this.river, a = this.axis(z); if (!r.w) return a; const g = sin(PI * clamp(r.s, 0, 1)), q = sin(z * K + r.s * 9.5) * g; return a + q * max(0, (q < 0 ? r.w[0] : r.w[1]) - CH * 1.25); }
  /** 原始地面（抬升之前的高度） */
  land(x, z) { const d = abs(x - this.axis(z)); return YR + .05 + .13 * smooth(.2, 1.35, d) + .035 * rough(x, z) * smooth(.15, .6, d); }
  height(x, z = BOX.z) {
    const ax = this.axis(z), dx = x - ax, side = dx < 0 ? 0 : 1, d = abs(dx), jag = .022 * sin(z * 9 + side * 2.4) + .012 * sin(z * 21 + side * 4); let h = this.land(x, z);
    for (const c of this.cuts) { const age = this.u - c.u, w = c.w[side] + jag * smooth(CH * 1.2, CH * 4, c.w[side]), k = c.v ? 2.6 : lerp(2.3, 1.25, smooth(0, .4, age)), o = max(0, d - w); h = min(h, YR + .022 - c.u + o * k + .006 * rough(x * 2, z * 2) * smooth(0, .1, age)); }
    h += this.u; const c = abs(x - this.channel(z)), e = smooth(CH * 1.15, CH * .45, c); return lerp(h, min(h, YR - .035), e);
  }
  /** 某一点是什么：{ fl: 第几期谷底的冲积物 } 或 { k: 基岩层 } */
  rock(x, y, z = BOX.z) { const a = this.axis(z), side = x < a ? 0 : 1, d = abs(x - a); for (let i = this.cuts.length - 1; i >= 0; i--) { const c = this.cuts[i]; if (!c.floor) continue; const top = YR + .022 - c.u + this.u; if (d < c.w[side] + .02 && y > top - THICK && y < top + .02) return { fl: c.floor.i }; } return { k: Math.floor((y - this.u - this.dip * x + 3) / .13) }; }
  /** 现在能看到的阶地：从低到高编号 1、2、3……，side 0 左 1 右 */
  terraces() {
    const F = this.cuts.filter((c) => c.floor), last = this.cuts[this.cuts.length - 1], out = []; if (!last) return out;
    F.forEach((c, i) => { if (this.u - c.u < .04) return; const spots = []; for (const s of [0, 1]) { let inner = 0; for (let j = i + 1; j < this.cuts.length; j++) inner = max(inner, this.cuts[j].w[s] + (this.cuts[j].u - c.u) / 2.1); if (last === c) inner = 0; if (c.w[s] - inner > .05) spots.push({ side: s, d0: inner, d1: c.w[s] }); } if (spots.length) out.push({ floor: c.floor.i, y: YR + .022 - c.u + this.u, spots }); });
    out.sort((a, b) => a.y - b.y).forEach((o, i) => { o.no = i + 1; }); return out;
  }
  /** 正在活动的谷底（河漫滩） */
  flood() { const c = this.cuts[this.cuts.length - 1]; return c && c.floor ? c : null; }
}
