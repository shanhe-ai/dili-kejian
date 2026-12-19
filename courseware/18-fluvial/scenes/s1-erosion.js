import { slider, grid } from '../../../shared/shell/ui.js';
import { ctx, begin, panel, arrow, animate, h, button, lerp, picks, say } from '../common.js';
import { gorge, gorgeAxis, sectionOf } from '../model.js';
import { page, T, P, go, ground, sectionSvg, lines, INK2, WATER_L } from '../draw.js';
import { at } from '../core.js';

const VIEW = { az: 52, el: 34, fit: .94, ty: .16, offX: 1, offY: 1 }, START = { len: .12, deep: .25, wide: .04 }, NAME = { len: '溯源侵蚀', deep: '下蚀', wide: '侧蚀' }, HOW = { len: '向源头侵蚀，河谷变长', deep: '向下侵蚀，河谷变深', wide: '向两岸侵蚀，河谷变宽' };
const S = { v: { ...START }, g: null, watch: [] };
function set(v, quiet) { S.v = { ...S.v, ...v }; S.g = gorge(ctx.L, S.v); ctx.block.set(ctx.L); if (!quiet) S.watch.forEach((f) => f()); }
function open(v, cam) { S.watch = []; begin({ ...VIEW, ...cam }, { trees: { density: .55, size: .024 } }); set(v); }
/** 谷口的横剖面小图，虚线是开始时的样子 */
function section() { const p = panel('谷口的横剖面', { w: 46 }); let first = null; const d = () => { const s = sectionOf(ctx.L.h, 1.9); first = first || s; p.draw(sectionSvg(s, { w: 440, h: 220, y0: .04, y1: .48, old: [first], level: S.g.bed(1.9) + .006, river: gorgeAxis(1.9) })); }; S.watch.push(d); d(); return { again() { first = null; d(); } }; }
function arrows(which) {
  const A = {}; const y = (x) => gorgeAxis(Math.max(x, S.g.head));
  if (which.includes('len')) { const l = arrow('', 0, 0, 180, { color: '#ffc846' }); A.len = () => { const x = S.g.head - .10; l.move(x, y(x), at(ctx.L.h, x, y(x)) + .05); }; const i = l.el.querySelector('i'); ctx.view.onFrame(() => { const v = ctx.view, p = v.project(v.world(S.g.head + .1, y(S.g.head), .4)), q = v.project(v.world(S.g.head - .2, y(S.g.head), .4)); i.style.transform = `rotate(${Math.atan2(q.y - p.y, q.x - p.x) * 57.2958}deg)`; }); }
  if (which.includes('deep')) { const l = arrow('', 0, 0, 90, { color: '#ff7a5c' }); A.deep = () => l.move(1.97, gorgeAxis(1.97), S.g.bed(1.97) + .085); }
  if (which.includes('wide')) { const L = [-1, 1].map((s) => [s, arrow('', 0, 0, 0, { color: '#5ccbff', cls: 'small' })]); A.wide = () => L.forEach(([s, l]) => { const c = gorgeAxis(1.97) + s * (S.g.wb / 2 + .035); l.move(1.97, c, S.g.bed(1.97) + .05); }); L.forEach(([s, l]) => { const i = l.el.querySelector('i'); ctx.view.onFrame(() => { const v = ctx.view, p = v.project(v.world(1.97, .6, .2)), q = v.project(v.world(1.97, .6 + s * .1, .2)); i.style.transform = `rotate(${Math.atan2(q.y - p.y, q.x - p.x) * 57.2958}deg)`; }); }); }
  const d = () => Object.values(A).forEach((f) => f()); S.watch.push(d); d();
}
const knob = (k, o = {}) => slider({ label: NAME[k], min: 0, max: 1, step: .01, value: S.v[k], format: (v) => (v < .2 ? '弱' : v < .6 ? '中' : '强'), color: { len: '#ffc846', deep: '#ff7a5c', wide: '#5ccbff' }[k], onInput: (v) => { set({ [k]: v }); if (o.on) o.on(v); } });
const grow = (from, to, sec, done) => animate(sec, (t) => { const v = {}; for (const k in to) v[k] = lerp(from[k], to[k], t); set(v); }, done, 'grow');

