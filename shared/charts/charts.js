// 课本式统计图：气温曲线图、各月降水量柱状图、气候图（两者合一）。用法见同目录 README.md。
// 规格按课本和地图册：横轴 1—12 月；气温是红色曲线，对左侧纵轴（℃）；降水量是蓝色柱，对右侧纵轴（毫米）。
import './charts.css';
import { h } from '../shell/ui.js';

export const THEMES = {
  paper: { bg: '#f5f8fb', ink: '#1c2b40', ink2: '#56677f', grid: '#d3dce6', zero: '#7f8ea3', temp: '#d8362f', rain: '#2b83cb', rainSoft: '#bcd9f0', ok: '#1e8f55', bad: '#c9431f', halo: '#f5f8fb', band: '#f0a020' },
  night: { bg: 'none', ink: '#f3f7fd', ink2: '#b9c8df', grid: '#2a3f68', zero: '#8399bd', temp: '#ff6b62', rain: '#3f9ae6', rainSoft: '#1f4570', ok: '#4fd18b', bad: '#ffb35c', halo: '#14213a', band: '#ffc846' },
};
export const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

const f1 = (v) => +v.toFixed(1);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const isNum = (v) => typeof v === 'number' && isFinite(v);
const minus = (v) => String(v).replace('-', '−');

// ---------- 纵轴 ----------
const RAIN_STEPS = [5, 10, 20, 25, 50, 100, 150, 200, 250, 300, 400, 500];
/**
 * 按数据定两条纵轴，格数相同，所以横格线两边都对得上刻度。
 * 比较几张图时把全部数据一起交进来，得到的纵轴共用，柱子和曲线才能直接比高低。
 * 例：axes([{ temp, rain }, { temp, rain }])
 */
export function axes(list, { tStep, rStep, tMin, tMax, rMax } = {}) {
  const T = list.flatMap((d) => d.temp || []).filter(isNum), R = list.flatMap((d) => d.rain || []).filter(isNum);
  const out = {};
  let n = 0;
  if (T.length) {
    let lo = tMin === undefined ? Math.min(...T) : tMin, hi = tMax === undefined ? Math.max(...T) : tMax;
    const st = tStep || (hi - lo <= 12 && !R.length ? 2 : hi - lo <= 28 && !R.length ? 5 : 10);
    lo = Math.floor(lo / st) * st; hi = Math.ceil(hi / st) * st;
    if (R.length) lo = Math.min(lo, 0); // 气候图里保留 0 ℃ 线
    while ((hi - lo) / st < 4) hi += st;
    out.t = { min: lo, max: hi, step: st }; n = Math.round((hi - lo) / st);
  }
  if (R.length) {
    const top = rMax === undefined ? Math.max(...R, 1) : rMax;
    if (!n) n = [4, 5, 6].find((k) => RAIN_STEPS.some((s) => s * k >= top && s * k <= top * 1.35)) || 5;
    const st = rStep || RAIN_STEPS.find((s) => s * n >= top) || Math.ceil(top / n / 100) * 100;
    out.r = { min: 0, max: st * n, step: st };
  }
  return out;
}

// ---------- 曲线：单调三次插值，最高点和最低点不会画过头 ----------
function curve(pts, smooth) {
  if (pts.length < 2) return pts.slice();
  if (!smooth) return pts.slice();
  const n = pts.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]);
  const out = [pts[0]], K = 14;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], w = x1 - x0;
    for (let k = 1; k <= K; k++) {
      const t = k / K, a = t * t * t, b = t * t;
      out.push([x0 + w * t, (2 * a - 3 * b + 1) * y0 + (a - 2 * b + t) * w * m[i] + (3 * b - 2 * a) * y1 + (a - b) * w * m[i + 1]]);
    }
  }
  return out;
}

