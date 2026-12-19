// 各场景共用的部件：太阳光线、时钟标签、日期控件、曲线图、算式卡。
import { h, button, toggle, slider, grid } from '../../shared/shell/ui.js';
import * as G from '../../shared/globe/geo.js';
import * as C from './calc.js';
export const ctx = {}; // { shell, stage }，index.js 里填

export const C_DAY = '#ffd978', C_NIGHT = '#7f9be0', C_EQ = '#ff5f57', C_LAT = '#ff9c5a', C_LON = '#5ccbff', C_SUN = '#ffc846';
export const TERM = (k) => C.TERMS.find((t) => t.key === k);
export const PLACE = {
  beijing: { name: '北京', lat: 39.9, lon: 116 }, london: { name: '伦敦', lat: 51.5, lon: 0 }, newyork: { name: '纽约', lat: 40.7, lon: -74 }, urumqi: { name: '乌鲁木齐', lat: 43.8, lon: 88 },
};

/** 平行的太阳光线，从太阳的真实方位射来（画法沿用课件 01）。“太阳光”三个字：光从画面上方斜射来时写在光线下面，从下方来时写在上面，不会落到导航条后面 */
export function sunRays(dir, { wide = 1.35, label = true, skipMid = false, len = 1.72 } = {}) {
  const { stage } = ctx, g = h('div.rays', { html: '<svg viewBox="-900 -900 1800 1800"><g><g class="beam"></g></g></svg>' });
  const root = g.querySelector('g'), beam = g.querySelector('.beam'), T = stage.THREE; stage.overlay(g); stage.rig.wide = wide;
  const tag = label && stage.label({ text: '太阳光', cls: 'strong', color: '#ffd978', at: (v) => { const e = stage.camera.matrixWorld.elements, d = new T.Vector3(...dir()), k = d.x * e[4] + d.y * e[5] + d.z * e[6] < -.01 ? 1.1 : -1.1; v.copy(d).multiplyScalar(1.5); v.x += e[4] * k; v.y += e[5] * k; v.z += e[6] * k; } });
  g.fade = (on) => { g.style.opacity = on ? 1 : 0; if (tag) tag.show(on); };
  stage.onFrame(() => {
    const p = stage.project(new T.Vector3()), R = stage.rig.globePx(), box = ctx.shell.stageUi.getBoundingClientRect();
    g.style.transform = `translate3d(${p.x - box.left - 900}px,${p.y - 900}px,0)`;
    root.setAttribute('transform', `rotate(${(-stage.screenAngle(dir())).toFixed(2)})`);
    const k = Math.round(R); if (beam.k === k) return; beam.k = k;
    const a = R * len, b = R * 1.2, u = stage.size.rem / 10;
    beam.innerHTML = [-.74, -.37, 0, .37, .74].filter((y) => y || !skipMid).map((y) => { const Y = y * R, e = Math.max(b, Math.sqrt(Math.max(0, R * R - Y * Y)) + R * .14); return `<path d="M${a} ${Y}H${e + 14 * u}" stroke="#ffc846" stroke-width="${6 * u}" stroke-linecap="round"/><path d="M${e} ${Y}l${26 * u} ${-13 * u}v${26 * u}z" fill="#ffc846"/>`; }).join('');
  });
  return g;
}

/**
 * 太阳固定在画面一侧，地球转动就是时间流逝：镜头经度减小，等于地球自西向东转。
 * 展开成地图（map）以后镜头不动，改成太阳直射经度移动。
 */
export function sunClock({ bj = 12, off = 90, dec = 0 } = {}) {
  const { stage } = ctx, c = { sun: C.sunLonAt(bj), off, dec, map: false };
  stage.onFrame(() => { if (!c.map) c.sun = G.wrapLon(stage.rig.lon + c.off); stage.globe.setSunLl(c.dec, c.sun); if (c.onChange) c.onChange(); });
  Object.defineProperty(c, 'bj', { get: () => C.hourAt(120, c.sun) });
  c.lonFor = (v) => C.sunLonAt(v) - c.off;
  c.set = (v, dur = 0) => { if (c.map) { const a = c.sun, d = G.wrapLon(C.sunLonAt(v) - a); stage.tween('sun', dur, (t) => { c.sun = G.wrapLon(a + d * t); }); } else stage.view({ lon: c.lonFor(v) }, dur); stage.touch(); };
  /** 地球和世界地图互换 */
  c.toMap = (on) => {
    if (on === c.map && stage.unfolded === on) return;
    if (on) { c.map = true; stage.unfold(true); stage.tween('back', 0, () => {}); } else { stage.unfold(false, 2.2, { lon: c.sun - c.off }); stage.tween('back', 2.25, () => {}, { done: () => { c.map = false; } }); }
  };
  c.dir = () => G.llToVec(c.dec, c.sun);
  return c;
}
/** 动画播放时让平面图也跟着变，每秒最多重画 8 次 */
let drawn = 0, later = 0;
export const liveFlat = () => {
  if (!ctx.shell.flat) return;
  const t = performance.now(), go = () => { drawn = performance.now(); later = 0; ctx.shell.redrawFlat(); };
  if (t - drawn > 120) { clearTimeout(later); go(); } else if (!later) later = setTimeout(go, 130); // 停下来的那一刻也要画到
};
/**
 * 进入一步以后的自动演示：sec 秒后做 fn。用户一按控件或画面，后面排着的就全部取消，不会把用户的操作拉回去。
 * 几段接起来的演示，用 autoId() 记下开始时的编号，编号变了就不再往下接。下方的导航条（平面图、地名等）不算操作。
 */
