// 《地质构造与河流阶地》各场景共用：画面开场、时间轴、岩层标签、图例、镜头。
import { h, button, ICON } from '../../shared/shell/ui.js';
import { BOX, clamp, lerp } from './model.js';
import { ageColor, NUM, ROCKS, KIND, inkOn, MAGMA, ALLU } from './palette.js';

export const ctx = {}; // { shell, stage, block }，index.js 里填
export const SIGN = '示意图，未按真实比例';
const FRONT = -90;
/** 默认镜头：正面略偏，稍微俯视 */
export const VIEW = { lat: 18, lon: -76, roll: 0, fit: 1.14, offX: 0, offY: 1 };
export const VALLEY_VIEW = { lat: 25, lon: -77, roll: 0, fit: 1.12, offX: 0, offY: 1 };
const flatView = () => { const p = ctx.block.planOn; return { lat: 0, lon: FRONT, roll: 0, fit: p ? 1.02 : 1.22, offX: 0, offY: p ? 14.5 : ctx.tlOn ? -4 : -1 }; };

/** 每一步开头调用：设镜头和注脚 */
export function begin(view = VIEW, { dur = 1, sign = SIGN, tl = false } = {}) {
  const { stage } = ctx; ctx.home = view; ctx.tl = null; ctx.tlOn = tl; ctx.shell.stageUi.classList.toggle('has-tl', tl); stage.setInset({ bottom: 10.8 + (tl ? 16.5 : 0) });
  Object.assign(stage.rig, { wide: 1.9, latMin: 2, latMax: 88, min: .7, max: 2.4 });
  stage.tick((dt) => { ctx.block.u.uT.value += dt; const r = stage.rig; if (!ctx.shell.flat && r.lon !== clamp(r.lon, FRONT - 78, FRONT + 78)) { r.lon = clamp(r.lon, FRONT - 78, FRONT + 78); r.vx = 0; } });
  look(dur); if (sign) note(sign); ctx.block.resize();
}
/** 按立体或平面摆镜头 */
export function look(dur = 1) { const { stage, shell } = ctx, f = shell.flat; ctx.block.flat(f); shell.labelLayer.classList.toggle('ink', f); document.getElementById('app').classList.toggle('flat-on', f); stage.rig.drag = !f; stage.home(f ? flatView() : ctx.home, f ? 0 : dur); stage.touch(); }
/** 换一个立体镜头 */
export const cam = (v, dur = 1.2) => { ctx.home = { ...ctx.home, ...v }; if (!ctx.shell.flat) ctx.stage.home(ctx.home, dur); };
export const note = (t) => ctx.stage.overlay(h('div.stage-note.top', { html: t }));
export const overlay = (el) => ctx.stage.overlay(el);

/**
 * 时间轴：一格一件事，可以播放、倒放、暂停、拖动。segs：[{ name, dur, color }]
 * hidden：先不写名字（逐条找依据时用），调用 .open() 再写出来
 */
