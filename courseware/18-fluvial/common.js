// 《河流地貌》各场景共用：画面开场、时间轴、标注、箭头、剖面小图、影像。
import { h, button, slider, ICON } from '../../shared/shell/ui.js';
import { createTerrainView } from '../../shared/terrain/view.js';
import { createBlock } from './block.js';
import { layers } from './film.js';
import { clamp, lerp } from './core.js';

export const ctx = {}; // { shell, view, block, L }，prepare() 里填
export const SIGN = '示意图，未按真实比例';
export { h, button, ICON, clamp, lerp };
/** 三维画面整个课件只建一次，由用得到的场景调用 */
export function prepare() { if (ctx.view) return; ctx.view = createTerrainView(ctx.shell); ctx.block = createBlock(ctx.view); ctx.L = layers(); }
export const svg = (w, hh, body, cls = '') => `<svg viewBox="0 0 ${w} ${hh}" class="${cls}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

/** 每一步开头调用：用地块画面，设镜头、留白和注脚 */
export function begin(cam, { theme = 'green', over, sign = SIGN, inset = {}, dur = 1.1, trees, floor = 0 } = {}) {
  const { view, block } = ctx; view.show(true); block.show(true); block.reset(); block.u.uFloor.value = floor; block.theme(theme, over); if (trees) block.trees(trees); ctx.inset = inset; view.setInset(inset); view.home({ fov: 24, ...cam }, dur); view.tick(() => {}); // 水一直在流，每帧都要画
  Object.assign(view.rig, { min: .6, max: 3.2, elMin: 12 }); if (sign) note(sign);
}
/** 离开三维画面，改用平面的影像 */
export function offStage() { ctx.view.show(false); }
export const overlay = (el) => ctx.view.overlay(el);
export const note = (t) => overlay(h('div.stage-note.fl-note', { html: t }));
export const own = (o) => ctx.view.own(o);
/** 标注：x、y 是图上位置，e 是高度（省略则贴地） */
export const tag = (text, x, y, o = {}) => ctx.view.label({ text, x, y, cls: o.color ? 'tag up lit' : 'tag up', through: true, ...o });
const AR = (c) => `<svg viewBox="0 0 120 64"><path d="M4 22h66V4l46 28-46 28V42H4z" fill="${c}" stroke="#10182a" stroke-width="4" stroke-linejoin="round"/></svg>`;
/** 带字的大箭头，deg 是屏幕上的方向（0 向右，90 向下） */
export const arrow = (text, x, y, deg, o = {}) => ctx.view.label({ html: `<i style="transform:rotate(${deg}deg)">${AR(o.color || '#ff7a5c')}</i>${text ? `<b>${text}</b>` : ''}`, x, y, cls: `arrow${o.cls ? ' ' + o.cls : ''}`, through: true, e: o.e, dy: o.dy, shown: o.shown });
/** 图上两点在屏幕上的方向，用来让箭头跟着镜头转 */
export function aim(label, a, b) { const { view } = ctx, v = new view.THREE.Vector3(), i = label.el.querySelector('i'); view.onFrame(() => { const p = view.project(view.world(a[0], a[1], a[2], v)), q = view.project(view.world(b[0], b[1], b[2], v)); i.style.transform = `rotate(${Math.atan2(q.y - p.y, q.x - p.x) * 57.2958}deg)`; }); return label; }

/** 右上角的小图。draw(svg) 换内容 */
export function panel(title, { w = 52, top = 3, right = 3, cls = '' } = {}) { const body = h('div.fl-body'), t = h('div.fl-title', null, title), el = h('div.fl-panel', { class: cls, style: { width: `${w}rem`, top: `${top}rem`, right: `${right}rem` } }, title !== null && t, body); overlay(el); return { el, body, draw(s) { body.innerHTML = s; }, title(s) { t.textContent = s; }, show(v) { el.classList.toggle('off', !v); } }; }

/** 时间轴：播放、倒退、拖动。segs：[{ name, to }]，to 是这一段结束的时间 */
export function timeline(segs, { from = 0, to, on, t = from, speed = 1, ends = ['更早', '更晚'], label = '时间' } = {}) {
  const { view } = ctx; to = to === undefined ? segs[segs.length - 1].to : to; const pc = (v) => (v - from) / (to - from) * 100, thumb = h('div.tl-thumb'), fill = h('div.tl-fill'); let a = from, closed = false, wait = 0, cost = 0;
  const boxes = segs.map((s) => { const b = h('div.tl-seg', { style: { left: `${pc(a)}%`, width: `${pc(s.to) - pc(a)}%` } }, h('span', null, s.name)); b.a = a; b.b = a = s.to; return b; });
  const track = h('div.tl-track', null, fill, boxes, thumb), bPlay = button('', () => (o.dir > 0 ? o.pause() : o.play()), { kind: 'primary', icon: 'play', cls: 'tl-play' }), bBack = button('倒退', () => (o.dir < 0 ? o.pause() : o.play(-1)), { cls: 'tl-back' });
  const el = h('div.tl', null, bPlay, bBack, h('div.tl-main', null, h('div.tl-ends', null, h('span', null, `← ${ends[0]}`), h('b', null, label), h('span', null, `${ends[1]} →`)), track));
  const face = () => { bPlay.set('', o.dir > 0 ? 'pause' : 'play'); bBack.classList.toggle('on', o.dir < 0); };
  const o = {
    el, dir: 0, t, boxes,
    set(v) { o.t = clamp(v, from, to); const p = pc(o.t); thumb.style.left = fill.style.width = `${p}%`; boxes.forEach((b, i) => b.classList.toggle('on', o.t >= b.a && (o.t < b.b || i === boxes.length - 1))); on(o.t); return o; },
    play(d = 1, stop) { if (d > 0 && o.t >= to - 1e-6) o.set(from); if (d < 0 && o.t <= from + 1e-6) o.set(to); o.dir = d; o.stop = stop; face(); return o; },
    pause() { o.dir = 0; face(); return o; },
  };
  let id = null; const move = (e) => { const r = track.getBoundingClientRect(); o.set(from + (e.clientX - r.left) / r.width * (to - from)); }, up = (e) => { if (e.pointerId === id) id = null; };
  track.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; track.setPointerCapture(id); o.pause(); move(e); }); track.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); }); track.addEventListener('pointerup', up); track.addEventListener('pointercancel', up);
  view.tick((dt) => { if (!o.dir || closed) return; const s = o.stop === undefined ? (o.dir > 0 ? to : from) : o.stop; wait += dt; if (wait < cost * 1.6) return; let v = o.t + o.dir * wait * speed; wait = 0; if ((v - s) * o.dir >= 0) { v = s; o.dir = 0; face(); } const c = performance.now(); o.set(v); cost = lerp(cost, (performance.now() - c) / 1000, .3); if (!o.dir && o.ended) o.ended(); }); // 慢的电脑上少算几次，走的时间不变
  o.close = () => { closed = true; el.remove(); }; overlay(el); ctx.shell.stageUi.classList.add('has-tl'); own({ remove: () => ctx.shell.stageUi.classList.remove('has-tl') }); view.setInset({ ...ctx.inset, bottom: 26.5 }); face(); ctx.tl = o; o.set(t); return o;
}
/** 动画：sec 秒内把 0–1 交给 f */
export const animate = (sec, f, done, key) => ctx.view.tween(key || null, sec, f, { done });

/** 三条横杠，比较强弱：rows [[名字, 颜色]]，set([0–1, …]) */
export function bars(title, rows, o) { const p = panel(title, o), B = rows.map(([n, c]) => { const f = h('i', { style: { background: c } }); p.body.append(h('div.fl-bar', null, h('span', null, n), h('div', null, f))); return f; }); p.set = (v) => v.forEach((x, i) => { B[i].style.width = `${clamp(x, .02, 1) * 100}%`; }); return p; }

/** 满屏的影像，一张张切换。list：[{ year, url }]；km 影像边长；bar 比例尺的千米数 */
export function photo(list, { km, bar, credit }) {
  ctx.view.show(false); const ims = list.map((p, i) => h('img', { src: p.url, alt: '', draggable: false, style: { opacity: i ? 0 : 1 } })), year = h('div.year'), ov = h('div.ov'), face = h('div.face', null, ims, ov, year, h('div.scale', { style: { '--w': `${bar / km * 91}rem` } }, `${bar} 千米`)), el = h('div.imgs', null, face), fit = () => { const s = Math.min(el.clientHeight, el.clientWidth); face.style.width = face.style.height = `${s}px`; };
  overlay(el); own({ remove: ctx.shell.on('layout', fit) }); fit(); if (credit) face.append(h('div.credit2', null, credit)); let cur = -1;
  const o = { el, ov, n: list.length, get i() { return cur; }, set(i) { i = clamp(Math.round(i), 0, list.length - 1); if (i === cur) return o; cur = i; ims.forEach((m, k) => { m.style.opacity = k <= i ? 1 : 0; }); year.textContent = `${list[i].year} 年`; if (o.on) o.on(i); return o; } }; return o.set(0);
}
/** 影像的年份滑块和播放键 */
export function years(ph, list, { first = 0, label = '拍摄年份', on, wait = 1100 } = {}) {
  let id = 0; const stop = () => { clearInterval(id); id = 0; b.set('播放', 'play'); }, b = button('播放', () => { if (id) { stop(); return; } if (ph.i >= list.length - 1) go(0); b.set('暂停', 'pause'); id = setInterval(() => { go(ph.i + 1); if (ph.i >= list.length - 1) stop(); }, wait); }, { kind: 'primary', icon: 'play' });
  const s = slider({ label, min: 0, max: list.length - 1, step: 1, value: first, format: (v) => `${list[Math.round(v)].year} 年`, onInput: (v) => { stop(); ph.set(v); if (on) on(ph.i); } }), go = (i) => { ph.set(i); s.set(i); if (on) on(ph.i); }; own({ remove: () => clearInterval(id) }); go(first); return { slider: s, button: b, play: () => { if (!id) b.click(); }, go };
}

/** 一排单选按钮，用来在几种演示之间切换。items：[{ name, ... }]，on(item, i) */
export function picks(items, on, { cols = 1, first = 0 } = {}) { const g = h(`div.grid.c${cols}`), B = items.map((it, i) => button(it.name, () => go(i), { cls: 'pick' })), go = (i) => { B.forEach((b, k) => b.classList.toggle('on', k === i)); on(items[i], i); }; g.append(...B); g.go = go; if (first !== null) go(first); return g; }
/** 讲解文字框，放在左栏控件里 */
export const say = (t = '') => { const el = h('div.say', { html: t }); el.set = (s) => { el.innerHTML = s; }; return el; };