let autoN = 0, armed = false;
export const autoId = () => autoN;
export function auto(sec, fn, key = 'wait') {
  if (!armed) {
    armed = true; const stop = (e) => { if (!e.isTrusted || (e.target.closest && e.target.closest('nav.bar'))) return; autoN++; ['wait', 'read'].forEach((k) => ctx.stage.tween(k, 0, () => {})); };
    document.addEventListener('pointerdown', stop, true); document.addEventListener('click', stop, true);
  }
  ctx.stage.tween(key, sec, () => {}, { done: fn });
}
/** 离开步骤时把展开的地图收回来 */
export const foldBack = () => { const { stage } = ctx; stage.unfold(false, 0); };

/** 写着时刻的标签，白天黄色、黑夜蓝色 */
export function clockTag(p, hourOf) {
  const { stage } = ctx, dot = stage.label({ text: '', lat: p.lat, lon: p.lon, cls: 'dot', color: p.c || C_EQ, edge: -.02 }), L = stage.label({ text: '', lat: p.lat, lon: p.lon, cls: `tag clocktag ${p.side || 'up'}`, edge: -.02 });
  L.sync = () => {
    const t = hourOf(p), k = t >= 6 && t < 18 ? 'day' : 'night'; L.set(`${p.name} ${C.hm(t)}`);
    if (L.k !== k) { L.k = k; L.color_(k === 'day' ? '#ffd978' : '#2d4a86', k === 'night' ? '#fff' : '#2a1e00'); }
  };
  L.move = (lat, lon) => { p.lat = L.lat = dot.lat = lat; p.lon = L.lon = dot.lon = lon; stage.touch(); };
  L.dot = dot; L.both = (v) => { L.show(v); dot.show(v); };
  stage.onFrame(L.sync); L.sync(); return L;
}
/** 围着地球的 24 小时刻度环，跟着太阳走：正对太阳是 12 时 */
export function hourRing(clock, { r = 1.36, show = () => true } = {}) {
  const { stage } = ctx, T = stage.THREE, g = new T.Group(), p = [], Ls = [];
  for (let i = 0; i <= 180; i++) p.push(...G.llToVec(0, i * 2, r)); stage.worldLine(p, { parent: g, color: '#8fa9d6', width: 4, opacity: .9 });
  for (let k = 0; k < 24; k++) { const lo = (k - 12) * 15, big = k % 3 === 0, a = G.llToVec(0, lo, r - (big ? .06 : .03)), b = G.llToVec(0, lo, r + (big ? .03 : 0)); stage.worldLine([...a, ...b], { parent: g, color: big ? '#ffffff' : '#8fa9d6', width: big ? 6 : 4 }); }
  for (let k = 0; k < 24; k += 3) Ls.push(stage.label({ text: k === 12 ? '12时 正午' : k === 0 ? '0时 子夜' : `${k}时`, cls: 'hour', occlude: true, at: (v) => v.set(...G.llToVec(0, clock.sun + (k - 12) * 15, r + (k % 12 ? .13 : .38))) }));
  stage.add(g, stage.globe.root);
  stage.onFrame(() => { const on = show() && !clock.map; g.visible = on; g.rotation.y = clock.sun * G.D2R; Ls.forEach((l) => { l.shown = on; }); });
  return g;
}

