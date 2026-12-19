import { h, button, slider, segmented, toggle, grid } from '../../../shared/shell/ui.js';
import { svg, text, arrow, line, INK, SOFT, BLUE, RED } from '../../../shared/globe/diagram.js';
import { ctx, note, tag, verdict, inset, clamp, smooth, tour, C, SIGN } from '../common.js';
import { city, cityRig, CITY_VIEW } from '../city.js';
import { graph, part, hours } from '../graph.js';
import { share, flood, pond, storm, fall, grade, STORM, SPONGE, DRAIN, LIGHT } from '../calc.js';

const YM = 12, X = hours(48), RAIN = { bars: storm(1), barMax: 60, barName: '降雨量' }, GRAY = '#7d8ba0';
/** 城市模型 + 一场雨的流量过程线。o.p：{ hard, veg, dam, cut, rain } */
function scene(p0, { ghost = null, pondOn = false } = {}) {
  const { stage } = ctx, K = city({ hard: p0.hard, veg: p0.veg }); cityRig(); inset({ bottom: 10.8 + 43 }); stage.home(CITY_VIEW, .9);
  const g = graph({ w: 1260, h: 420, x: X, yMax: YM, flow: '河流流量（示意）', ...RAIN }), o = { K, g, p: { dam: false, cut: 0, rain: 1, ...p0 }, t: 48, play: false, ghosts: ghost ? [ghost] : [] }; stage.overlay(h('div.low-panel', null, g)); note(SIGN, 'over');
  const clock = stage.overlay(h('div.badge')); let F = null, D = null;
  o.calc = () => { F = o.F = flood(o.p); if (o.p.take) F = o.F = { ...F, q: F.q.map((v) => v * (1 - o.p.take)), top: F.top * (1 - o.p.take) }; D = pond(o.p); K.hard(o.p.hard); K.veg(o.p.veg); K.u.uDam.value = o.dk === undefined ? (o.p.dam ? 1 : 0) : o.dk; o.draw(); };
  o.draw = () => {
    const t = o.t, i = clamp(Math.round(t / STORM.dt), 0, F.q.length - 1), mm = t < STORM.hours ? storm(o.p.rain)[Math.floor(t)] || 0 : 0, S = share(o.p.hard), wet = smooth(STORM.start, STORM.start + 5, t), dry = smooth(14, 46, t);
    K.u.uQ.value = clamp((F.q[i] - 1) / 11, 0, 1.25); K.u.uStore.value = F.store ? F.store[i] : 0; K.u.uSoak.value = wet * (1 - .55 * dry); K.u.uTable.value = (S.soak - 35) / 20 * (.4 + .6 * wet); K.u.uWet.value = wet * (1 - smooth(10, 24, t));
    K.sky.amount(mm ? .25 + mm / 45 : 0); K.sky.cloud(clamp(.15 + smooth(0, STORM.start, t) * (1 - smooth(9, 15, t)), 0, 1)); const on = t > STORM.start && t < 15 ? 1 : 0; K.arrows(on * S.soak * 2 / 100, on * S.runoff * 1.6 / 100, .2); K.u.uFlood.value = pondOn ? D[Math.min(D.length - 1, Math.floor(t))] / 27 * DRAIN / (o.p.drain || DRAIN) * .030 : 0;
    clock.textContent = t >= 48 ? '雨后第 2 天' : `第 ${Math.floor(t)} 小时`; g.set({ bars: storm(o.p.rain), lines: [...o.ghosts, { v: F.q, c: o.c || '#1566ad', w: 7, fill: '#7cc0ee', name: o.name, at: o.at }], cursor: t < 48 ? t / 48 : null, upto: o.grow ? Math.max(.02, t / 48) : 1 }); if (o.onDraw) o.onDraw(t, F, D);
  };
  stage.tick((dt) => { if (!o.play) return; o.t += dt * (o.t < 16 ? 3.4 : 13); if (o.t >= 48) { o.t = 48; o.play = false; o.draw(); if (o.onEnd) o.onEnd(); } else o.draw(); });
  o.rain = (grow = true) => { o.t = 0; o.grow = grow; o.play = true; }; o.calc(); return o;
}
/** 拖滑块时停在雨下得最大的时候，能同时看到下渗、径流和河水 */
const FREEZE = 7.2;
const bars = () => { const el = h('div.stack'), it = [['soak', '下渗', C.soak], ['runoff', '径流', '#5aa5ff'], ['air', '蒸发蒸腾', '#ffd08a']].map(([k, n, c]) => ({ k, b: h('b'), n, c })); it.forEach((q) => { q.el = h('div', { style: { '--c': q.c } }, h('span', null, q.n), q.b); el.append(q.el); }); el.set = (s) => it.forEach((q) => { q.el.style.width = `${s[q.k]}%`; q.b.textContent = `${Math.round(s[q.k])}%`; }); return el; };

