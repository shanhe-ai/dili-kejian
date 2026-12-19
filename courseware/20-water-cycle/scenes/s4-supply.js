import { h, button, slider, segmented, player } from '../../../shared/shell/ui.js';
import { svg, text, SOFT } from '../../../shared/globe/diagram.js';
import { ctx, note, noView, tag, verdict, inset, clamp, lerp, tour, reel, C, SIGN } from '../common.js';
import { world, worldRig, skies, links, land, VIEW } from '../world.js';
import { graph, part, MONTHS } from '../graph.js';
import { river, KIND, DAYS, month, temp, springFlood, SUMMER, WINTER, EVEN } from '../calc.js';

const ORDER = ['rain', 'snow', 'ice', 'lake', 'ground'], SRC = [['ground', '地下水', '#8f9bff'], ['ice', '冰川融水', '#c59bff'], ['snow', '积雪融水', '#8fd0ff'], ['rain', '雨水', '#2f8cff']];
const INFO = {
  rain: { b: '雨水', c: C.rain, when: '雨季', how: '随降水量涨落，变化大', why: '降水量的多少和季节变化', where: '东部季风区最典型', view: { fit: 1.5, offX: -6, offY: 2 } },
  snow: { b: '积雪融水', c: C.snow, when: '春季；夏季还有雨水补给', how: '先有春汛，后有更大的夏汛', why: '积雪多少、气温高低、地形', where: '东北', view: { fit: 1.9, offX: 14, offY: 6 } },
  ice: { b: '冰川融水', c: C.ice, when: '夏季', how: '夏季最大，冬季很小甚至断流', why: '太阳辐射、气温、冰川储量', where: '西北和青藏高原', view: { fit: 2.2, offX: 22, offY: 12, lat: 32 } },
  lake: { b: '湖泊水', c: C.lake, when: '全年', how: '较稳定，湖泊调节流量', why: '湖泊与河流的相对水位', where: '各地都有', view: { fit: 2.2, offX: 0, offY: -4, lat: 34 } },
  ground: { b: '地下水', c: C.ground, when: '全年', how: '稳定而可靠，变化最小', why: '地下水位与河水位的高低', where: '各地都有', view: { fit: 1.5, offX: -4, offY: -8, lat: 12 } },
};
const CACHE = {}; const run = (k) => CACHE[k] || (CACHE[k] = river(KIND[k]));
/** 积雪融水这条河有两个汛期，分别标出来 */
const FLOODS = (() => { const v = run('snow').total, at = (a, b, t, o) => { const q = Math.max(...v.slice(a, b)); return { x: v.indexOf(q) / DAYS, v: q, t, ...o }; }; return [at(60, 135, '春汛：积雪融水', { c: '#8a5a00' }), at(150, 300, '夏汛：雨水', { c: '#1566ad' })]; })();
const top = (v) => Math.max(...v) * 1.14, thin = (a) => a.filter((_, i) => i % 3 === 0 || i === a.length - 1);
const high = (k, v) => Math.max(...v) * (k === 'ground' ? 2 : k === 'snow' ? 1.5 : 1.14);
const opts = (k, r, cfg) => ({ x: MONTHS, yMax: high(k, r.total), marks: k === 'snow' ? FLOODS : [], bars: cfg.P, barMax: 200, barName: '降水量', temp: thin(r.T) });