/** 一种侵蚀的步骤 */
const one = (k, title, text, from, to, cam, ends) => ({
  title, text,
  enter() {
    open(from, cam); const s = section(); arrows([k]);
    const bar = knob(k), play = button('播放', () => { set(from); s.again(); grow({ [k]: from[k] }, { [k]: to }, 3.2, () => bar.set(to)); }, { kind: 'primary', icon: 'play' }); S.watch.push(() => bar.set(S.v[k])); bar.classList.add('tight'); ctx.shell.controls(h('div', null, bar, h('div.slider-ends', null, ends.map((e) => h('span', null, e)))), play);
    animate(1, () => {}, () => play.click(), 'grow');
  },
});

// ---------- 平面图 ----------
const V = (cx, y0, w, d, f, top = 250) => [[cx - top, y0], [cx - f - d * .42 * w, y0], [cx - f, y0 + d], [cx + f, y0 + d], [cx + f + d * .42 * w, y0], [cx + top, y0]];
function flatAll(k) {
  const on = (n) => !k || k === n, head = (n, x, y) => T(x, y, NAME[n], { size: 36, w: 700 }) + T(x + 190, y, HOW[n].replace('，', '，'), { size: 32, c: INK2 }); let b = '';
  if (on('len')) { const y = k ? 300 : 150, s = k ? 1.5 : 1; b += head('len', 60, y - 30) + `<g transform="translate(60 ${y}) scale(${s === 1 ? 1 : 1} ${s})">${ground([[0, 10], [240, 20], [300, 60], [420, 128], [700, 160], [1120, 172]], 206)}${P([[0, 10], [520, 32], [570, 74], [680, 136], [860, 160], [1120, 172]], { dash: '14 10', w: 4, s: INK2 })}</g>` + go(60 + 520, y + 8 * s, 60 + 330, y + 4 * s, 'e', 10) + T(60 + 600, y + 20 * s, '原来的沟头', { size: 28, c: INK2 }) + T(60 + 20, y + 120 * s, '源头一侧', { size: 28 }) + T(1160, y + 140 * s, '谷口一侧', { size: 28, a: 'end' }); }
  const pair = (n, x, y, w) => { const A = n === 'deep' ? [8, 90] : [8, 170], cx = x + w / 2, d0 = n === 'deep' ? 80 : 170, d1 = 170, f0 = 14, f1 = n === 'deep' ? 14 : 110, hw = w / 2 - 10; return head(n, x, y - 34) + ground(V(cx, y, 1.2, d1, f1, hw), y + 222) + P(V(cx, y, 1.2, d0, f0, hw), { dash: '14 10', w: 4, s: INK2 }) + P([[cx - f1 + 4, y + d1 - 4], [cx + f1 - 4, y + d1 - 4]].map((q) => q), { s: WATER_L, w: n === 'deep' ? 10 : 8 }) + (n === 'deep' ? go(cx, y + 66, cx, y + 148, 'e', 10) : go(cx - 34, y + 130, cx - 128, y + 130, 'e', 10) + go(cx + 34, y + 130, cx + 128, y + 130, 'e', 10)); };
  if (k === 'deep' || k === 'wide') b += `<g transform="translate(-200 -60) scale(1.5)">${pair(k, 300, 290, 520)}</g>`; else if (!k) b += pair('deep', 60, 520, 530) + pair('wide', 670, 520, 530);
  if (!k) b += lines(60, 800, ['虚线：原来的地面　　箭头：侵蚀的方向'], { size: 30, c: INK2 });
  return page(k ? `${NAME[k]}（${k === 'len' ? '纵' : '横'}剖面）` : '三种侵蚀', b);
}