/** 把选项补全并算好版面。w、h 是设计像素：1080p 下 1 单位 = 1 像素 */
function plan(o) {
  const c = THEMES[o.theme || 'paper'], w = o.w || 1240, hh = o.h || 860;
  const x = o.x || { values: MONTHS, name: '月' };
  const hasT = !!o.temp, hasR = !!o.rain, left = o.rainSide === 'left' && !hasT;
  const auto = axes([{ temp: o.temp, rain: o.rain }]);
  const t = o.tAxis || auto.t || (hasT ? { min: -10, max: 30, step: 10 } : null), r = o.rAxis || auto.r || (hasR ? { min: 0, max: 200, step: 50 } : null);
  const head = (o.title ? 64 : 0) + (o.note ? 44 : 0);
  const b = { l: hasT || left ? 118 : 44, r: hasR && !left ? 128 : 48, t: 34 + head + 62, b: 92 };
  const n = x.values.length, pw = w - b.l - b.r, ph = hh - b.t - b.b, band = hasR || x.band;
  // 有柱子时每个月占一格，点在格子中央；只有曲线时也这样排，两种图的横轴就能对齐
  const cw = band !== false && !x.line ? pw / n : pw / (n - 1);
  const X = (i) => (x.line ? b.l + cw * i : b.l + cw * (i + .5));
  const Yt = (v) => b.t + ph * (1 - (v - t.min) / (t.max - t.min)), Yr = (v) => b.t + ph * (1 - v / r.max);
  return { o, c, w, h: hh, x, n, cw, X, Yt, Yr, t, r, b, pw, ph, hasT, hasR, left, small: cw < 44 };
}

const txt = (x, y, s, { size = 30, c, anchor = 'middle', weight = 500, halo, base = 'central' } = {}) =>
  `<text x="${f1(x)}" y="${f1(y)}" font-size="${size}" fill="${c}" text-anchor="${anchor}" font-weight="${weight}" dominant-baseline="${base}"${halo ? ` stroke="${halo}" stroke-width="9" paint-order="stroke" stroke-linejoin="round"` : ''}>${s}</text>`;