/** 山河模型按日期走：雪线、冰川融水、河水大小、下雨下雪 */
function scene(k, { play = true, show = true } = {}) {
  const { stage } = ctx, w = world(); worldRig(); inset({ bottom: 10.8 + 43 }); Object.assign(stage.rig, { wide: 1.6, min: 1, max: 3.4 }); const V = { ...VIEW, lat: 22, fit: 1.28, offX: 4, offY: 1.5 }; stage.home(V, 1); const s = skies(); note(SIGN, 'over');
  const g = graph({ w: 1260, h: 420, x: MONTHS, flow: '河流流量（示意）' }), badge = stage.overlay(h('div.badge')); stage.overlay(h('div.low-panel', null, g)); const o = { w, g, s, V, day: 0, play, speed: 26, k, upto: 1 };
  o.use = (kind, cfg = KIND[kind], r = run(kind), layers) => { o.k = kind; o.cfg = cfg; o.r = r; o.max = kind === 'ground' ? Math.max(...r.total) * 2 : top(r.total); o.packMax = Math.max(40, ...r.pack); w.u.uGlacier.value = cfg.ice ? 1 : 0; g.set({ ...opts(kind, r, cfg), ...(o.yMax ? { yMax: o.yMax } : {}), ...(layers ? { layers, lines: [] } : { layers: [], lines: show ? [{ v: thin(r.total), c: '#1566ad', w: 7, fill: '#7cc0ee' }] : [] }) }); o.tick(); };
  o.tick = () => {
    const d = Math.min(DAYS - 1, Math.floor(o.day)), r = o.r, t = r.T[d], q = Math.min(1, r.total[d] / (o.yMax || o.max)), pack = r.pack[d] / o.packMax, p = o.cfg.P[month(d)] / 190; w.u.uSnow.value = lerp(o.cfg.ice ? .40 : .56, .035, clamp(Math.pow(pack, .55), 0, 1)); w.u.uRiver.value = -.9 + 1.9 * q; w.u.uTable.value = -.5 + .8 * q; w.u.uLake.value = -.3 + .5 * q;
    const cold = t < .5; s.land.u.uS.value = cold ? 1 : 0; s.land.amount(clamp(p * 1.1, 0, 1) * (p > .06 ? 1 : 0)); s.land.cloud(clamp(.15 + p * 1.1, 0, 1)); w.u.uWet.value = cold ? 0 : clamp(p, 0, .6); badge.textContent = `${month(d) + 1} 月　${Math.round(t)} ℃`.replace('-', '−'); g.set({ cursor: o.day / DAYS, upto: o.upto < 1 ? Math.max(.01, o.upto) : 1 }); if (o.onTick) o.onTick(d);
  };
  stage.tick((dt) => { if (!o.play) return; o.day += dt * o.speed; if (o.day >= DAYS) { o.day -= DAYS; o.upto = 1; } if (o.upto < 1) o.upto = Math.max(o.upto, o.day / DAYS); o.tick(); });
  let id = null; const move = (e) => { o.play = false; o.upto = 1; o.day = g.at(e.clientX) * (DAYS - 1); o.tick(); if (o.onStop) o.onStop(); }; g.style.pointerEvents = 'auto'; g.style.touchAction = 'none';
  g.addEventListener('pointerdown', (e) => { id = e.pointerId; g.setPointerCapture(id); move(e); }); g.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); }); ['pointerup', 'pointercancel'].forEach((n) => g.addEventListener(n, () => { id = null; }));
  o.use(k); return o;
}
const playBtn = (o) => { const b = player('播放', o.play, (v) => { o.play = v; }); o.onStop = () => b.put(false); b.style.setProperty('--c', '#f2f6ff'); return b; };
const fig = (k, o) => graph({ w: 1260, h: 420, flow: '流量（示意）', ...opts(k, run(k), KIND[k]), lines: [{ v: thin(run(k).total), c: '#1566ad', w: 7, fill: '#7cc0ee' }], ...o });