export function timeline(segs, { total, end, hidden = false, on, t = 0, speed = 1, label = '地质历史' } = {}) {
  const { stage, block } = ctx; total = total || block.model.total; end = end || total;
  const thumb = h('div.tl-thumb'), fill = h('div.tl-fill'), boxes = []; let x = 0;
  for (const s of segs) { const b = h('div.tl-seg', { style: { left: `${x / end * 100}%`, width: `${s.dur / end * 100}%`, '--c': s.color || '#6f86ab', '--tc': inkOn(s.color || '#6f86ab') } }, h('span', null, hidden ? '？' : s.name)); b.t0 = x; x += s.dur; b.t1 = x; boxes.push(b); }
  const track = h('div.tl-track', null, boxes, fill, thumb), bPlay = button('', () => (o.dir > 0 ? o.pause() : o.play()), { kind: 'primary', icon: 'play', cls: 'tl-play' }), bBack = button('倒放', () => (o.dir < 0 ? o.pause() : o.play(-1)), { cls: 'tl-back' });
  const el = h('div.tl', null, bPlay, bBack, h('div.tl-main', null, h('div.tl-ends', null, h('span', null, `← 更早`), h('b', null, label), h('span', null, '更晚 →')), track));
  const o = {
    el, dir: 0, t, boxes, total,
    set(v, quiet) { o.t = clamp(v, 0, total); const p = Math.min(1, o.t / end) * 100; thumb.style.left = fill.style.width = `${p}%`; boxes.forEach((b) => b.classList.toggle('on', o.t > b.t0 + .02)); if (!quiet) block.set(o.t); if (on) on(o.t); return o; },
    play(d = 1, to) { if (d > 0 && o.t >= total - .02) o.set(0); if (d < 0 && o.t <= .02) o.set(total); o.dir = d; o.to = to; face(); return o; },
    pause() { o.dir = 0; face(); return o; },
    open() { boxes.forEach((b, i) => { b.firstChild.textContent = segs[i].name; b.classList.add('open'); }); },
  };
  const face = () => { bPlay.set('', o.dir > 0 ? 'pause' : 'play'); bBack.classList.toggle('on', o.dir < 0); };
  let id = null; const at = (e) => { const r = track.getBoundingClientRect(); o.set((e.clientX - r.left) / r.width * end); };
  track.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; track.setPointerCapture(id); o.pause(); at(e); });
  track.addEventListener('pointermove', (e) => { if (e.pointerId === id) at(e); }); const up = (e) => { if (e.pointerId === id) id = null; }; track.addEventListener('pointerup', up); track.addEventListener('pointercancel', up);
  stage.tick((dt) => { if (!o.dir || closed) return; const stop = o.to === undefined ? (o.dir > 0 ? total : 0) : o.to; let v = o.t + o.dir * dt * speed; if ((v - stop) * o.dir >= 0) { v = stop; o.dir = 0; face(); } o.set(v); });
  o.close = () => { o.pause(); closed = true; el.remove(); }; let closed = false;
  overlay(el); ctx.tlOn = true; ctx.shell.stageUi.classList.add('has-tl'); stage.setInset({ bottom: 10.8 + 16.5 }); ctx.block.resize(); ctx.tl = o; o.set(t); return o;
}
/** 由一段历史的事件生成时间轴的格子；同时发生的并成一格 */
export const segsOf = (H) => H.events.filter((e) => !e.with).map((e) => ({ name: e.name, dur: e.dur, color: KIND[e.kind] }));