const ln = (x1, y1, x2, y2, c, w = 2, dash) => `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${c}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;

/** 坐标系：标题、横格、刻度、单位 */
function frame(p) {
  const { o, c, b, w, h: H, t, r, pw, ph } = p, bottom = b.t + ph, right = b.l + pw; let s = '';
  if (o.title) s += txt(w / 2, 34 + 24, o.title, { size: 42, weight: 700, c: c.ink });
  if (o.note) s += txt(w / 2, 34 + (o.title ? 64 : 0) + 14, o.note, { size: 28, c: c.ink2 });
  const main = t || r, N = Math.round((main.max - main.min) / main.step);
  for (let i = 0; i <= N; i++) { const y = bottom - ph * i / N; s += ln(b.l, y, right, y, c.grid, 2); }
  if (t) {
    for (let i = 0; i <= N; i++) { const v = +(t.min + t.step * i).toFixed(2); s += txt(b.l - 16, bottom - ph * i / N, minus(v), { anchor: 'end', size: 32, c: c.ink, weight: 600 }); }
    if (t.min < 0 && t.max > 0) s += ln(b.l, p.Yt(0), right, p.Yt(0), c.zero, 3);
    s += txt(22, b.t - 42, o.tName || '气温（℃）', { anchor: 'start', size: 30, c: c.temp, weight: 700 });
  }
  if (r) {
    const M = Math.round(r.max / r.step);
    for (let i = 0; i <= M; i++) s += txt(p.left ? b.l - 16 : right + 16, bottom - ph * i / M, String(r.step * i), { anchor: p.left ? 'end' : 'start', size: 32, c: c.ink, weight: 600 });
    s += txt(p.left ? 22 : w - 22, b.t - 42, o.rName || '降水量（毫米）', { anchor: p.left ? 'start' : 'end', size: 30, c: p.o.theme === 'night' ? c.rain : '#1f6fb2', weight: 700 });
  }
  s += ln(b.l, bottom, right, bottom, c.ink, 4) + (t || p.left ? ln(b.l, b.t - 12, b.l, bottom, c.ink, 4) : '') + (r && !p.left ? ln(right, b.t - 12, right, bottom, c.ink, 4) : '');
  // 横轴
  const ticks = p.x.ticks; // [[序号, 文字], …]，不写就逐个标出；太窄时按地图册习惯只标 1、4、7、10
  for (let i = 0; i < p.n; i += p.x.every || 1) s += ln(p.x.line ? p.X(i) : b.l + p.cw * i, bottom, p.x.line ? p.X(i) : b.l + p.cw * i, bottom + 10, c.ink, 3);
  const list = ticks || p.x.values.map((v, i) => [i, v]).filter(([i]) => !p.small || i % 3 === 0);
  for (const [i, v] of list) s += txt(p.X(i), bottom + 36, v, { size: 32, c: c.ink, weight: 600 });
  if (p.x.name) s += p.x.line ? txt(right, bottom + 72, p.x.name, { anchor: 'end', size: 30, c: c.ink2 }) : txt(right + (r && !p.left ? 12 : 6), bottom + 38, p.x.name, { anchor: 'start', size: 30, c: c.ink2 });
  return s;
}

/** 数据层。st：{ temp, rain, tp（曲线画到第几个点）, rp（每根柱的高度比例）, hot, marks, bands, touched } */
function body(p, st) {
  const { c, b, pw, ph } = p, bottom = b.t + ph; let s = '';
  for (const q of st.bands || []) {
    const x0 = p.x.line ? p.X(q.from) : b.l + p.cw * q.from, x1 = p.x.line ? p.X(q.to) : b.l + p.cw * (q.to + 1), k = q.color || c.band;
    s += `<rect x="${f1(x0)}" y="${b.t}" width="${f1(x1 - x0)}" height="${ph}" fill="${k}" opacity=".16"/>` + (q.text ? txt((x0 + x1) / 2, b.t + 28, q.text, { size: 30, c: c.ink, weight: 700, halo: c.halo }) : '');
  }
  if (st.hot !== null && st.hot !== undefined) s += `<rect x="${f1(p.X(st.hot) - p.cw / 2)}" y="${b.t}" width="${f1(p.cw)}" height="${ph}" fill="${c.band}" opacity=".2"/>`;
  if (p.hasR) {
    const bw = Math.min(p.cw * .62, 74);
    st.rain.forEach((v, i) => {
      const x = p.X(i) - bw / 2;
      if (st.editable.rain && !st.touched.rain[i]) s += `<rect x="${f1(x)}" y="${f1(bottom - 26)}" width="${f1(bw)}" height="26" fill="${c.rainSoft}"/><path d="M${f1(p.X(i) - 13)} ${bottom - 40}l13 -15 13 15" fill="none" stroke="${c.rain}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
      else if (isNum(v)) { const y = p.Yr(v * st.rp[i]), H = bottom - y, q = Math.min(5, H); s += `<path d="M${f1(x)} ${bottom}V${f1(y + q)}q0 ${-q} ${q} ${-q}h${f1(bw - 2 * q)}q${q} 0 ${q} ${q}V${bottom}Z" fill="${c.rain}"/>`; }
    });
    s += ln(b.l, bottom, b.l + pw, bottom, c.ink, 4);
  }
  for (const L of st.lines || []) { // 附加曲线：比较两个地方、陆地和海洋
    const q = curve(L.values.map((v, i) => [p.X(i), p.Yt(v)]), p.o.smooth !== false), lim = p.X(0) + (p.X(1) - p.X(0)) * (L.p === undefined ? p.n - 1 : L.p), d = q.filter((a) => a[0] <= lim + .01);
    if (d.length < 2) continue;
    s += `<path d="${d.map((a, i) => `${i ? 'L' : 'M'}${f1(a[0])} ${f1(a[1])}`).join('')}" fill="none" stroke="${L.color}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"${L.dash ? ` stroke-dasharray="${L.dash}"` : ''}/>`;
    if (L.dots !== false) L.values.forEach((v, i) => { if (p.X(i) <= lim + .01) s += `<circle cx="${f1(p.X(i))}" cy="${f1(p.Yt(v))}" r="10" fill="${L.color}" stroke="${c.halo}" stroke-width="4"/>`; });
    if (L.name && lim >= p.X(p.n - 1) - 1) { const i = L.at === undefined ? p.n - 2 : L.at; s += txt(p.X(i), p.Yt(L.values[i]) + (L.side || -1) * 40, L.name, { size: 32, weight: 700, c: L.color, halo: c.halo }); }
  }
  if (p.hasT) {
    // 相邻的点才连线：画到哪里，线连到哪里
    const runs = []; let cur = null;
    st.temp.forEach((v, i) => { const on = isNum(v) && !(st.editable.temp && !st.touched.temp[i]); if (on) { if (!cur) runs.push(cur = []); cur.push([p.X(i), p.Yt(v)]); } else cur = null; });
    const lim = p.X(0) + (p.X(1) - p.X(0)) * st.tp;
    for (const run of runs) {
      const q = curve(run, p.o.smooth !== false), out = [];
      for (let i = 0; i < q.length; i++) {
        if (q[i][0] <= lim + .01) out.push(q[i]);
        else { if (i) { const [x0, y0] = q[i - 1], [x1, y1] = q[i], k = (lim - x0) / (x1 - x0); if (k > 0) out.push([lim, y0 + (y1 - y0) * k]); } break; }
      }
      if (out.length > 1) s += `<path d="${out.map((a, i) => `${i ? 'L' : 'M'}${f1(a[0])} ${f1(a[1])}`).join('')}" fill="none" stroke="${c.temp}" stroke-width="${p.small ? 6 : 7}" stroke-linejoin="round" stroke-linecap="round"/>`;
    }
    if (p.o.dots !== false) st.temp.forEach((v, i) => {
      if (!isNum(v) || i > st.tp + .02) return;
      const idle = st.editable.temp && !st.touched.temp[i], R = st.editable.temp ? 17 : p.small ? 8 : 11;
      s += `<circle cx="${f1(p.X(i))}" cy="${f1(p.Yt(v))}" r="${R}" fill="${idle ? c.halo : c.temp}" stroke="${idle ? c.temp : c.halo}" stroke-width="${idle ? 5 : 4}"/>`;
    });
  }
  for (const m of st.marks || []) s += m.draw(p, st);
  const a = st.active;
  if (a) { // 手指挡住了点，所以数值写在上方，并画一条线连到纵轴
    const isT = a.kind === 'temp', v = st[a.kind][a.i], y = isT ? p.Yt(v) : p.Yr(v), col = isT ? c.temp : c.rain, lx = isT || p.left ? b.l : b.l + pw;
    s += ln(p.X(a.i), y, lx, y, col, 3, '8 8');
    const label = isT ? `${minus(v)} ℃` : `${v} 毫米`, W = label.length * 24 + 44, ty = y - 118 < 6 ? y + 60 : y - 118, tx = clamp(p.X(a.i) - W / 2, 4, p.w - W - 4);
    s += `<rect x="${f1(tx)}" y="${f1(ty)}" width="${W}" height="66" rx="14" fill="${col}"/>` + txt(tx + W / 2, ty + 34, label, { size: 40, weight: 700, c: '#fff' });
  }
  return s;
}

