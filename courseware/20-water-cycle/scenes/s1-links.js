import { h, segmented } from '../../../shared/shell/ui.js';
import { ctx, note, noView, tag, verdict, tour, reel, C } from '../common.js';
import { THREE, world, worldRig, links, skies, riverLine, land, table, VIEW, FZ, LAND } from '../world.js';
import { path } from '../flow.js';
import { dots } from '../solid.js';
import { cycleSvg, nearest } from '../plan.js';

/** 水循环的环节。at：名称摆在画面上的位置 */
export const LINK = [
  { key: 'evap', name: '蒸发', c: C.vapor, at: [1.28, .46, 0], say: '海洋和陆地上的水受热变成水汽，升到空中。' },
  { key: 'move', name: '水汽输送', c: C.move, at: [.62, 1.00, 0], say: '风把海洋上空的水汽带到陆地上空。' },
  { key: 'rain', name: '降水', c: C.rain, at: [-.40, .66, .30], say: '水汽冷却凝结，变成雨或雪落到地面。' },
  { key: 'river', name: '地表径流', c: C.river, at: [.36, .10, .20], say: '落到地面的水汇成河流，流向大海。' },
  { key: 'soak', name: '下渗', c: C.soak, at: [-.16, .07, FZ], say: '一部分水渗进土壤和岩石，到达地下。' },
  { key: 'ground', name: '地下径流', c: C.ground, at: [.22, -.15, FZ], say: '地下水在地下慢慢流动，最后也流进大海。' },
  { key: 'plant', name: '植物蒸腾', c: C.plant, at: [.14, .50, .56], say: '植物的根吸水，从叶子变成水汽散到空中。' },
];
const KEYS = LINK.map((l) => l.key), BY = Object.fromEntries(LINK.map((l) => [l.key, l]));
function scene({ on = KEYS, rainy = true } = {}) {
  const { stage } = ctx, w = world(); worldRig(); stage.home(VIEW, 1); const F = links(KEYS, { shown: false }), s = skies(); w.u.uRiver.value = .25; note();
  s.land.cloud(.8); s.sea.cloud(.35); KEYS.forEach((k) => { if (on.includes(k)) F[k].on(1, 0); }); if (rainy && on.includes('rain')) s.land.amount(.65); return { w, F, s };
}
const names = (keys = KEYS) => Object.fromEntries(keys.map((k) => [k, tag(BY[k].name, BY[k].at, { cls: 'link', color: BY[k].c })]));

/** 一滴水走完全程。way：surface 从地表走，under 从地下走。返回 { at(t), name(t), remove() }，t 从 0 到 1 */
function journey(S, way, T) {
  const { stage } = ctx, under = way === 'under', x0 = -.16, top = land().h(x0, LAND.z), R = riverLine(0, .03, 8), P0 = [1.28, .02, .10];
  const legs = [['evap', [P0, [1.31, .3, .10], [1.26, .6, .08], [1.28, .90, .06]], 3], ['move', [[1.28, .90, .06], [.9, .98, .05], [.3, .98, .04], under ? [-.14, .92, .3] : [-.52, .92, -.30]], 3.6],
    ['rain', under ? [[-.14, .92, .3], [x0, .6, FZ], [x0, top + .01, FZ]] : [[-.52, .92, -.30], R[0]], 1.8], ...(under ? [['soak', [[x0, top + .01, FZ], [x0, table(x0), FZ]], 2.8], ['ground', [[x0, table(x0), FZ], [0, -.005, FZ], [.36, -.055, FZ], [.74, -.085, FZ], [1.1, -.06, FZ]], 6.5]] : [['river', R.concat([[1.05, .03, .30]]), 5.5]])].map(([k, p, s]) => ({ k, L: path(p, 90), s }));
  const sum = legs.reduce((a, g) => a + g.s, 0); let acc = 0; legs.forEach((g) => { g.a = acc / sum; acc += g.s; g.b = acc / sum; });
  const d = dots(1, { size: 46, color: '#ffffff', order: 30, edge: .1 }), halo = dots(1, { size: 96, color: '#ffe9a8', opacity: .35, order: 29, edge: .0 }); d.obj.material.depthTest = halo.obj.material.depthTest = false;
  const v = new THREE.Vector3(...P0), lab = stage.label({ text: '一滴海水', cls: 'drop', at: (q) => q.copy(v) }); let cur = null;
  const leg = (t) => legs.find((g) => t < g.b) || legs[legs.length - 1];
  const focus = (k) => { if (k === cur) return; cur = k; KEYS.forEach((q) => { S.F[q].on(!k || q === k ? 1 : .22, .4); T[q].el.classList.toggle('dim', !!k && q !== k); T[q].show(q !== k); }); S.s.land.to(!k ? .65 : k === 'rain' ? .9 : .25, .9, .6); if (k) d.u.c.value = stage.color(k === 'evap' || k === 'move' ? '#ffd98a' : '#6fc0ff'); lab.set(k ? BY[k].name : '回到大海'); };
  return { sum, leg, at(t) { const g = leg(t); g.L.at(Math.min(1, (t - g.a) / (g.b - g.a)), v); for (const o of [d, halo]) { o.data.set([v.x, v.y, v.z]); o.update(); } focus(t >= 1 ? null : g.k); stage.touch(); },
    remove() { lab.remove(); d.obj.visible = halo.obj.visible = false; } };
}
function trip() {
  const { stage, shell } = ctx, S = scene(), T = names(), box = verdict(); void stage; let way = 'surface', J = journey(S, way, T), last = null;
  const R = reel({ seconds: () => J.sum, label: '水走到哪里', text: '播放', color: '#ffd98a', ends: ['海洋', '海洋'], format: (t) => (t >= 1 ? '回到大海' : BY[J.leg(t).k].name), onT(t) { J.at(t); const k = t >= 1 ? 'end' : J.leg(t).k; if (k === last) return; last = k; box.set(k === 'end' ? (way === 'under' ? '从地下走的水，流得慢得多，但也回到了大海。' : '从地表走的水，很快回到了大海。') : `<b>${BY[k].name}</b>：${BY[k].say}`); } });
  const seg = segmented([['surface', '从地表走'], ['under', '从地下走']], way, (v) => { way = v; J.remove(); J = journey(S, way, T); last = null; R.start(); });
  shell.controls(box, R.slider, seg, R.btn); R.start(); return shell.on('reset', () => { last = null; R.start(); });
}
/** 各个环节按顺序亮起、标出名称；点按钮、点画面上的名称都会显示讲解 */
function order() {
  const { stage, shell } = ctx, S = scene({ rainy: false }), T = names(), box = verdict(); let cur = 0, all = false;
  const U = tour(LINK, (l, k, auto) => { cur = k; all = all || !auto || k === LINK.length - 1; box.set(`<b>${l.name}</b>：${l.say}`); KEYS.forEach((q, i) => { const seen = all || i <= k; S.F[q].on(i === k ? 1 : seen ? .3 : 0, .5); T[q].show(seen); T[q].el.classList.toggle('dim', i !== k); }); if (auto) S.F[l.key].grow(1.2); S.s.land.to(l.key === 'rain' ? .9 : 0, .85, .6); }, { sec: 3.6 });
  stage.onTap((ll, x, y) => { let best = null, d0 = 9 * stage.size.rem; for (const k of KEYS) if (T[k].xy) { const d = Math.hypot(T[k].xy.x - x, T[k].xy.y - y); if (d < d0) { d0 = d; best = k; } } if (best) U.pick(best); });
  shell.controls(box, U.el); U.start(); return shell.on('reset', () => { all = false; U.start(); });
}