/** 剖面上每一层的编号标签，跟着岩层走。x：−1 到 1 的位置，层薄时可以给函数 x(k)，把相邻两层的编号左右错开。text(k) 返回文字，空串不显示 */
export function layerTags({ x = .9, text = (k) => NUM[k], cls = 'num', min = .035 } = {}) {
  const { stage, block } = ctx, n = block.model.layers.length, L = []; let vis = true;
  for (let k = 0; k < n; k++) { const c = block.model.layers[k], col = ageColor(c.age === undefined ? k : c.age, block.model.ages || n), l = stage.label({ text: '', cls, place: true, shown: false, at: (v) => v.set(l.px || 0, l.py || 0, BOX.z + .01) }); l.color_(col, inkOn(col)); L.push(l); }
  const sync = () => { const H = block.model, at = {}, B = (X) => at[X] || (at[X] = H.bands(X)); L.forEach((l, k) => { const X = (typeof x === 'function' ? x(k) : x) * H.w, b = B(X); let best = null; for (const q of b) if (q.k === k && (!best || q.y1 - q.y0 > best.y1 - best.y0)) best = q; const s = text(k), on = vis && best && best.y1 - best.y0 > min && s; if (on) { l.px = X; l.py = (best.y0 + best.y1) / 2; l.set(s); } l.show(!!on); }); };
  const off = block.onSet(sync); stage.own({ remove: off }); return { sync, show(v) { vis = v; sync(); }, labels: L, remove() { off(); L.forEach((l) => l.remove()); } };
}
/** 图例：颜色越深越老 */
export function legend(H = ctx.block.model, { title = '颜色越深越老', magma = false } = {}) {
  const n = H.ages || H.layers.length, el = h('div.ages', null, h('span', null, '老'), h('div.ages-bar', null, Array.from({ length: n }, (_, i) => h('i', { style: { background: ageColor(i, n) } }))), h('span', null, '新'), h('b', null, title), magma && h('em', null, h('i', { style: { background: MAGMA[0] } }), '岩浆岩'));
  lithKey(); return overlay(el);
}
/** 平面图的岩性图例，花纹和 glsl.js 里平面图的画法一致。type 同 lith()：0 砾岩 1 砂岩 2 页岩 3 石灰岩 4 泥岩 9 岩浆岩 */
const row = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join(''), LITH = {
  0: row(2, (j) => row(4, (i) => `<ellipse cx="${8 + i * 16 + j * 8}" cy="${10 + j * 14}" rx="4.6" ry="4.2"/>`)),
  1: row(4, (j) => row(8, (i) => `<circle cx="${4 + i * 9 + (j % 2) * 4.5}" cy="${5 + j * 8}" r="1.5" fill="#1c2b40" stroke="none"/>`)),
  2: row(6, (j) => `<path d="M0 ${4 + j * 5.2}H64"/>`),
  3: `<path d="M0 8.5H64M0 17H64M0 25.5H64"/>` + row(4, (j) => row(3, (i) => `<path d="M${11 + i * 22 + (j % 2) * 11} ${j * 8.5}v8.5"/>`)),
  4: row(4, (j) => row(4, (i) => `<path d="M${i * 20 - 4 + (j % 2) * 10} ${5 + j * 8}h12"/>`)),
  9: row(2, (j) => row(4, (i) => `<path d="M${8 + i * 16 + j * 8 - 5} ${10 + j * 14}h10m-5 -5v10"/>`)),
};
export function lithKey(types = [0, 1, 2, 3, 4, 9]) {
  return overlay(h('div.liths', null, types.map((t) => h('span', null, h('i', { html: `<svg viewBox="0 0 64 34"><g fill="none" stroke="#1c2b40" stroke-width="1.6">${LITH[t]}</g></svg>` }), t === 9 ? '岩浆岩' : ROCKS[t]))));
}
export const rockName = (H, k) => ROCKS[H.layers[k].rock];
/** 挤压、拉张的大箭头 */
const ARROW = (c, left) => `<svg viewBox="0 0 170 70"><path d="${left ? 'M165 24H62V6L6 35l56 29V46h103z' : 'M5 24h103V6l56 29-56 29V46H5z'}" fill="${c}" stroke="#10182a" stroke-width="4" stroke-linejoin="round"/></svg>`;
export function forces(text, pull, y = -.44, dx = .24) {
  const { stage, block } = ctx, L = [-1, 1].map((k) => stage.label({ html: `<b>${text}</b>${ARROW(pull ? '#5ccbff' : '#ff8a5c', pull ? k < 0 : k > 0)}`, cls: 'push', at: (v) => v.set(k * (block.u.uHalf.value - dx), y, BOX.z + .02) }));
  return { show: (v) => L.forEach((l) => l.show(v)) };
}
/** 跟着时间走的标注：at(H) 返回 [x, y, z]，on(H) 决定显示 */
export function tag(text, at, on = () => true, { color, cls = 'part' } = {}) {
  const { stage, block } = ctx; let vis = true, p = [0, 0, 0]; const l = stage.label({ text, cls, color, place: true, shown: false, at: (v) => v.set(...p) }), sync = () => { const H = block.model, s = vis && on(H); if (s) p = at(H); l.show(!!s); };
  const off = block.onSet(sync); stage.own({ remove: off }); l.vis = (v) => { vis = v; sync(); }; l.sync = sync; return l;
}
export const verdict = (t = '') => { const el = h('div.verdict', null, t); el.say = (s, k = '') => { el.className = 'verdict ' + k; el.innerHTML = s; }; return el; };
export { h, ICON, lerp };