// ---------- 图上的批注 ----------
/** 指出一个点：最高、最低、某个月。kind：'temp' | 'rain'；side：1 在上方，-1 在下方 */
export const point = (kind, i, text, side = 1) => ({ draw(p, st) {
  const v = st[kind][i], y = kind === 'temp' ? p.Yt(v) : p.Yr(v), c = kind === 'temp' ? p.c.temp : p.c.rain, x = p.X(i), W = text.length * 30 + 24;
  return `<circle cx="${f1(x)}" cy="${f1(y)}" r="20" fill="none" stroke="${c}" stroke-width="5"/>` + txt(clamp(x, p.b.l + W / 2, p.b.l + p.pw - W / 2), y - side * 52, text, { size: 34, weight: 700, c: p.c.ink, halo: p.c.halo });
} });
/** 最高与最低之差：两条虚线和一个双向箭头。name：“气温年较差”等；at：箭头画在横轴第几个位置 */
export const range = (name, { at = .5, unit = '℃', kind = 'temp' } = {}) => ({ draw(p, st) {
  const d = st[kind].filter(isNum), a = Math.max(...d), b = Math.min(...d), Y = kind === 'temp' ? p.Yt : p.Yr, y0 = Y(a), y1 = Y(b), x = p.X(at), k = p.c.ink;
  const hd = (y, s) => `<path d="M${f1(x)} ${f1(y)}l-11 ${s * 20}h22z" fill="${k}"/>`;
  return ln(p.b.l, y0, p.b.l + p.pw, y0, k, 3, '12 9') + ln(p.b.l, y1, p.b.l + p.pw, y1, k, 3, '12 9') + ln(x, y0 + 14, x, y1 - 14, k, 5) + hd(y0, 1) + hd(y1, -1)
    + txt(x + 20, (y0 + y1) / 2 - 22, name, { anchor: 'start', size: 32, weight: 700, c: k, halo: p.c.halo }) + txt(x + 20, (y0 + y1) / 2 + 22, `${+(a - b).toFixed(1)} ${unit}`, { anchor: 'start', size: 36, weight: 700, c: k, halo: p.c.halo });
} });
/** 一条竖线，带文字，例如“正午 12 时”。at 可以是小数 */
export const rule = (at, text, color) => ({ at, text, draw(p) {
  const x = p.X(0) + (p.X(1) - p.X(0)) * this.at, c = color || p.c.ink;
  return ln(x, p.b.t - 4, x, p.b.t + p.ph, c, 4, '10 8') + (this.text ? txt(clamp(x, p.b.l + 90, p.b.l + p.pw - 60), p.b.t + 26, this.text, { size: 32, weight: 700, c, halo: p.c.halo }) : '');
} });

