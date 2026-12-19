import { h, toggle } from '../../../shared/shell/ui.js';
import { ctx, note, tag, verdict, tour, C } from '../common.js';
import { world, worldRig, links, skies, VIEW, FZ } from '../world.js';
import { cycleSvg, ARROWS } from '../plan.js';

const COL = { 1: '#ff8a7a', 2: '#8fdc62', 3: '#5cb8ff' };
const PART = { 1: ['evap', 'move', 'rain', 'river', 'soak', 'ground'], 2: ['inUp', 'inRain', 'inRiver', 'plant', 'lakeUp'], 3: ['evap', 'seaRain'] };
const ALL = ['evap', 'move', 'rain', 'river', 'soak', 'ground', 'inUp', 'inRain', 'inRiver', 'plant', 'lakeUp', 'seaRain'];
const SAY = {
  1: ['海陆间循环', '海水蒸发，水汽被带到陆地上空，降水后经地表径流和地下径流流回海洋。', '又叫大循环。陆地上的水靠它不断得到补充，水资源得以再生。'],
  2: ['陆地内循环', '陆地上的水经蒸发和植物蒸腾变成水汽，冷却凝结，又降在陆地上。', '对水资源的更新也有一定作用。'],
  3: ['海上内循环', '海水蒸发成水汽，在海洋上空凝结，又降到海面。', '它没有给陆地带来水。'],
};
function scene(on = 0) {
  const { stage } = ctx, w = world(); worldRig(); stage.home(VIEW, 1); const F = links(ALL, { shown: false }), s = skies(); w.u.uRiver.value = .25; note();
  const o = { w, F, s, pick(k, dur = .6) { ALL.forEach((q) => F[q].on(!k ? .30 : PART[k].includes(q) ? 1 : 0, dur)); s.land.to(k === 1 ? .7 : 0, k === 1 || !k ? .8 : .12, dur); s.sea.to(k === 3 ? .8 : 0, k === 3 ? .95 : !k ? .5 : .15, dur); s.inland.to(k === 2 ? .6 : 0, k === 2 ? .85 : !k ? .5 : .1, dur); stage.view(!k ? VIEW : k === 1 ? { ...VIEW, lat: 15 } : k === 2 ? { ...VIEW, fit: 1.36, offX: 34, offY: 9, lat: 19 } : { ...VIEW, fit: 1.22, offX: -24, offY: 8, lat: 13 }, 1.2); } };
  o.pick(on, 0); return o;
}
const CASES = [
  { name: '长江水入海', k: 1, text: '地表径流把陆地的水送回海洋。' }, { name: '东南季风带雨', k: 1, text: '海洋的水汽被输送到陆地，再降下来。' },
  { name: '内陆湖与山雪', k: 2, text: '湖水蒸发，又在附近的山上降雪，没有海洋参加。' }, { name: '森林上空的雨', k: 2, text: '水汽来自植物蒸腾，又降在陆地上。' },
  { name: '远海的台风雨', k: 3, text: '水从海上来，又落回海上。' }, { name: '赤道海面阵雨', k: 3, text: '海水蒸发，又降在海洋上。' },
].map((c) => ({ ...c, key: c.name, c: COL[c.k] }));
const MEAN = [
  { name: '更新水体', c: C.river, k: 0, text: '各种水体不断更新，全球的水量保持动态平衡。' },
  { name: '塑造地表', c: C.vapor, k: 1, text: '降水和地表径流不断塑造着地表形态。' },
  { name: '输送物质', c: C.ground, k: 1, text: '地表径流把泥沙、有机物和无机盐类带进海洋，水循环是海陆间联系的主要纽带。' },
  { name: '调节热量', c: C.bad, k: 3, text: '水蒸发时吸热，凝结时放热，缓解了不同纬度热量收支不平衡的矛盾。' },
  { name: '影响气候和生态', c: C.plant, k: 2, text: '水循环影响全球的气候和生态。' },
];
/** 三种循环各走一遍 */
function three() {
  const { shell } = ctx, S = scene(1), box = h('div.verdict');
  const L = [['蒸发', [1.28, .46, 0], [1, 3], C.vapor], ['水汽输送', [.62, 1.0, 0], [1], C.move], ['降水', [-.40, .66, .3], [1], C.rain], ['地表径流', [.36, .10, .20], [1], C.river], ['地下径流', [.22, -.15, FZ], [1], C.ground], ['下渗', [-.16, .07, FZ], [1], C.soak], ['蒸发', [-1.52, .52, .28], [2], C.vapor], ['植物蒸腾', [-1.24, .46, .0], [2], C.plant], ['降水', [-1.10, .60, .2], [2], C.rain], ['降水', [1.56, .40, 0], [3], C.rain]], T = L.map((t) => tag(t[0], t[1], { cls: 'link', color: t[3] }));
  const U = tour([1, 2, 3].map((k) => ({ key: k, name: SAY[k][0], c: COL[k] })), ({ key: k }) => { S.pick(k); box.innerHTML = `<b style="color:${COL[k]}">${SAY[k][0]}</b><br>${SAY[k][1]}<small>${SAY[k][2]}</small>`; T.forEach((t, i) => t.show(L[i][2].includes(k))); }, { sec: 7 });
  shell.controls(box, U.el); U.start(); return shell.on('reset', () => U.start());
}
/** 关掉一种循环，看陆地上的水 */
function feed() {
  const { shell, stage } = ctx, S = scene(0), box = verdict(), on = { 1: true, 2: true, 3: true }; let leaf = 1;
  const put = (dur = 3) => {
    ALL.forEach((q) => S.F[q].on([1, 2, 3].some((k) => on[k] && PART[k].includes(q)) ? 1 : 0, .8)); S.s.land.to(on[1] ? .65 : 0, on[1] ? .85 : .1, 1); S.s.inland.to(on[2] ? .4 : 0, on[2] ? .7 : .1, 1); S.s.sea.to(on[3] ? .6 : 0, on[3] || on[1] ? .85 : .1, 1);
    const wet = on[1], half = on[2]; S.w.to({ uRiver: wet ? .25 : half ? -.75 : -.95, uTable: wet ? 0 : -.9, uDry: wet ? 0 : half ? .6 : .85, uLake: wet ? 0 : -.8, uInland: half ? 0 : -.8 }, dur); const a = leaf, b = wet ? 1 : half ? .35 : .1; leaf = b; stage.tween('leaf', dur, (t) => S.w.leaf(a + (b - a) * t));
    box.set(wet ? (on[3] ? '海洋的水不断送到陆地，陆地上的水得到补充，<b>水资源得以再生</b>。' : '少了海上内循环，陆地上的水没有明显变化。') : half ? '没有海陆间循环，只靠陆地内循环，<b>河水和地下水越来越少</b>。' : '陆地得不到降水，<b>河流和湖泊渐渐干涸</b>。');
  };
  const bs = [1, 2, 3].map((k) => toggle(SAY[k][0], true, (v) => { on[k] = v; put(); }, { color: COL[k] }));
  shell.controls(box, h('p.tip', null, '点一下，关掉或打开一种循环'), ...bs); put(0); return shell.on('reset', () => { bs.forEach((b, i) => { b.put(true); on[i + 1] = true; }); put(1); });
}
/** 100 份水的去向 */
function hundred() {
  const { shell } = ctx, S = scene(3), box = verdict(), cells = Array.from({ length: 100 }, (_, i) => h('i', { class: i < 10 ? 'land' : '' })), g = h('div.hundred', null, cells);
  const U = tour([{ key: 3, name: '降回海洋', c: COL[3] }, { key: 1, name: '带到陆地', c: COL[1] }], ({ key: k }) => { S.pick(k, 1); cells.forEach((c, i) => c.classList.toggle('off', (i < 10) !== (k === 1))); box.set(k === 3 ? '海洋蒸发 100 份水，约 <b>90 份</b>直接降回海洋，参加海上内循环。' : '只有约 <b>10 份</b>被带到陆地上空。陆地上的水就靠它不断补充。'); }, { sec: 6 });
  shell.controls(box, g, U.el, h('p.tip', null, '资料：美国地质调查局')); U.start(); return shell.on('reset', () => U.start());
}
function mean() {
  const { shell } = ctx, S = scene(0), box = verdict(), U = tour(MEAN, (m) => { box.set(`<b>${m.name}</b><br>${m.text}`); S.pick(m.k); }, { sec: 5 }); shell.controls(box, U.el); U.start(); return shell.on('reset', () => U.start());
}
function cases() {
  const { shell } = ctx, S = scene(0), box = verdict(), U = tour(CASES, (m) => { box.set(`<b style="color:${COL[m.k]}">${SAY[m.k][0]}</b><br>${m.text}`); S.pick(m.k); }, { sec: 5.5 }); shell.controls(box, U.el); U.start(); return shell.on('reset', () => U.start());
}
const flat = () => cycleSvg({ show: ARROWS.map((a) => a.key), color: true, title: '三种水循环', note: '红：海陆间循环　绿：陆地内循环　蓝：海上内循环　示意图，未按真实比例' });

export default {
  title: '三种水循环', question: '海陆间循环把海洋的水送到陆地，不断补充陆地上的水。', flat,
  steps: [
    { title: '三种水循环\n各走一遍', text: '', enter: three },
    { title: '海陆间循环补充\n陆地上的水', text: '', enter: feed },
    { title: '海洋蒸发的水，\n约一成带到陆地', text: '', enter: hundred },
    { title: '水循环更新水体，\n也塑造地表', text: '', enter: mean },
    { title: '身边的例子，\n各属一种水循环', text: '', enter: cases },
  ],
};