/** 关掉一个环节 */
const OFF = {
  none: { name: '都正常', t: { uRiver: .25, uTable: 0, uDry: 0 }, leaf: 1, rain: .65, off: [], weak: [], text: '每个环节都在进行，河水常年不断。' },
  move: { name: '水汽输送', t: { uRiver: -.85, uTable: -.9, uDry: .8 }, leaf: .25, rain: .08, off: ['move'], weak: ['rain', 'river', 'soak', 'ground', 'plant'], text: '海上的水汽到不了陆地，陆地的降水大大减少。河水越流越小，地下水位下降。' },
  soak: { name: '下渗', t: { uRiver: 1, uTable: -1, uDry: .25 }, leaf: .6, rain: .65, off: ['soak'], weak: ['ground'], text: '雨水都从地表流走，一下雨河水就猛涨。地下水得不到补充，地下径流越来越少。' },
  river: { name: '径流', t: { uRiver: .9, uTable: .8, uDry: 0 }, leaf: 1, rain: .65, off: ['river', 'ground'], weak: [], text: '陆地上的水回不到海洋，积在陆地上。海洋得不到径流补充，水会越来越少。' },
};
function stop() {
  const { stage, shell } = ctx, S = scene(), T = names(), box = verdict(OFF.none.text);
  const show = (k) => { const o = OFF[k]; box.set(k === 'none' ? o.text : `<b>没有${o.name}</b><br>${o.text}`); S.w.to(o.t, 3); const a = S.w.leafV === undefined ? 1 : S.w.leafV; S.w.leafV = o.leaf; stage.tween('leaf', 3, (t) => S.w.leaf(a + (o.leaf - a) * t)); S.s.land.to(o.rain, Math.max(.15, o.rain * 1.2), 1.5); KEYS.forEach((q) => { const v = o.off.includes(q) ? 0 : o.weak.includes(q) ? .28 : 1; S.F[q].on(v, v ? 2.5 : .6); T[q].el.classList.toggle('dim', v === .28); T[q].show(!o.off.includes(q)); }); };
  const seg = segmented(Object.keys(OFF).map((k) => [k, OFF[k].name]), 'none', show);
  shell.controls(box, h('p.tip', null, '停掉的环节'), seg); return shell.on('reset', () => { seg.put('none'); show('none'); });
}

/** 平面图上的环节：依次亮起，点箭头或按钮看讲解 */
function paper() {
  noView(); const { stage, shell } = ctx, board = stage.overlay(h('div.paper-board.live', { html: cycleSvg() })), box = verdict();
  const U = tour(LINK, (l) => { board.innerHTML = cycleSvg({ hi: [l.key] }); box.set(`<b>${l.name}</b>：${l.say}`); }, { sec: 3.4 });
  board.addEventListener('pointerup', (e) => { const m = board.firstElementChild.getScreenCTM(), k = nearest((e.clientX - m.e) / m.a, (e.clientY - m.f) / m.d, KEYS); if (k) U.pick(k); });
  shell.controls(box, U.el); U.start(); return shell.on('reset', () => U.start());
}
/** 平面图：画出全部环节 */
export default {
  title: '水循环的环节', question: '跟着一滴海水，走完蒸发、输送、降水和径流。', flat: () => cycleSvg(),
  steps: [
    { title: '一滴海水走一圈，\n又回到大海', text: '', enter: trip },
    { title: '各个环节\n依次亮起', text: '<p>点画面上的名称，看这个环节的讲解。</p>', enter: order },
    { title: '停掉一个环节，\n河水就跟着变', text: '', enter: stop },
    { title: '平面图上的\n各个环节', text: '<p>点图上的箭头，看它是哪个环节。</p>', enter: paper },
  ],
};