// ---------- 可操作的图 ----------
/**
 * 选项：
 *   temp、rain    数据（长度与横轴相同）。给哪个画哪个，两个都给就是气候图
 *   title、note   图名；统计年份等说明
 *   theme         'paper'（默认，课本纸面）或 'night'
 *   w、h          设计尺寸，按 1080p 像素；元素会等比放大铺满容器
 *   tAxis、rAxis  纵轴 { min, max, step }，不写就自动；几张图比较时用 axes() 统一算
 *   x             横轴，默认 1—12 月。日变化：{ values: [0…24], ticks: [[0,'0'],[6,'6']…], name: '时', line: true }
 *   edit          { temp: true, rain: true }：可以用手指拖；snap: { temp: 1, rain: 5 } 取整
 *   start         { temp, rain }：拖动前各点放在什么位置，默认气温在轴中部、降水为 0
 *   onEdit(kind, i, v)、onPick(i)
 */
export function chart(opt) {
  const o = { ...opt }, n = (o.x && o.x.values.length) || 12, edit = o.edit || {}, snap = { temp: 1, rain: 5, ...o.snap };
  const root = h('div.chart', { class: (o.theme || 'paper') + (o.cls ? ' ' + o.cls : '') });
  const st = { temp: (o.temp || []).slice(), rain: (o.rain || []).slice(), tp: n - 1, rp: Array(n).fill(1), hot: null, marks: [], bands: [], editable: { temp: !!edit.temp, rain: !!edit.rain }, touched: { temp: Array(n).fill(false), rain: Array(n).fill(false) }, active: null, lines: o.lines || [] };
  if (edit.temp && !o.tAxis) o.tAxis = axes([{ temp: o.temp, rain: o.rain }]).t;
  if (edit.rain && !o.rAxis) o.rAxis = axes([{ temp: o.temp, rain: o.rain }]).r;
  let p = plan(o), queued = false;
  const idle = { temp: () => (o.start && o.start.temp !== undefined ? o.start.temp : p.t ? Math.round((p.t.min + p.t.max) / 2) : 0), rain: () => (o.start && o.start.rain !== undefined ? o.start.rain : 0) };
  for (const k of ['temp', 'rain']) if (edit[k]) st[k] = Array(n).fill(idle[k]());
  root.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" role="img"><g class="f"></g><g class="d"></g></svg>`;
  const svg = root.firstChild, gf = svg.querySelector('.f'), gd = svg.querySelector('.d');
  if (o.title) svg.setAttribute('aria-label', o.title);
  const reframe = () => { p = plan({ ...o, temp: o.temp && st.temp, rain: o.rain && st.rain, tAxis: p.t, rAxis: p.r }); svg.setAttribute('viewBox', `0 0 ${p.w} ${p.h}`); gf.innerHTML = (p.c.bg === 'none' ? '' : `<rect width="${p.w}" height="${p.h}" fill="${p.c.bg}"/>`) + frame(p); draw(); };
  const draw = () => { queued = false; gd.innerHTML = body(p, st); };
  const dirty = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };

  // 动画：同名互相取代；图从页面上拿掉以后自动停
  const runs = new Map();
  const run = (key, dur, fn, done, delay = 0) => {
    const id = {}; runs.set(key, id); const t0 = performance.now() + delay * 1000; let seen = root.isConnected;
    const step = (now) => {
      if (runs.get(key) !== id) return; if (root.isConnected) seen = true; else if (seen) { runs.delete(key); return; }
      const t = dur <= 0 ? 1 : clamp((now - t0) / (dur * 1000), 0, 1); fn(t); dirty();
      if (t < 1) requestAnimationFrame(step); else { runs.delete(key); if (done) done(); }
    };
    if (dur <= 0 && !delay) { fn(1); dirty(); runs.delete(key); if (done) done(); } else requestAnimationFrame(step);
  };

  // ---------- 拖动 ----------
  const toLocal = (e) => { const m = svg.getScreenCTM().inverse(); return [e.clientX * m.a + m.e, e.clientY * m.d + m.f]; };
  let ptr = null;
  const apply = (kind, i, v) => {
    const A = kind === 'temp' ? p.t : p.r, s = snap[kind]; v = clamp(Math.round(v / s) * s, A.min, A.max); v = +v.toFixed(2);
    st[kind][i] = v; st.touched[kind][i] = true; dirty(); if (o.onEdit) o.onEdit(kind, i, v);
  };
  svg.addEventListener('pointerdown', (e) => {
    if (ptr) return; const [x, y] = toLocal(e);
    if (x < p.b.l - 20 || x > p.b.l + p.pw + 20 || y < p.b.t - 70 || y > p.b.t + p.ph + 70) return;
    const i = clamp(Math.round((x - p.X(0)) / (p.X(1) - p.X(0))), 0, n - 1);
    if (o.onPick) o.onPick(i);
    const kinds = ['temp', 'rain'].filter((k) => st.editable[k] && (p.hasT || k === 'rain') && (p.hasR || k === 'temp')); if (!kinds.length) return;
    const yOf = (k) => (k === 'temp' ? p.Yt(st.temp[i]) : p.Yr(st.rain[i]));
    const kind = kinds.length === 1 ? kinds[0] : Math.abs(yOf('temp') - y) <= 60 ? 'temp' : Math.abs(yOf('temp') - y) < Math.abs(yOf('rain') - y) ? 'temp' : 'rain';
    const A = kind === 'temp' ? p.t : p.r, per = (A.max - A.min) / p.ph;
    // 按在点上：相对拖动，不跳；按在空处：点直接到手指的位置
    const near = Math.abs(yOf(kind) - y) < 70; ptr = { id: e.pointerId, kind, i, y0: y, v0: st[kind][i], per, near, min: A.min };
    try { svg.setPointerCapture(e.pointerId); } catch (_) { /* 指针已抬起 */ }
    st.active = { kind, i }; if (!near) apply(kind, i, A.min + (p.b.t + p.ph - y) * per); else dirty();
  });
  svg.addEventListener('pointermove', (e) => {
    if (!ptr || e.pointerId !== ptr.id) return; const [, y] = toLocal(e);
    apply(ptr.kind, ptr.i, ptr.near ? ptr.v0 + (ptr.y0 - y) * ptr.per : ptr.min + (p.b.t + p.ph - y) * ptr.per);
  });
  const up = (e) => { if (ptr && e.pointerId === ptr.id) { ptr = null; st.active = null; dirty(); if (o.onDrop) o.onDrop(); } };
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);

  Object.assign(root, {
    /** 当前数据；没画过的点是 null */
    values: () => ({ temp: st.temp.map((v, i) => (st.editable.temp && !st.touched.temp[i] ? null : v)), rain: st.rain.map((v, i) => (st.editable.rain && !st.touched.rain[i] ? null : v)) }),
    /** 逐个出现。kind 不写就先柱后线；each：每个数据的间隔（秒） */
    play({ kind, each = .16, onStep, done } = {}) {
      const ks = (kind ? [kind] : ['rain', 'temp']).filter((k) => (k === 'temp' ? p.hasT : p.hasR));
      if (ks.includes('rain')) st.rp = Array(n).fill(0); if (ks.includes('temp')) st.tp = -1; draw();
      const next = () => {
        const k = ks.shift(); if (!k) { if (done) done(); return; } let last = -1;
        const D = each * n + (k === 'rain' ? .45 : 0);
        run('play', D, (t) => {
          const at = t * D / each; // 到第几个
          if (k === 'rain') st.rp = st.rp.map((_, i) => ease(clamp((at - i) * each / .45, 0, 1))); else st.tp = t * (n - 1);
          const i = Math.min(n - 1, Math.floor(k === 'rain' ? at : t * (n - 1) + .001)); if (i !== last) { last = i; if (onStep) onStep(i, k); }
        }, next);
      };
      next(); return root;
    },
    /** 先藏起来，等 play()。 */
    hide() { runs.delete('play'); st.rp = Array(n).fill(0); st.tp = -1; draw(); return root; },
    /** 曲线画到横轴的第几个位置（小数），用来和别的动画同步 */
    reveal(at) { runs.delete('play'); st.tp = at; dirty(); return root; },
    /** 柱子长到第几个月（小数），用来和别的动画同步；12 是全部长好 */
    bars(at) { runs.delete('play'); st.rp = st.rp.map((_, i) => ease(clamp((at - i) / .6, 0, 1))); dirty(); return root; },
    /** 换数据，原来的点和柱滑过去。title、note、tAxis、rAxis 也可以一起换 */
    set(d, dur = .7) {
      const a = { temp: st.temp.slice(), rain: st.rain.slice(), t: p.t, r: p.r }, mixA = (x, y, t) => (x && y ? { min: x.min + (y.min - x.min) * t, max: x.max + (y.max - x.max) * t, step: y.step } : y || x);
      for (const k of ['title', 'note']) if (d[k] !== undefined) o[k] = d[k];
      st.tp = n - 1; st.rp = Array(n).fill(1); runs.delete('play');
      const moved = d.tAxis || d.rAxis;
      if (moved) { o.tAxis = p.t = d.tAxis || p.t; o.rAxis = p.r = d.rAxis || p.r; }
      if (moved || d.title !== undefined || d.note !== undefined) reframe();
      run('set', dur, (t) => {
        const q = ease(t); for (const k of ['temp', 'rain']) if (d[k]) st[k] = d[k].map((v, i) => (isNum(a[k][i]) ? a[k][i] + (v - a[k][i]) * q : v));
        if (t === 1) for (const k of ['temp', 'rain']) if (d[k]) st[k] = d[k].slice();
      }); return root;
    },
    /** 圈出某一格，null 取消 */
    hot(i) { if (st.hot !== i) { st.hot = i; dirty(); } return root; },
    /** 批注：point()、range()、rule()。每次调用整组替换 */
    marks(...m) { st.marks = m.flat().filter(Boolean); dirty(); return root; },
    /** 附加曲线：[{ name, values, color, at, side }]，用同一条气温轴。grow：逐个画出的秒数 */
    lines(list, grow = 0) { st.lines = list || []; if (grow) run('lines', grow, (t) => st.lines.forEach((L) => { L.p = t * (n - 1); }), () => st.lines.forEach((L) => { delete L.p; })); dirty(); return root; },
    /** 横轴第 i 格（可以是小数）和纵轴数值在屏幕上的位置，用来和别的画面对齐 */
    xAt(i) { const m = svg.getScreenCTM(); return m.a * (p.X(0) + (p.X(1) - p.X(0)) * i) + m.e; },
    yAt(kind, v) { const m = svg.getScreenCTM(); return m.d * (kind === 'temp' ? p.Yt(v) : p.Yr(v)) + m.f; },
    /** 给一段月份铺底色：[{ from: 5, to: 8, text: '雨季' }]，from、to 是从 0 起的序号 */
    bands(list) { st.bands = list || []; dirty(); return root; },
    /** 由程序填一个点，例如示范画第一个 */
    fill(kind, i, v) { st[kind][i] = v; st.touched[kind][i] = true; dirty(); return root; },
    /** 擦掉重画 */
    clear() { for (const k of ['temp', 'rain']) { if (edit[k]) { st[k] = Array(n).fill(idle[k]()); st.touched[k] = Array(n).fill(false); } } st.editable = { temp: !!edit.temp, rain: !!edit.rain }; dirty(); return root; },
    redraw: dirty,
  });
  // 要随时算，不能放进 Object.assign（它只复制当时的值）
  Object.defineProperties(root, {
    axes: { get: () => ({ t: p.t, r: p.r }) },
  });
  reframe();
  return root;
}