/** 春汛：一年从头走一遍 */
function spring() {
  const { shell } = ctx, o = scene('snow'), box = verdict(), T = tag('山坡上的积雪', [-.60, .40, .50], { color: C.snow }); const W = springFlood(o.r); let last = '';
  o.onTick = (d) => { const t = o.r.T[d], pack = o.r.pack[d] / o.packMax, m = month(d), s = d >= W.from && d < W.to ? '气温升到 0 ℃ 以上，积雪融化，河水上涨，形成<b>春汛</b>。' : pack > .04 && t < .5 ? '气温低于 0 ℃，降雪积在山坡上，河水很少。' : m < 5 ? '积雪已经融完，河水落了下去。' : m < 8 ? '夏季降水多，河水再次上涨，形成更大的<b>夏汛</b>。' : m < 10 ? '雨季过去，河水慢慢落下去。' : '天气转冷，山坡又开始积雪。'; o.speed = d >= W.from && m < 5 ? 9 : 24; T.show(pack > .05); if (s !== last) box.set(last = s); };
  const start = () => { o.day = 0; o.upto = .01; o.play = true; b.put(true); o.g.set({ hold: true }); o.tick(); };
  const b = playBtn(o); shell.controls(box, h('p.tip', null, '在图上左右拖动，可以看任何一天。红线是气温，蓝柱是降水量。'), b); start(); return shell.on('reset', start);
}
/** 积雪融水和冰川融水上下对照 */
function two() {
  noView(); const { shell, stage } = ctx, box = verdict(), G = [fig('snow', { h: 400, title: '积雪融水和雨水补给的河', hold: true }), fig('ice', { h: 400, title: '冰川融水补给的河', hold: true, marks: [{ x: 6.6 / 12, t: '夏季最大', dy: 14 }] })], p = stage.overlay(h('div.full-panel', null, G)); p.style.gridTemplateRows = '1fr 1fr'; note('流量为示意曲线，红线是气温'); let far = 0, last = '';
  const R = reel({ seconds: 13, label: '月份', color: '#ff9a6c', text: '播放', format: (t) => `${Math.min(12, Math.floor(t * 12) + 1)} 月`, onT(t) { far = Math.max(far, t); const m = t * 12, s = m < 3.4 ? '天气冷，雪和冰都不融化，河水很少。' : m < 5 ? '春季，积雪先融化，上面的河出现<b>春汛</b>。' : m < 8 ? '夏季，积雪早已融完，上面的河靠雨水形成<b>夏汛</b>。冰川很厚，气温越高融得越多，<b>下面的河流量最大</b>。' : m < 10 ? '秋季，气温下降，冰川融水也减少了。' : '天气又冷了，两条河的水都很少。'; G.forEach((g) => g.set({ upto: far >= 1 ? 1 : Math.max(.01, far), cursor: t })); if (s !== last) box.set(last = s); } });
  shell.controls(box, R.slider, R.btn); R.start(); return shell.on('reset', () => { far = 0; R.start(); });
}
function five() {
  const { shell, stage } = ctx, o = scene('rain'), L = land(), marks = { rain: ['雨水汇进河里', [.30, .16, .14]], snow: ['山坡上的积雪', [-.60, .40, .50]], ice: ['高山冰川', [-.60, .42, -.40]], lake: ['湖泊', [-.02, .11, -.06]], ground: ['地下水流进河里', [.16, -.06, .97]] }, T = {}; for (const k of ORDER) T[k] = tag(marks[k][0], marks[k][1], { color: INFO[k].c, shown: false }); const G = links(['ground', 'river'], { shown: false }); void L;
  const box = h('div.facts'), bs = ORDER.map((k) => { const b = button(INFO[k].b, () => show(k)); b.style.setProperty('--c', INFO[k].c); return b; });
  const show = (k) => { const I = INFO[k]; o.use(k); ORDER.forEach((q, i) => { bs[i].classList.toggle('on', q === k); T[q].show(q === k); }); G.ground.on(k === 'ground' ? 1 : 0); stage.view({ ...o.V, ...I.view }, 1.2); box.replaceChildren(...[['季节', I.when], ['流量', I.how], ['看什么', I.why], ['我国', I.where]].map(([a, b]) => h('div', null, h('i', null, a), h('span', null, b)))); };
  shell.controls(box, h('div.five', null, bs, playBtn(o))); show('rain'); return shell.on('reset', () => show(o.k));
}
/** 气温和降水都能调，流量按来源分层 */
function lab() {
  const { shell } = ctx, o = scene('rain'), P = { summer: SUMMER, even: EVEN, winter: WINTER }, S = { p: 'summer', dt: 0, ice: .04 }, box = verdict(); o.yMax = 8;
  const put = () => {
    const cfg = { mean: 2 + S.dt, amp: 15, P: P[S.p], ice: S.ice, soak: .3, quick: 40 }, r = river(cfg); o.use('mix', cfg, r, SRC.map(([k, n, c]) => ({ v: thin(r[k]), c, name: n }))); const y = SRC.map(([k, n]) => [n, r[k].reduce((a, b) => a + b, 0)]).sort((a, b) => b[1] - a[1]), pk = month(r.total.indexOf(Math.max(...r.total))) + 1; box.set(`流量最大在 <b>${pk} 月</b>，全年来得最多的是<b>${y[0][0]}</b>。`);
  };
  const s = slider({ label: '上游的年平均气温', min: -6, max: 8, step: 1, value: 0, color: '#ff9a6c', ticks: [0], format: (v) => `${2 + v} ℃`.replace('-', '−'), ends: ['寒冷', '温暖'], onInput: (v) => { S.dt = v; put(); } });
  const i = slider({ label: '冰川', min: 0, max: .08, step: .01, value: .04, color: C.ice, format: (v) => (v < .005 ? '没有' : v < .035 ? '少' : v < .06 ? '中等' : '多'), onInput: (v) => { S.ice = v; put(); } }), seg = segmented([['summer', '夏季多雨'], ['even', '全年均匀'], ['winter', '冬季多雨']], 'summer', (v) => { S.p = v; put(); });
  shell.controls(box, h('div.legend4', null, SRC.slice().reverse().map(([, n, c]) => h('span', { style: { '--c': c } }, n))), seg, s, i, playBtn(o)); put(); return shell.on('reset', () => { Object.assign(S, { p: 'summer', dt: 0, ice: .04 }); s.set(0); i.set(.04); seg.put('summer'); put(); });
}
/** 四条曲线放在一起，对着降水和气温读 */
const READ = [
  { key: 'rain', name: '雨水', c: C.rain, text: '流量跟着<b>降水量</b>涨落，雨季最大。', m: [{ x: 7.4 / 12, t: '和降水同步', dy: 12 }] },
  { key: 'snow', name: '积雪融水', c: C.snow, text: '春季气温回升，积雪融化，出现<b>春汛</b>；夏季降水多，形成更大的<b>夏汛</b>。', m: FLOODS },
  { key: 'ice', name: '冰川融水', c: C.ice, text: '流量跟着<b>气温</b>走，夏季最大，冬季很小。', m: [{ x: 6.6 / 12, t: '和气温同步', dy: 12 }] },
  { key: 'ground', name: '地下水', c: C.ground, text: '降水和气温怎样变，流量都<b>差不多</b>。', m: [{ x: .5, t: '全年平稳', dy: 24 }] },
];
function read() {
  noView(); const { shell, stage } = ctx, box = verdict(), G = READ.map((q) => fig(q.key, { w: 612, h: 420, title: `${q.name}补给`, flow: '流量' })), p = stage.overlay(h('div.full-panel.pick', null, G)); p.style.gridTemplateColumns = p.style.gridTemplateRows = '1fr 1fr'; note('流量为示意曲线');
  const U = tour(READ, (q, k) => { box.set(`<b>${q.name}</b><br>${q.text}`); G.forEach((g, i) => { g.classList.toggle('lit', i === k); g.classList.toggle('dim', i !== k); g.set({ marks: i === k ? q.m : [] }); }); }, { sec: 5 });
  G.forEach((g, i) => g.addEventListener('pointerup', () => U.pick(READ[i].key))); shell.controls(box, h('p.tip', null, '点一幅图，看这条曲线说明什么'), U.el); U.start(); return shell.on('reset', () => U.start());
}
const flat = () => svg(ORDER.map((k, i) => part({ w: 600, h: 268, title: KIND[k].name, titleX: 350, flow: '流量', x: MONTHS, yMax: high(k, run(k).total), marks: k === 'snow' ? FLOODS : [], lines: [{ v: thin(run(k).total), c: '#1566ad', w: 6, fill: '#7cc0ee' }] }, 20 + (i % 2) * 620, 16 + Math.floor(i / 2) * 284)).join('') + text(940, 690, '看流量曲线判断补给', { size: 34, w: 700 }) + ['随降水涨落：雨水', '春季有汛：季节性积雪融水', '夏季最大、冬季很小：冰川融水', '全年平稳：地下水'].map((t, i) => text(690, 738 + i * 38, t, { size: 28, anchor: 'start' })).join('') + text(1240, 894, SIGN, { size: 28, c: SOFT, anchor: 'end' }));

export default {
  title: '河流的补给', question: '雨水、融雪、冰川、湖泊和地下水，让河流各有各的流量曲线。', flat,
  steps: [
    { title: '春天积雪融化，\n河流出现春汛', text: '', enter: spring },
    { title: '五种补给，\n各有各的曲线', text: '<p>雨水、季节性积雪融水、<br>永久性积雪和冰川融水<br>（下面简称冰川融水）、<br>湖泊水、地下水。</p>', enter: five },
    { title: '积雪春天融完，\n冰川夏天融得多', text: '', enter: two },
    { title: '调气温、调降水，\n曲线跟着变', text: '', enter: lab },
    { title: '对着降水和气温\n读流量曲线', text: '', enter: read },
  ],
};