/** 日期滑块 + 二分二至按钮 + 播放。s.day、s.dec 是当前状态 */
export function yearControl({ day = TERM('spring').day, speed = 26, play = true, buttons = true, label = '日期', onChange } = {}) {
  const { stage } = ctx, s = { day, playing: false, smooth: false };
  Object.defineProperty(s, 'dec', { get: () => (s.smooth ? C.decSmooth(s.day) : C.decOf(s.day)) });
  const fmt = (d) => C.dateText(d) + (C.termOf(d) ? `，${C.termOf(d).name}` : '');
  const emit = () => { stage.touch(); if (onChange) onChange(s); };
  s.put = (d) => { s.day = d; sl.set(Math.floor(d)); emit(); };
  const sl = slider({ label, min: 1, max: 365, value: day, ticks: C.TERMS.map((t) => t.day), marks: C.TERMS.map((t) => [t.day, t.name]), format: fmt, onInput: (d) => { s.stop(); s.day = d; emit(); } });
  const bPlay = toggle('播放一年', false, (v) => { stage.tween('year', 0, () => {}); s.playing = v; s.smooth = v; bPlay.set(v ? '暂停' : '播放一年', v ? 'pause' : 'play'); if (!v) s.put(Math.floor(s.day)); }, { icon: 'play' });
  s.stop = () => { stage.tween('year', 0, () => {}); s.playing = s.smooth = false; bPlay.put(false); bPlay.set('播放一年', 'play'); };
  s.go = (d, dur = 1.6, then) => { s.stop(); s.smooth = true; const a = s.day; stage.tween('year', dur, (t) => s.put(a + (d - a) * t), { done: () => { s.smooth = false; s.put(d); if (then) then(); } }); };
  stage.tick((dt) => { if (s.playing) s.put((s.day - 1 + dt * speed) % 365 + 1); });
  s.start = () => { if (!s.playing) bPlay.click(); };
  s.slider = sl; s.play = bPlay;
  s.els = [sl, buttons && h('div.grid.c4', null, C.TERMS.map((t) => button(t.name, () => s.go(t.day)))), play && bPlay].filter(Boolean);
  return s;
}