/** 点岩层看讲解。box：显示文字的方框；back()：几秒后写回原来的话 */
export const layerSay = (H, k) => `第${CN[k]}层，${rockName(H, k)}。${k === 0 ? '它在最下面，最老。' : k === H.layers.length - 1 ? '它在最上面，最新。' : '比下面的新，比上面的老。'}`;
export function tapLayers(box, back) {
  const { stage, block } = ctx; let wait = 0; stage.tick((dt) => { if (wait > 0 && (wait -= dt) <= 0) back(); });
  stage.onTap((_, x, y) => { const p = block.pick(x, y); if (!p || !p.rock || p.rock.k === undefined) return; wait = 3.2; block.light(p.rock.k, 2.6); box.say(layerSay(block.model, p.rock.k)); }); return { get busy() { return wait > 0; }, stop() { wait = 0; } };
}
/** 一组画面逐幅看：上一幅、下一幅。show(i) 摆出第 i 幅 */
export function browse(n, show) {
  let i = 0; const go = (d) => { i = (i + d + n) % n; show(i); }, prev = button('上一幅', () => go(-1)), next = button('下一幅', () => go(1));
  return { prev, next, start: () => go(0), get i() { return i; } };
}
/** 在剖面上描出一件事留下的痕迹：沉积和褶皱亮岩层，断层和侵蚀描线，岩浆岩提亮。按画面当前的时间描；now：马上描好，不要描线的动画（拖时间轴时用） */
export function marker() {
  const { stage, block } = ctx, L = Array.from({ length: 5 }, () => { const l = stage.worldLine([0, 0, 0, 0, 0, 1], { color: '#ffffff', width: 9, order: 8 }); l.obj.visible = false; return l; });
  let quick = false, gen = 0; const hide = () => { gen++; L.forEach((l) => { l.obj.visible = false; }); block.light(null); block.glow(null); };
  const draw = (segs, color) => segs.filter((s) => s.length >= 6).slice(0, L.length).forEach((s, i) => { L[i].setPoints(s); L[i].obj.material.color.set(color); L[i].obj.visible = true; const g = gen; L[i].progress(quick ? 1 : 0); if (!quick) stage.tween(null, .9, (t) => { if (g === gen) L[i].progress(t); }); }); // gen：换了一条以后，上一条没放完的动画不再起作用
  /** 沿一串点走，不满足条件的地方断开 */
  const split = (pts) => { const out = [[]]; for (const p of pts) { if (p) out[out.length - 1].push(p[0], p[1], Z); else if (out[out.length - 1].length) out.push([]); } return out; }, Z = BOX.z + .006;
  return { hide, show(i, now = false) {
    quick = now; hide(); const H = block.model, E = H.events, e = E[i], C = KIND[e.kind], later = E.slice(i + 1).filter((q) => q.s > 0), free = (x, y) => !later.some((q) => (q.kind === 5 || q.kind === 6) && H.inside(q, x, y, BOX.z) < 0);
    if (e.kind === 1) block.light(Array.from({ length: e.last - e.first + 1 }, (_, k) => e.first + k));
    else if (e.kind === 2) { const N = 90, xs = Array.from({ length: N + 1 }, (_, j) => lerp(-H.w, H.w, j / N) * .995), B = xs.map((x) => H.bands(x)); draw([0, 1].reduce((a, k) => a.concat(split(xs.map((x, j) => { const b = B[j], n = b.findIndex((q) => q.k === k); return n >= 0 && b[n + 1] && b[n + 1].k === k + 1 ? [x, b[n].y1] : null; }))), []), C); block.light([0, 1, 2, 3]); }
    else if (e.kind === 3) draw(split(Array.from({ length: 91 }, (_, j) => { const y = lerp(BOX.y, .5, j / 90), x = e.px + e.sl * BOX.z + e.m * y; return y < H.height(x) && later.every((q) => q.kind !== 4 || y < H.E(q, x, BOX.z)) && free(x, y) ? [x, y] : null; })), C);
    else if (e.kind === 4) draw(split(Array.from({ length: 121 }, (_, j) => { const x = lerp(-H.w, H.w, j / 120), g = H.height(x), y = e.s < 1 ? g : Math.min(H.E(e, x, BOX.z), g); return free(x, y) ? [x, y] : null; })), C);
    else if (e.kind === 5 || e.kind === 6) block.glow(e.tone);
  } };
}
/** 点在标签上，等于点它标的东西：建标签时把 hit 写到 l.el.hit，这里取回来；没点到标签返回 undefined */
export function labelAt(px, py) {
  for (const el of document.querySelectorAll('.label:not(.hide)')) { if (el.hit === undefined) continue; const r = el.firstChild.getBoundingClientRect(); if (px > r.left - 8 && px < r.right + 8 && py > r.top - 8 && py < r.bottom + 8) return el.hit; }
}
/** 剖面上点到的是哪一件事留下的，返回事件下标，没有就是 -1 */
export function eventAt(px, py) {
  const g = labelAt(px, py); if (g !== undefined) return g;
  const { block } = ctx, H = block.model, p = block.pick(px, py); if (!p || !p.rock) return -1; if (p.rock.ig !== undefined) return p.rock.ig;
  for (let i = H.n; i >= 0; i--) { const e = H.events[i]; if (e.s <= 0) continue; if (e.kind === 4 && Math.abs(p.y - H.E(e, p.x, p.z)) < .03) return i; if (e.kind === 3 && Math.abs(p.x - e.px - e.sl * p.z - e.m * p.y) < .05 && H.events.slice(i + 1).every((q) => q.kind !== 4 || q.s <= 0 || p.y < H.E(q, p.x, p.z) + .02)) return i; }
  return H.events.findIndex((e) => e.kind === 1 && p.rock.k >= e.first && p.rock.k <= e.last);
}

