// 岩石圈的物质循环：在剖面上走通每一条转化，再画成方框箭头图
import { begin, ctx, paperOnly, tag, say, h, timeline, TL, K, $, clamp } from '../common.js';
import { button, player, toggle } from '../../../shared/shell/ui.js';
import { TRIPS, TRIP, ACT, arrow3, chart, nodes4, edges8, PALE } from '../cycle.js';
import { debris } from '../debris.js';
import { dots } from '../block.js';
import { BOX } from '../sim.js';

const Z = BOX.z, V4 = { lat: 13, lon: -83, roll: 0, fit: 1.12, offX: 0, offY: 1 }, F4 = { fit: 1.22, offY: -6 };
const AT = { m: [-.62, -.685], i: [-.21, .02], s: [.60, -.30], t: [.22, -.545] };
const names = (on = () => true) => ['m', 'i', 's', 't'].map((k) => tag(K[k].name, [...AT[k], Z], { color: K[k].c, on: () => on(k) }));
/** 沿箭头往前走的光点 */
function runner() { const D = dots(14, { order: 30, depth: false }); return { put(a, t, c = [1, 1, .85]) { for (let i = 0; i < 14; i++) { const u = t - i * .012; if (t <= 0 || u < 0) { D.off(i); continue; } const p = a.at(u); D.put(i, p.x, p.y, p.z + .01, c, 30 * (1 - i / 16), 1 - i / 14, 1); } D.flush(); }, off() { for (let i = 0; i < 14; i++) D.off(i); D.flush(); } }; }
const line = (t) => `<span style="color:${ACT[t.act].c}"><b style="color:inherit">${ACT[t.act].n}</b>${t.act === 'outer' ? '' : `（${ACT[t.act].f}）`}</span><br>${t.say}`;