/** 同样的图，返回 SVG 字符串，给“平面图”按钮用（画布 1260×912）。marks、bands 的写法同上 */
export function chartSvg(opt) {
  const o = { w: 1260, h: 912, theme: 'paper', ...opt }, p = plan(o), n = p.n;
  const st = { temp: o.temp || [], rain: o.rain || [], tp: n - 1, rp: Array(n).fill(1), marks: o.marks || [], lines: o.lines || [], bands: o.bands || [], editable: {}, touched: {}, hot: null };
  return `<svg viewBox="0 0 ${p.w} ${p.h}" xmlns="http://www.w3.org/2000/svg" role="img">${frame(p)}${body(p, st)}</svg>`;
}

/** 两张图同屏。dir：'row' 左右并排，'column' 上下排（月份上下对齐，适合比季节变化） */
export const pair = (a, b, dir = 'row') => h('div.chart-pair', { class: dir }, a, b);

/**
 * 数据表，和图配合使用。rows：[{ name, values, color }]，cols：表头。
 * .hot(i) 圈出一列，null 取消；.set(行, i, 值) 改一格
 */
export function dataTable({ cols = MONTHS, colName = '月份', rows, theme = 'night', onPick }) {
  const cell = (tag, t, i) => h(tag, { 'data-i': i }, minus(t)), el = h('div.chart-table', { class: theme });
  const table = h('table', null, h('tr', null, h('th', null, colName), cols.map((c, i) => cell('th', c, i))), rows.map((r) => h('tr', null, h('th', r.color ? { style: { color: r.color } } : null, r.name), r.values.map((v, i) => cell('td', v, i)))));
  el.append(table); const each = (i, f) => table.querySelectorAll(`[data-i="${i}"]`).forEach(f);
  if (onPick) table.addEventListener('pointerdown', (e) => { const c = e.target.closest('[data-i]'); if (c) onPick(+c.dataset.i); });
  el.hot = (i) => { table.querySelectorAll('.hot').forEach((c) => c.classList.remove('hot')); if (i !== null && i !== undefined) each(i, (c) => c.classList.add('hot')); };
  el.set = (row, i, v) => { table.rows[row + 1].cells[i + 1].textContent = minus(v); };
  return el;
}
