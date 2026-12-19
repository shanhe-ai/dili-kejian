// 地质历史模型：把“沉积、褶皱、断层、侵入、侵蚀”写成一串事件，任意时刻都能算出地面高度和地下每一点是什么岩石。
// 不依赖 three，可以在 Node 里测试。地下的岩石用“倒推”算：从现在的位置一件一件撤销后来的事件，回到它沉积时的位置。
// glsl.js 里有同一套倒推的着色器写法，两边的公式必须一致。
// 坐标：x 左右，z 前后（正面 +z），y 向上。示意模型，没有真实比例。
export const BOX = { x: 1.3, z: .58, y: -.62 };
export const DEP = 1, FOLD = 2, FAULT = 3, ERO = 4, DIKE = 5, PLUTON = 6, IDLE = 0;
const TAU = 6.2832, { sin, cos, min, max, abs } = Math;
export const clamp = (v, a, b) => min(b, max(a, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** 岩层界面的细小起伏 */
export const wob = (k, x, z) => .006 * sin(x * 3.1 + k * 1.7) + .004 * sin(x * 7.3 + z * 5 + k * 2.9);
/** 侵蚀面的起伏，−1 到 1 左右 */
export const rough = (x, z) => .34 * sin(x * 4.1 + z * 2.3 + .6) + .26 * sin(x * -6.7 + z * 7.9 + 2.1) + .2 * sin(x * 13.1 + z * 6.1 + 4) + .12 * sin(x * -17.3 + z * 21.7 + 1.2) + .08 * sin(x * 33.1 + z * 29.3 + 5.1);

// ---------- 事件 ----------
const ev = (kind, name, dur, o) => ({ kind, name, dur, ...o });
/** 沉积第 first 到 last 层（layers 的下标） */
export const deposit = (first, last, dur, o) => ev(DEP, '沉积', dur, { first, last, ...o });
/** 褶皱：k 水平缩短的比例，a 起伏，c 背斜轴的位置，l 波长，pz 起伏沿 z 的变化，g 倾斜，u 整体抬升 */
export const fold = (o, dur = 4) => ev(FOLD, '褶皱', dur, { k: 0, a: 0, c: 0, l: 1, pz: 0, g: 0, u: 0, ...o });
export const tilt = (g, o, dur = 3) => ev(FOLD, '倾斜', dur, { k: 0, a: 0, c: 0, l: 1, pz: 0, u: 0, g, ...o });
/** 断层：断层面 x = px + m·y + sl·z；side 1 表示右边那一块动，−1 左边；dv 沿断层面错动的竖直分量，正数上升 */
export const fault = (o, dur = 3) => ev(FAULT, '断层', dur, { px: 0, m: .5, dv: -.2, side: 1, sl: 0, ...o });
/** 侵蚀到地面 y = b + a·cos(2π(x−c)/l) + g·x + r·起伏。morph：逐渐变形到这个地面，否则从高处往下削 */
export const erode = (o, dur = 3.5) => ev(ERO, '侵蚀', dur, { b: 0, a: 0, c: 0, l: 1, g: 0, r: .02, morph: false, ...o });
/** 岩脉：中心面 x = px + m·y + sl·z，半宽 w，从 bottom 侵入到 top */
export const dike = (o, dur = 3) => ev(DIKE, '岩浆侵入', dur, { px: 0, m: 0, w: .03, top: 1, bottom: -.9, sl: 0, tone: 0, ...o });
/** 岩体：椭圆形，中心 cx、cy，半径 rx、ry */
export const pluton = (o, dur = 3.5) => ev(PLUTON, '岩浆侵入', dur, { cx: 0, cy: -.5, rx: .3, ry: .3, tone: 0, ...o });
export const idle = (name, dur = 1.2, o) => ev(IDLE, name, dur, o);

/**
 * layers：[{ top, rock }]，从老到新；top 是沉积时这一层的顶面高度；rock 0 砾岩 1 砂岩 2 页岩 3 石灰岩 4 泥岩
 * events：按先后排列；with: true 的事件和前一件同时发生
 */
export class History {
  constructor({ layers, events, ages, base = BOX.y + .02, tail = .5 }) {
    this.layers = layers; this.ages = ages; this.base = base; let t = 0;
    this.events = events.map((e) => { const o = { ...e }; if (e.with) { const p = this.last; o.t0 = p.t0; o.t1 = p.t1; } else { o.t0 = t; t += e.dur; o.t1 = t; } this.last = o; return o; });
    for (let i = 0; i < this.events.length; i++) { const e = this.events[i]; if (e.kind !== DEP) continue; const p = this.events[i - 1]; e.run0 = p && p.kind === DEP ? p.run0 : e.t0; for (let j = i; j < this.events.length && this.events[j].kind === DEP; j++) { e.seaTo = layers[this.events[j].last].top + .17; e.run1 = this.events[j].t1; } } // 连在一起的几次沉积共用一片海
    this.end = t; this.total = t + tail; this.shrink = this.events.reduce((s, e) => s * (1 - (e.k || 0)), 1);
    this.events.forEach((e, i) => { if (e.kind === ERO && !e.morph) { this.at(e.t0); this.measure(i); } });
    this.at(0);
  }
  /** 量出这次侵蚀要从多高削起 */
  measure(i) { const e = this.events[i]; let m = .02; for (let x = -1.5; x <= 1.5; x += .02) for (const z of [-.58, 0, .58]) m = max(m, this.H(i - 1, x, z) - this.E(e, x, z)); e.cut = m; }
  /** 不按时间，直接指定某几件事的进度：{ 事件下标: 0–1 }，用于滑块 */
  manual(fix) { this.fix = fix; this.at(this.total); this.events.forEach((e, i) => { if (e.kind === ERO && !e.morph && fix[i] !== undefined) this.measure(i); }); return this; }
  /** 把时间拨到 t，算出每件事的进度 */
  at(t) {
    this.t = t; let n = -1, w = 1;
    this.events.forEach((e, i) => { e.s = clamp((t - e.t0) / (e.t1 - e.t0), 0, 1); if (e.kind === FOLD) e.s = e.s * e.s * (3 - 2 * e.s); if (this.fix && this.fix[i] !== undefined) e.s = this.fix[i]; if (e.s > 0) n = i; w *= 1 - (e.k || 0) * e.s; e.heat = e.s <= 0 ? 0 : e.s < 1 ? 1 : 1 - smooth(0, 1.4, t - e.t1); });
    this.n = n; this.w = BOX.x * w / this.shrink; // 模型左右半宽：褶皱时变窄
    return this;
  }
  get now() { let c = null; for (const e of this.events) if (this.t >= e.t0 && !e.with) c = e; return c; }
  /** 正在沉积的高度和层号 */
  level(e) {
    const L = this.layers, p0 = e.first ? L[e.first - 1].top : this.base, lo = e.from === undefined ? p0 : e.from, y = lerp(lo, L[e.last].top, e.s); let k = e.first; while (k < e.last && y > L[k].top) k++;
    const a = k > e.first ? L[k - 1].top : lo; return { y, k, f: clamp((y - a) / (L[k].top - a), 0, 1) };
  }
  E(e, x, z) { return e.b + e.a * cos(TAU * (x - e.c) / e.l) + e.g * x + e.r * rough(x, z); }
  bend(e, x0, z) { return e.s * (e.a * cos(TAU * (x0 - e.c) / e.l) * (1 + e.pz * z) + e.g * x0 + e.u); }
  /** 第 i 件事之后的地面高度。raw：不算侵蚀 */
  H(i, x, z, raw) {
    while (i >= 0) {
      const e = this.events[i]; if (e.s <= 0 || e.kind === IDLE || e.kind === DIKE || e.kind === PLUTON || (raw && e.kind === ERO)) { i--; continue; }
      if (e.kind === DEP) { const v = this.level(e), y = v.y + lerp(v.k ? wob(v.k - 1, x, z) : 0, wob(v.k, x, z), v.f); return i ? max(y, this.H(i - 1, x, z, raw)) : y; }
      if (e.kind === FOLD) { const x0 = x / (1 - e.k * e.s); return this.H(i - 1, x0, z, raw) + this.bend(e, x0, z); }
      if (e.kind === ERO) { const h = this.H(i - 1, x, z, raw), g = this.E(e, x, z); return e.morph ? lerp(h, min(h, g), e.s * e.s * (3 - 2 * e.s)) : min(h, g + (1 - e.s) * e.cut); }
      const dy = e.dv * e.s, dx = e.m * dy, f = e.px + e.sl * z, on = (y) => e.side * (x - f - e.m * y) > 0; // 断层
      const still = this.H(i - 1, x, z, raw), moved = this.H(i - 1, x - dx, z, raw) + dy; let y = -9;
      if (!on(still)) y = still; if (on(moved)) y = max(y, moved);
      return y > -9 ? y : (x - f) / e.m;
    }
    return this.base;
  }
  height(x, z = BOX.z) { return this.H(this.n, x, z); }
  /** 没有被侵蚀的话，地面会在哪里 */
  before(x, z = BOX.z) { return this.H(this.n, x, z, true); }
  /** 某一点是什么：{ k: 岩层下标, x, y, z: 沉积时的位置 } 或 { ig: 事件下标 }；地面以上照样推算（复原被侵蚀的部分） */
  rock(x, y, z = BOX.z) {
    for (let i = this.n; i >= 0; i--) {
      const e = this.events[i]; if (e.s <= 0) continue;
      if (e.kind === DEP) { let under = -9; if (i) { for (let j = i - 1; j >= 0; j--) if (this.events[j].kind === ERO) { under = this.E(this.events[j], x, z); break; } else if (this.events[j].kind === DEP) { under = this.layers[this.events[j].last].top + wob(this.events[j].last, x, z); break; } } if (y < under) continue; for (let k = e.first; k < e.last; k++) if (y <= this.layers[k].top + wob(k, x, z)) return { k, x, y, z }; return { k: e.last, x, y, z }; }
      if (e.kind === FOLD) { x /= 1 - e.k * e.s; y -= this.bend(e, x, z); } else if (e.kind === FAULT) { if (e.side * (x - e.px - e.sl * z - e.m * y) > 0) { y -= e.dv * e.s; x -= e.m * e.dv * e.s; } } else if (this.inside(e, x, y, z) < 0) return { ig: i };
    }
    return null;
  }
  /** 到侵入体表面的距离，负数在里面 */
  inside(e, x, y, z) {
    if (e.kind === DIKE) { const w = e.w * (1 + .16 * sin(y * 13 + e.px * 9) + .1 * sin(y * 29 + z * 7)); return max(abs(x - e.px - e.m * y - e.sl * z - .012 * sin(y * 9)) / Math.sqrt(1 + e.m * e.m) - w, y - lerp(e.bottom, e.top, e.s)); }
    if (e.kind === PLUTON) { const s = .25 + .75 * e.s, cy = e.cy - (1 - e.s) * (e.ry + .35), a = (x - e.cx - .1 * z) / (e.rx * s), b = (y - cy) / (e.ry * s); return (Math.sqrt(a * a + b * b) - 1 - .07 * sin(x * 11 + y * 5) - .05 * sin(y * 17 + z * 6)) * min(e.rx, e.ry) * s; }
    return 1;
  }
  /** 一个物质点从沉积到现在走到了哪里 */
  forward(x, y, z = BOX.z, from = 0) {
    for (let i = from; i <= this.n; i++) { const e = this.events[i]; if (e.s <= 0) continue; if (e.kind === FOLD) { const d = this.bend(e, x, z); x *= 1 - e.k * e.s; y += d; } else if (e.kind === FAULT && e.side * (x - e.px - e.sl * z - e.m * y) > 0) { y += e.dv * e.s; x += e.m * e.dv * e.s; } }
    return [x, y, z];
  }
  /** x 处从下到上有哪些岩层：[{ k 或 ig, y0, y1 }] */
  bands(x, z = BOX.z, top = this.height(x, z), low = BOX.y) { const r = [], n = 260; let c = null; for (let i = 0; i <= n; i++) { const y = lerp(low, top, i / n), q = this.rock(x, y - 1e-4, z); if (!q) continue; const id = q.ig === undefined ? `k${q.k}` : `i${q.ig}`; if (!c || c.id !== id) { c = { id, k: q.k, ig: q.ig, y0: y, y1: y }; r.push(c); } c.y1 = y; } return r; }
  /** 海面高度；没有海时返回 null */
  sea() {
    let r = null; for (const e of this.events) if (e.kind === DEP && !e.dry && this.t >= e.run0) r = e; if (!r) return null;
    const up = (r.run0 > 0 ? smooth(0, .8, this.t - r.run0) : 1) * (1 - smooth(0, 1.1, this.t - r.run1)); return up < .004 ? null : lerp(BOX.y - .05, r.seaTo, up);
  }
}