// ---------- 河谷 ----------
export const CN = '一二三四五六七';
export const segsOfValley = (V) => V.phases.map((p) => ({ name: V.phases.length > 7 ? p.name.replace('地壳', '') : p.name, dur: p.dur, color: p.type === 'stable' ? '#7fb8e6' : '#ff8a5c' }));
/** 阶地标签。text(T) 返回文字，T.no 从低到高 1、2、3；both: 两侧都标 */
export function terraceTags({ text = (T) => `${CN[T.no - 1]}级阶地`, flood = '河漫滩', both = false } = {}) {
  const { stage, block } = ctx, L = []; let vis = true; const get = (i) => L[i] || (L[i] = stage.label({ text: '', cls: 'num terr up', place: true, shown: false, at: (v) => v.set(L[i] ? L[i].px || 0 : 0, L[i] ? L[i].py || 0 : 0, BOX.z) }));
  const sync = () => {
    const V = block.model; let n = 0; const put = (x, t, c, hit) => { const l = get(n++); l.el.hit = hit; l.px = x; l.py = V.height(x) + .012; l.set(t); l.color_(c, inkOn(c)); l.show(vis && !!t); }, ax = V.axis(BOX.z);
    if (V.terraces) { for (const T of V.terraces()) { const S = T.spots.slice().sort((a, b) => (b.d1 - b.d0) - (a.d1 - a.d0)); for (const s of both ? S : S.slice(0, 1)) put(ax + (s.side ? 1 : -1) * (s.d0 * .42 + s.d1 * .58), text(T), ALLU[Math.min(T.floor, ALLU.length - 1)], T); } const f = V.flood(); const busy = V.now && V.now.type === 'stable' && V.now.s < .995 && V.phases.length; if (f && flood && !busy && Math.min(...f.w) > .13) { const c = V.channel(BOX.z), x = c > ax ? ax - f.w[0] * .6 : ax + f.w[1] * .6; put(x, typeof flood === 'function' ? flood() : flood, '#dfe9f4', 'flood'); } }
    for (; n < L.length; n++) L[n].show(false);
  };
  const off = block.onSet(sync); stage.own({ remove: off }); return { sync, show(v) { vis = v; sync(); }, remove() { off(); L.forEach((l) => l.remove()); L.length = 0; } };
}
/** 点河谷看讲解：say('flood') 河漫滩，say(T) 某一级阶地 */
export function tapTerrace(say) {
  const { stage, block } = ctx; stage.onTap((_, x, y) => { const g = labelAt(x, y); if (g) { say(g); return; } const V = block.model, p = block.pick(x, y); if (!p) return; const dx = p.x - V.axis(p.z), s = dx < 0 ? 0 : 1, d = Math.abs(dx), f = V.flood(); if (f && d < f.w[s] + .02) { say('flood'); return; } // 点在两级之间的陡坡上，算最近的一级
    let T = null, m = 9; for (const q of V.terraces()) for (const a of q.spots) { const k = a.side === s ? Math.max(a.d0 - d, d - a.d1, 0) : 9; if (k < m) { m = k; T = q; } } const out = Math.max(...V.terraces().flatMap((q) => q.spots.filter((a) => a.side === s).map((a) => a.d1)), 0); if (T && d < out + .03) say(T); });
}
const VERT_ARROW = (c, up) => `<svg viewBox="0 0 60 80"><path d="${up ? 'M30 4L56 36H42V76H18V36H4z' : 'M30 76L56 44H42V4H18V44H4z'}" fill="${c}" stroke="#10182a" stroke-width="4" stroke-linejoin="round"/></svg>`;
const SIDE_ARROW = (c) => `<svg viewBox="0 0 150 60" style="width:15rem;height:6rem"><path d="M4 30L36 6V20H114V6L146 30L114 54V40H36V54z" fill="${c}" stroke="#10182a" stroke-width="4" stroke-linejoin="round"/></svg>`;
/** 跟着时间出现的受力和河流作用：抬升、下切、向两侧侵蚀 */
export function valleyArrows() {
  const { stage, block } = ctx, pos = [0, 0], active = () => { const V = block.model, p = V.now; return p && V.t < p.t1 && p.s > .03 ? p.type : null; };
  const lifts = [-.95, .95].map((x) => stage.label({ html: `${VERT_ARROW('#ff8a5c', true)}<b>地壳抬升</b>`, cls: 'lift', place: true, shown: false, at: (v) => v.set(x, BOX.y + .16, BOX.z + .02) }));
  const cut = stage.label({ html: `<b>向下侵蚀</b>${VERT_ARROW('#5ccbff', false)}`, cls: 'lift', place: true, shown: false, at: (v) => v.set(pos[0], pos[1] + .13, BOX.z) }), side = stage.label({ html: `<b>向两侧侵蚀、堆积</b>${SIDE_ARROW('#5ccbff')}`, cls: 'lift', place: true, shown: false, at: (v) => v.set(pos[0], pos[1] + .15, BOX.z) });
  const off = block.onSet(() => { const a = active(), V = block.model; pos[0] = a === 'stable' ? V.axis(BOX.z) : V.channel(BOX.z); pos[1] = -.18; lifts.forEach((l) => l.show(a === 'uplift')); cut.show(a === 'uplift'); side.show(a === 'stable'); }); stage.own({ remove: off });
  return { remove() { off(); [...lifts, cut, side].forEach((l) => l.remove()); } };
}
/** 图例：冲积物颜色越深，形成越早 */
export const allu = () => lithKey([1, 2, 3]) && overlay(h('div.ages', null, h('span', null, '早'), h('div.ages-bar', null, ALLU.slice(0, 4).map((c) => h('i', { style: { background: c } }))), h('span', null, '晚'), h('b', null, '河流冲积物')));