export default {
  title: '岩石圈的物质循环', question: '岩浆和三大类岩石不断转化，八条路一条一条走通',
  steps: [
    { title: '从岩浆出发，\n又回到岩浆', text: '<p>岩石不是一成不变的。内力和外力推动着物质在地表和地下之间循环。</p>', enter() {
      begin(V4, { bottom: TL, flat: { fit: 1.22, offY: -4 } }); const { block } = ctx, out = say(), loop = ['mi', 'is', 'st', 'tm'], D = debris({ n: 300, seed: 5, size: 10 }); block.world({ bur: .1 }); names();
      const A = loop.map((id) => arrow3(id)), R = runner(), dur = [5, 8, 5, 5];
      timeline(loop.map((id, i) => ({ name: ACT[TRIP[id].act].n, dur: dur[i], color: ACT[TRIP[id].act].c })), { on: (t, i, k) => { let t0 = 0; A.forEach((a, j) => { a.progress($(t0, t0 + dur[j] * .8, t)); t0 += dur[j]; }); const u = clamp(k / .8); if (u < 1) R.put(A[i], u); else R.off(); out.say(line(TRIP[loop[i]])); const e = t - 5; D.draw((n, q) => { const p = clamp((e - q.k * 3) / 4, 0, 1) + clamp((e - 4 - q.k * 3) / 2); return [p, e > 0 && p > 0 && p < 1.98 ? 1 : 0]; }); block.set({ bur: .1 + .4 * $(8, 13, t), lava: $(1.5, 4, t), lavaHot: 1 - $(4, 7, t) }); } });
      ctx.shell.controls(out);
    } },
    { title: '八条转化，\n一条一条走通', text: '<p>选从哪里出发，再选到哪里去。</p>', enter() {
      begin(V4, { flat: F4 }); const { block, stage } = ctx, out = say(); block.world({ bur: .3 }); names(); const R = runner(), A = {}; let cur = null, from = 'm', auto = true, wait = 0;
      const go = (id) => { cur = id; const t = TRIP[id]; if (t.a !== from) start(t.a); for (const k in A) { A[k].progress(1).alpha(k === id ? 1 : .28); } const a = A[id] || (A[id] = arrow3(id)); a.alpha(1); out.say(line(t)); bs.forEach((b) => b.classList.toggle('on', b.k === id)); wait = -1; stage.tween('go', 3, (u) => { a.progress(u); R.put(a, u); if (u >= 1) R.off(); }, { easing: (u) => u, done: () => { wait = 1.8; } }); };
      const list = h('div.trips'); let bs = []; const start = (k) => { from = k; fs.forEach((b) => b.classList.toggle('on', b.k === k)); bs = TRIPS.filter((t) => t.a === k).map((t) => { const b = button('', () => { stop(); go(t.id); }, { cls: 'tint' }); b.style.setProperty('--c', ACT[t.act].c); b.firstChild && b.firstChild.remove(); b.innerHTML = `<span><span class="arr">→</span>${K[t.b].name}：${ACT[t.act].n}</span>`; b.k = t.id; return b; }); list.replaceChildren(...bs); };
      const fs = ['m', 'i', 's', 't'].map((k) => { const b = button(K[k].name, () => { stop(); start(k); go(TRIPS.find((t) => t.a === k).id); }, { cls: 'tint' }); b.style.setProperty('--c', K[k].c); b.k = k; return b; });
      const stop = () => { auto = false; bt.put(false); }, next = () => go(TRIPS[(TRIPS.findIndex((t) => t.id === cur) + 1) % 8].id), bt = player('依次走一遍', true, (v) => { auto = v; if (v) next(); });
      stage.tick((dt) => { if (auto && wait > 0 && (wait -= dt) <= 0) next(); }); ctx.shell.controls(h('div.grid.four', null, fs), list, out, bt); start('m'); go('mi');
    } },
    { title: '画成方框和箭头，\n就是循环图', text: '<p>点图上的任何一条箭头，看它在剖面的哪里发生。</p>', enter() {
      begin({ ...V4, fit: .84, offY: 19, lat: 14 }, { sign: '', flat: { fit: .86, offY: 18 } }); const { block, stage } = ctx, out = say(); block.world({ bur: .3 }); names(); const R = runner(); let cur = null, arr = null, auto = true, wait = 0;
      const C = chart({ w: 1260, h: 435, cls: 'half', size: 32, nodes: nodes4(1260, 435, { bh: 80, bw: 210, mx: 200, my: 62 }), edges: edges8(), onEdge: (id) => { stop(); go(id); } });
      const go = (id) => { cur = id; const t = TRIP[id]; if (arr) arr.paths.forEach((p) => p.remove()); arr = arrow3(id, { width: 12, head: .07 }); C.lit([id], [t.a, t.b]); out.say(line(t)); wait = -1; stage.tween('go', 2.6, (u) => { arr.progress(u); R.put(arr, u); if (u >= 1) R.off(); }, { easing: (u) => u, done: () => { wait = 1.8; } }); };
      const stop = () => { auto = false; bt.put(false); }, next = () => go(TRIPS[(TRIPS.findIndex((t) => t.id === cur) + 1) % 8].id), bt = player('依次演示', true, (v) => { auto = v; if (v) next(); });
      stage.tick((dt) => { if (auto && wait > 0 && (wait -= dt) <= 0) next(); }); ctx.shell.controls(out, bt); go('mi');
    } },
    { title: '画得更细的\n循环图', text: '<p>不同的图画得详细程度不一样，表示的是同一个循环。打开开关，一样一样加上去。</p>', enter() {
      begin(undefined, { sign: '' }); const { block, shell, stage } = ctx, out = say('基本的画法：一个岩浆，三类岩石'); block.show(false); const s = { d: 0, sub: 0, self: 0 }, p = { d: 0, sub: 0 };
      const C = chart({ nodes: [], edges: [], size: 34, onEdge: (id) => { const e = C.edge(id); C.lit([id], [e.a, e.b]); out.say(e.say); }, onNode: () => { C.lit(null); } });
      const L = (a, b, t) => a + (b - a) * t;
      const build = () => {
        const n = nodes4(1260, 912, { bw: 250, bh: 110, mx: 210, my: 150 }); for (const q of n) { if (q.id === 'i') { q.h = L(110, 200, p.sub); q.w = L(250, 340, p.sub); q.y = L(150, 180, p.sub); if (p.sub > .6) q.subs = ['喷出岩', '侵入岩']; } if (q.id === 's') q.y = L(150, 190, p.d); }
        if (p.d > .02) n.push({ id: 'd', x: L(1050, 655, p.d), y: L(190, 140, p.d), w: 220 * Math.max(.3, p.d), h: 100, name: p.d > .6 ? '沉积物' : '', c: PALE.d });
        C.over = p.d > .5 ? `<text x="630" y="876" font-size="28" font-weight="600" text-anchor="middle" fill="${ACT.outer.ink}">蓝色箭头是外力作用：风化、侵蚀、搬运、沉积，以及固结成岩</text>` : ''; const T = (id, x) => ({ id, a: TRIP[id].a, b: TRIP[id].b, c: ACT[TRIP[id].act].ink, text: ACT[TRIP[id].act].n, say: line(TRIP[id]), ...x }), O = ACT.outer.ink, W = '风化、侵蚀、\n搬运、沉积'; let e = [T('mi', { off: 40, lt: .34 }), T('im', { off: 40, lt: .34 }), T('it', { lt: .28 }), T('sm', { lt: p.d > .5 ? .70 : .28 }), T('tm')];
        if (p.d < .5) e = [...e, T('is'), T('st', { off: 40, lt: .34 }), T('ts', { off: 40, lt: .34 })];
        else e = [...e, { id: 'id', a: 'i', b: 'd', c: O, text: '', say: '岩浆岩经过<b>风化、侵蚀、搬运、沉积</b>，成为松散的<b>沉积物</b>' }, { id: 'ds', a: 'd', b: 's', c: O, text: '固结', size: 28, say: '沉积物被<b>压实、固结</b>，变成沉积岩。沉积物指向的一定是沉积岩' }, T('st'), { id: 'td', a: 't', b: 'd', c: O, text: W, size: 28, lt: .36, say: '变质岩抬升到地表，经过<b>风化、侵蚀、搬运、沉积</b>，成为沉积物' }, { id: 'sd', a: 's', b: 'd', c: O, text: '', bend: 120, say: '沉积岩抬升到地表，也会被<b>风化、侵蚀、搬运</b>，再次成为沉积物' }];
        if (s.self) e.push({ id: 'tt', a: 't', b: 't', side: 1, c: ACT.meta.ink, text: '', say: '变质岩的温度、压力再升高，会<b>再次变质</b>，成为另一种变质岩' }); C.nodes = n; C.edges = e; C.lit(null); };
      const calm = () => stage.tween('calm', .1, () => {}, { delay: 3.5, done: () => C.lit(null) });
      const set = (k, v, t) => { s[k] = v ? 1 : 0; out.say(v ? t : '同一个循环，画得简单一些'); if (k === 'self') { build(); if (v) C.lit(['tt'], ['t']); calm(); return; } const a = p[k]; stage.tween(k, .9, (u) => { p[k] = a + (s[k] - a) * u; build(); }, { done: () => { if (v && k === 'd') C.lit(['id', 'td', 'sd', 'ds'], ['d']); if (v && k === 'sub') C.lit(['mi'], ['i', 'm']); calm(); } }); };
      shell.controls(toggle('加上“沉积物”', false, (v) => set('d', v, '先成为松散的<b>沉积物</b>，再<b>固结</b>成沉积岩')), toggle('分开喷出岩和侵入岩', false, (v) => set('sub', v, '岩浆岩分成<b>喷出岩</b>和<b>侵入岩</b>')), toggle('变质岩再次变质', false, (v) => set('self', v, '变质岩可以<b>再次变质</b>')), out); build(); return paperOnly();
    } },
  ],
};