function lab() { // 地面硬化的比例
  const { shell, stage } = ctx, o = scene({ hard: 0, veg: .7 }), st = bars(), box = verdict(); o.t = FREEZE; const base = flood({ hard: 0, veg: .7 }); o.ghosts = [{ v: base.q, c: GRAY, w: 5, dash: true, full: true, name: '没有硬化', at: [.40, -24, 'start'] }];
  const set = (x) => { const v = Math.round(x * 20) / 20; s.set(v); o.p.hard = v; o.calc(); st.set(share(v)); const k = o.F.top / base.top; box.set(v < .04 ? '地面都是土和草，一半的雨水渗到地下。' : k < 1.1 ? '洪峰略有升高。' : `洪峰是原来的 <b>${k.toFixed(1)} 倍</b>，来得也更早。${v > .5 ? '雨停以后，平时的河水反而更少。' : ''}`); };
  const s = slider({ label: '地面硬化的比例', min: 0, max: .9, step: .05, value: 0, color: '#c3ccd8', format: (v) => `${Math.round(v * 100)}%`, ends: ['草地和农田', '城市中心'], onInput: (v) => { stage.tween('hard', 0, () => {}); if (!o.play) { o.t = FREEZE; o.grow = false; } set(v); } });
  shell.controls(box, h('p.tip', null, '降水的去向（大致比例，径流指地表径流）'), st, s, button('下一场雨', () => o.rain(false), { kind: 'primary', icon: 'play' })); const demo = () => { o.play = false; o.grow = false; o.t = FREEZE; stage.tween('hard', 7, (t) => { set(.85 * t); o.K.hard(.85 * t); }, { delay: .6 }); }; set(0); demo(); return shell.on('reset', demo);
}
function upstream() { // 植被和水库
  const { shell, stage } = ctx, o = scene({ hard: .45, veg: .2 }), box = verdict(), base = flood({ hard: .45, veg: .2 }); o.t = FREEZE; o.dk = 0; o.ghosts = [{ v: base.q, c: GRAY, w: 5, dash: true, full: true, name: '原来', at: [.35, -22, 'start'] }];
  const say = () => { const d = o.p.dam, v = o.p.veg, cut = Math.round((1 - o.F.top / base.top) * 100); box.set(!d && v < .3 ? '山坡光秃，没有水库，洪水来得又快又猛。' : `洪峰降低了约 <b>${cut}%</b>。${d ? '水库先把洪水存起来，再慢慢放出去。' : '植被留住雨水，让更多的水渗到地下。'}`); };
  const put = () => { o.calc(); say(); };
  const s = slider({ label: '山坡的植被', min: 0, max: 1, step: .05, value: .2, color: '#8fdc62', format: (v) => (v < .3 ? '少' : v > .7 ? '多' : '中等'), ends: ['砍光', '种满'], onInput: (v) => { o.p.veg = v; if (!o.play) o.t = FREEZE; o.grow = false; put(); } });
  const T = tag('水库', [.94, .25, -.50], { color: C.lake, shown: false }), dam = toggle('上游修水库', false, (v) => { o.p.dam = v; const a = o.dk; stage.tween('dam', 1.2, (t) => { o.dk = a + ((v ? 1 : 0) - a) * t; o.K.u.uDam.value = o.dk; }); T.show(v); put(); });
  shell.controls(box, s, grid(2, dam, button('下一场雨', () => o.rain(false), { kind: 'primary', icon: 'play' }))); put(); o.rain(false); return shell.on('reset', () => { o.play = false; o.t = FREEZE; s.set(.2); o.p.veg = .2; dam.put(false); o.p.dam = false; o.dk = 0; T.show(false); put(); o.rain(false); });
}
/** 同一场雨，先下在草地上，再下在城市里 */
function compare() {
  const { shell, stage } = ctx, o = scene({ hard: 0, veg: .7 }, { pondOn: true }), box = verdict(), A = flood({ hard: 0, veg: .7 }), B = flood({ hard: .85, veg: .7 });
  const LOOK = { grass: { c: '#2c8a3e', name: '草地和农田', at: [.38, -24, 'start'], q: A.q, hard: 0 }, city: { c: '#d8362f', name: '城市', at: [.20, -18, 'start'], q: B.q, hard: .85 } }, seen = {};
  const run = (k, then) => { const L = LOOK[k], other = k === 'city' ? 'grass' : 'city', G = LOOK[other], a = o.p.hard; seg.put(k); Object.assign(o, { c: L.c, name: L.name, at: L.at, play: false, ghosts: seen[other] ? [{ v: G.q, c: G.c, w: 5, full: true, name: G.name, at: G.at }] : [] }); o.t = 0; o.grow = true; o.onEnd = null;
    box.set(k === 'grass' ? '地面是土和草，一半的雨水渗到地下，河水涨得慢。' : '雨一样大。水泥和沥青挡住了下渗，雨水留在路面上，一起涌进河里。');
    stage.tween('grow', a === L.hard ? .1 : 2, (t) => { o.p.hard = a + (L.hard - a) * t; o.calc(); }, { done: () => { o.onEnd = () => { seen[k] = true; if (then) then(); }; o.rain(); } }); };
  const seg = segmented([['grass', '草地和农田'], ['city', '城市']], 'grass', (k) => run(k)), both = () => { seen.grass = seen.city = false; run('grass', () => run('city')); };
  shell.controls(box, seg, button('再下一场雨', () => run(o.p.hard > .4 ? 'city' : 'grass'), { kind: 'primary', icon: 'play' })); both(); return shell.on('reset', both);
}
/** 四种人类活动，各改变水循环的哪个环节 */
const ACT = [
  { key: 'dam', name: '修水库', c: C.lake, p: { dam: true }, link: '地表径流', text: '洪水期把水存起来，以后慢慢放，改变了地表径流的季节分配。', tag: ['水库', [.94, .25, -.50]] },
  { key: 'take', name: '跨流域调水', c: C.river, p: { take: .45 }, link: '地表径流', text: '把一部分河水引到缺水的地方，改变了地表径流的空间分布。', tag: ['一部分河水被调走', [.94, .10, .10]] },
  { key: 'hard', name: '地面硬化', c: '#c3ccd8', p: { hard: .85 }, link: '下渗和地表径流', text: '雨水渗不下去，下渗减少，地表径流增多。', tag: ['城市', [-.2, .36, .2]] },
  { key: 'veg', name: '植树造林', c: C.plant, p: { veg: 1 }, link: '下渗和地表径流', text: '植被留住雨水，下渗和蒸腾增多，地表径流减少。', tag: ['树林', [-1.15, .42, -.3]] },
];
function actions() {
  const base = { hard: .30, veg: .25, dam: false, take: 0 }, { shell, stage } = ctx, o = scene(base), box = verdict(); o.ghosts = [{ v: flood(base).q, c: GRAY, w: 5, dash: true, full: true, name: '原来', at: [.40, -22, 'start'] }]; o.dk = 0; o.t = FREEZE;
  const T = ACT.map((a) => tag(a.tag[0], a.tag[1], { color: a.c, shown: false }));
  const U = tour(ACT, (a, i) => { const from = { ...o.p, dk: o.dk }, to = { ...base, ...a.p }; o.p.dam = to.dam; T.forEach((t, j) => t.show(j === i)); box.set(`<b>改变${a.link}</b><br>${a.text}`); stage.tween('act', 1.6, (t) => { for (const k of ['hard', 'veg', 'take']) o.p[k] = from[k] + (to[k] - from[k]) * t; o.dk = from.dk + ((to.dam ? 1 : 0) - from.dk) * t; o.calc(); }); }, { sec: 6 });
  shell.controls(box, U.el); U.start(); return shell.on('reset', () => U.start());
}
function sponge() { // 让城市不积水
  const { shell } = ctx, o = scene({ hard: .85, veg: .6, rain: LIGHT, drain: DRAIN * LIGHT }, { pondOn: true }), box = verdict(), on = new Set(); o.t = 10; const same = () => { o.ghosts = [{ v: flood({ hard: .85, veg: .6, rain: o.p.rain }).q, c: GRAY, w: 5, dash: true, full: true, name: '没有改造', at: [.36, -20, 'start'] }]; }; o.g.set({ yMax: 1.06 * flood({ hard: .85, veg: .6, rain: 2.2 * LIGHT }).top, barMax: 120 * LIGHT });
  const cut = () => 1 - SPONGE.reduce((k, s) => k * (on.has(s.key) ? 1 - s.cut : 1), 1), deep = () => Math.max(...pond(o.p));
  const put = (last) => { o.p.cut = cut(); same(); o.K.u.uPerm.value = on.has('pave') ? 1 : 0; o.K.u.uSunk.value = on.has('sunk') || on.has('roof') ? 1 : 0; o.calc(); const d = deep() / LIGHT, w = d < 3 ? '路面基本不积水了。' : d < 14 ? '路面还有浅浅的积水。' : '路面积水很深。'; box.set(`${last ? `${last}<br>` : ''}<b>${w}</b>`); };
  const bs = SPONGE.map((s) => toggle(s.name, false, (v) => { v ? on.add(s.key) : on.delete(s.key); if (!o.play) o.t = 8.5; put(v ? s.text : ''); }));
  const s = slider({ label: '雨的大小', min: 1, max: 2.2, step: .1, value: 1, color: C.rain, format: (v) => { const mm = fall(v * LIGHT); return `${mm} 毫米　${grade(mm)}`; }, onInput: (v) => { o.p.rain = v * LIGHT; if (!o.play) o.t = 8.5; put(v > 1.65 && on.size === 4 ? '雨太大时，这些办法也不能把雨水全部留住，路面还是会积水，还要靠排水管网和预警。' : ''); } });
  o.t = 8.5; shell.controls(box, grid(2, ...bs), s, h('p.tip', null, '雨在 6 小时内下完，等级按 12 小时雨量划分'), button('下一场雨', () => o.rain(false), { kind: 'primary', icon: 'play' })); put(); o.rain(false); return shell.on('reset', () => { on.clear(); bs.forEach((b) => b.put(false)); s.set(1); o.p.rain = LIGHT; put(); o.rain(false); });
}