const scene = {
  title: '河流怎样改造地表', card: '河流怎样<br>改造地表', question: '流水让河谷变长、变深、变宽',
  cover() { S.watch = []; begin({ az: 50, el: 30, fit: .80, ty: .1, offX: 11, offY: -5 }, { sign: '', trees: { density: .6, size: .024 } }); set({ len: .75, deep: .8, wide: .35 }, true); ctx.view.tick((dt) => { ctx.view.rig.az += dt * .6; }); },
  flat(step) { return step === 1 ? flatAll('len') : step === 2 ? flatAll('deep') : step === 3 ? flatAll('wide') : flatAll(); },
  steps: [
    {
      title: '流水不断地\n改造河谷', text: '<p>一条刚形成不久的小河谷。流水一面向<b>源头</b>、一面<b>向下</b>、一面向<b>两岸</b>侵蚀，河谷就变长、变深、变宽。</p>',
      enter() {
        open(START); section(); arrows(['len', 'deep', 'wide']); const play = button('重新播放', () => { set(START); grow(START, { len: .85, deep: .85, wide: .55 }, 5.5); }, { kind: 'primary', icon: 'play' });
        ctx.shell.controls(h('div.legend3', null, [['#ffc846', '溯源侵蚀：向源头'], ['#ff7a5c', '下蚀：向下'], ['#5ccbff', '侧蚀：向两岸']].map(([c, t]) => h('div', null, h('i', { style: { background: c } }), t))), play); animate(1.2, () => {}, () => play.click(), 'grow');
      },
    },
    one('len', '溯源侵蚀：\n河谷变长', '<p>沟头处坡陡水急，不断向源头一侧后退，河谷就一点点<b>延长</b>。也叫向源头侵蚀。</p>', { len: .05, deep: .55, wide: .06 }, 1, { az: 38, el: 40, fit: .92 }, ['短', '长']),
    one('deep', '下蚀：\n河谷变深', '<p>水流向下侵蚀河床，河谷不断<b>加深</b>。落差越大，流速越快，下蚀越强。</p>', { len: .62, deep: .04, wide: .04 }, 1, { az: 62, el: 27 }, ['浅', '深']),
    one('wide', '侧蚀：\n河谷变宽', '<p>水流冲刷两岸，谷坡后退，河谷不断<b>拓宽</b>，谷底也越来越平坦。</p>', { len: .72, deep: .66, wide: .02 }, 1, { az: 62, el: 30 }, ['窄', '宽']),
    {
      title: '三种侵蚀\n同时进行', text: '<p>只是不同的河段、不同的时期，强弱不一样。调一调，看河谷怎样变。</p>',
      enter() {
        open({ len: .4, deep: .5, wide: .15 }); section(); arrows(['len', 'deep', 'wide']); const K = ['len', 'deep', 'wide'].map((k) => { const s = knob(k); s.classList.add('tight'); S.watch.push(() => s.set(S.v[k])); return s; });
        ctx.shell.controls(...K, grid(2, button('深而窄', () => grow({ ...S.v }, { len: .7, deep: 1, wide: .02 }, 1.6)), button('宽而浅', () => grow({ ...S.v }, { len: 1, deep: .5, wide: 1 }, 1.6))));
      },
    },
    {
      title: '三种侵蚀\n常见的例子', text: '<p>点一个例子，看它属于哪种侵蚀。</p>',
      enter() {
        const base = { len: .3, deep: .5, wide: .1 }; open(base); section(); arrows(['len', 'deep', 'wide']); const box = say();
        const list = picks([{ name: '瀑布逐年后退', k: 'len', t: '瀑布向上游方向后退，河谷变长。' }, { name: '黄土沟头前进', k: 'len', t: '沟头不断伸进塬面，沟谷变长。' }, { name: '峡谷不断加深', k: 'deep', t: '落差大，水流急，河床被切得更深。' }, { name: '河岸坍塌后退', k: 'wide', t: '水流冲刷岸坡的下部，河谷变宽。' }], (it) => { box.set(`<b>${NAME[it.k]}</b>：${it.t}`); set(base); grow({ ...base }, { [it.k]: 1 }, 2.8); }, { cols: 2 }); ctx.shell.controls(box, list);
      },
    },
  ],
};
export default scene;