// ---------- 曲线图 ----------
const FT = 'font-family="var(--font)"';
/** 深色底的曲线图，1 单位 = 1080p 的 1 像素。lines: [{ pts, c, w, dash }]，x、y 给范围和刻度 [[值, 文字]] */
export function plot({ w, ht, x, y, lines = [], areas = [], dots = [], vline, hline, pad = [26, 34, 52, 92], notes = [], xn, yn }) {
  const [pt, pr, pb, pl] = pad, X = (v) => pl + (v - x.min) / (x.max - x.min) * (w - pl - pr), Y = (v) => ht - pb - (v - y.min) / (y.max - y.min) * (ht - pt - pb), f = (v) => v.toFixed(1);
  const P = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${f(X(p[0]))} ${f(Y(p[1]))}`).join('');
  const T = (a, b, t, o = {}) => `<text x="${f(a)}" y="${f(b)}" ${FT} font-size="28" font-weight="${o.w || 500}" fill="${o.c || '#b9c8df'}" text-anchor="${o.a || 'middle'}" dominant-baseline="central"${o.halo ? ' stroke="#14213a" stroke-width="8" paint-order="stroke" stroke-linejoin="round"' : ''}>${t}</text>`;
  return `<svg viewBox="0 0 ${w} ${ht}">${areas.map((a) => `<rect x="${f(Math.min(X(a.x0), X(a.x1)))}" y="${f(Math.min(Y(a.y0), Y(a.y1)))}" width="${f(Math.abs(X(a.x1) - X(a.x0)))}" height="${f(Math.abs(Y(a.y1) - Y(a.y0)))}" fill="${a.c}" opacity="${a.o || .2}"/>`).join('')}`
    + x.ticks.map(([v, t]) => `<path d="M${f(X(v))} ${pt}V${ht - pb}" stroke="#9ebce8" stroke-opacity=".2" stroke-width="2"/>${t ? T(X(v), ht - pb + 26, t) : ''}`).join('')
    + y.ticks.map(([v, t, c]) => `<path d="M${pl} ${f(Y(v))}H${w - pr}" stroke="${c || '#9ebce8'}" stroke-opacity="${c ? .75 : .2}" stroke-width="2"${c ? ' stroke-dasharray="9 7"' : ''}/>${t ? T(pl - 12, Y(v), t, { a: 'end', c }) : ''}`).join('')
    + lines.map((l) => `<path d="${P(l.pts)}" fill="none" stroke="${l.c}" stroke-width="${l.w || 6}" stroke-linejoin="round" stroke-linecap="round"${l.dash ? ` stroke-dasharray="${l.dash}"` : ''}/>`).join('')
    + (vline === undefined ? '' : `<path d="M${f(X(vline))} ${pt}V${ht - pb}" stroke="#fff" stroke-width="3"/>`) + (hline === undefined ? '' : `<path d="M${pl} ${f(Y(hline))}H${w - pr}" stroke="#fff" stroke-width="3"/>`)
    + dots.map((d) => `<circle cx="${f(X(d[0]))}" cy="${f(Y(d[1]))}" r="13" fill="${d[2] || C_SUN}" stroke="#fff" stroke-width="4"/>`).join('')
    + notes.map((n) => T(X(n[0]) + (n[4] || 0), Y(n[1]) + (n[5] || 0), n[2], { c: n[3], halo: true, w: 700, a: n[6] })).join('')
    + (xn ? T(w - pr, ht - pb - 22, xn, { a: 'end' }) : '') + (yn ? T(pl + 10, pt + 4, yn, { a: 'start' }) : '') + '</svg>';
}
export const MONTHS = [1, 60, 121, 182, 244, 305].map((d, i) => [d, `${i * 2 + 1}月`]);
/** 图框。opt 用 rem */
export function panel(title, { left, right, top, bottom, width, height } = {}) {
  const r = (v) => (v === undefined ? null : `${v}rem`), head = h('div.k', null, title), body = h('div.plot');
  const el = ctx.stage.overlay(h('div.chartcard', { style: { left: r(left), right: r(right), top: r(top), bottom: r(bottom), width: r(width), height: r(height) } }, title ? head : null, body));
  el.draw = (s) => { if (el._s !== s) { el._s = s; body.innerHTML = s; } }; el.title_ = (t) => { head.textContent = t; }; return el;
}
/** 底部一排小卡片：[[名称, 初值], …]，返回 set(i, 值) */
export function cards(list) {
  const vs = list.map(([k]) => ({ k, v: h('div.v'), s: h('div.s') })); ctx.stage.overlay(h('div.mcards', { style: { gridTemplateColumns: `repeat(${list.length}, 1fr)` } }, vs.map((o) => h('div.mcard', null, h('div.k', null, o.k), o.v, o.s))));
  return (i, v, s = '') => { if (vs[i]._ !== v + s) { vs[i]._ = v + s; vs[i].v.textContent = v; vs[i].s.innerHTML = s; } };
}
/** 几行“名称 数值” */
export function rows(list) {
  const el = h('div.rows'), vs = list.map(([k, c]) => { const b = h('b'); el.append(h('div', c ? { style: { '--c': c } } : null, c ? h('i') : null, h('span', null, k), b)); return b; });
  el.put = (...v) => v.forEach((t, i) => { if (t !== undefined && vs[i].textContent !== String(t)) vs[i].textContent = t; }); return el;
}
export const corner = (t, low) => ctx.stage.overlay(h('div.stage-note', low ? null : { style: { top: '2.6rem', bottom: 'auto' } }, t));
/** 算式卡：几行“名称 算式”。put(内容) 立即写上，play(内容) 一行一行出现，每出现一行调用 each(第几行) */
export function formula(keys, { title, key = 'calc', hi = keys.length - 1 } = {}) {
  const { stage } = ctx, head = h('div.k', null, title || ''), rs = keys.map((k, i) => { const v = h('span'); return { v, el: h('div.line', { class: i === hi ? 'hi' : '' }, h('i', null, String(i + 1)), h('b', null, k), v) }; });
  const el = stage.overlay(h('div.calc', null, title === undefined ? null : head, rs.map((r) => r.el))), write = (list) => list.forEach(([k, t], i) => { if (rs[i].v.textContent !== t) rs[i].v.textContent = t; void k; }), upto = (n) => rs.forEach((r, i) => r.el.classList.toggle('wait', i >= n));
  el.title_ = (t) => { head.textContent = t; };
  el.put = (list) => { stage.tween(key, 0, () => {}); write(list); upto(9); };
  el.play = (list, each) => { let n = -1; write(list); upto(0); stage.tween(key, 1.3 * rs.length, (t) => { const k = Math.min(rs.length, Math.floor(t * rs.length + .25)); if (k !== n) { for (let i = Math.max(0, n); i < k; i++) if (each) each(i); n = k; upto(k); } }, { easing: (t) => t }); };
  return el;
}
/** 让地球上的一个点能用手指左右拖：get() 返回 { lat, lon }，move(经度) 在拖动时调用 */
export const dragLon = (get, move, start) => { const { stage } = ctx; stage.grab({ reach: 9, xy() { const L = get(); return L && L.visible ? L.xy : null; }, start, move(x, y) { const p = stage.pick(x, y); if (p) move(p.lon); } }); };