/** 试卷上的图：硬化前后的流量过程线 + 去向对比 */
function flat() {
  const a = flood({ hard: 0, veg: .7 }), b = flood({ hard: .85, veg: .7 }), g = part({ w: 1200, h: 460, x: X, yMax: 12, flow: '河流流量', ...RAIN, lines: [{ v: a.q, c: '#2c8a3e', w: 7, name: '硬化前', at: [.36, -26, 'start'] }, { v: b.q, c: RED, w: 7, name: '硬化后', at: [.20, -18, 'start'] }] }, 30, 60);
  const col = (x, n, s, gray) => { const y = 640, T = (dx, dy, t, o) => text(x + dx, y + dy, t, { size: 30, w: 600, ...o }); return `<rect x="${x - 230}" y="${y}" width="460" height="120" fill="#d9c19a" stroke="${INK}" stroke-width="3"/><rect x="${x - 230}" y="${y - 18}" width="460" height="18" fill="${gray ? '#8b95a2' : '#6fae55'}" stroke="${INK}" stroke-width="3"/>` + arrow([[x - 120, y - 70], [x - 120, y + 30 + s.soak * 1.2]], { c: '#159a8c', w: 5 + s.soak * .3, head: 30 }) + arrow([[x - 10, y - 46], [x + 60 + s.runoff * 2.6, y - 46]], { c: BLUE, w: 5 + s.runoff * .3, head: 30 }) + T(-30, 66, `下渗 ${s.soak}%`, { anchor: 'start', c: '#0b6b60' }) + T(-10, -84, `地表径流 ${s.runoff}%`, { anchor: 'start', c: BLUE }) + T(0, 160, n, { size: 34, w: 700 }); };
  return svg(g + col(330, '天然地面', share(0)) + col(930, '城市中心（硬化 75% 以上）', share(.875), true) + text(1230, 878, `百分比为大致比例，资料：Paul 和 Meyer（2001）。${SIGN}`, { size: 28, c: SOFT, anchor: 'end' }));
}
export default {
  title: '人类活动的影响', question: '地面硬化以后，同样一场雨会带来更大的洪水。', flat,
  steps: [
    { title: '同样一场雨，\n城市的洪水更大', text: '', enter: compare },
    { title: '地面硬化越多，\n洪峰越高越早', text: '', enter: lab },
    { title: '上游种树、修水库，\n洪峰会降低', text: '', enter: upstream },
    { title: '人类活动主要\n改变地表径流', text: '', enter: actions },
    { title: '海绵城市\n把雨水留下来', text: '', enter: sponge },
  ],
};
