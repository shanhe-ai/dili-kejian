import { h, button, slider, segmented, grid } from '../../../shared/shell/ui.js';
import { svg, text, line, INK, BLUE, RED, SOFT } from '../../../shared/globe/diagram.js';
import { ctx, note, tag, rig, inset, clamp, SIGN } from '../common.js';
import { backdrop } from '../solid.js';
import { valley, VAL } from '../valley.js';
import { hydro } from '../hydro.js';
import { BEIJING, WUHAN, season, temps, flow, floodMonths, iceMonths, count, sand, at } from '../calc.js';

const SRC = '降水量为 1991—2020 年平均，资料来自 NOAA';
// 气温只用来决定结不结冰。课本：1 月 0 ℃ 等温线大致沿秦岭—淮河线
const JAN = { north: -5, south: 4 };
const plant = (v) => (v < .3 ? '少' : v > .7 ? '多' : '中等'), deg = (v) => `${v} ℃`.replace('-', '−');
let river = null; // 这一步正在调的河，平面图照它画
const word = (s) => (s < .12 ? '很小' : s < .35 ? '较小' : s < .6 ? '较大' : '很大');

/** 河谷 + 图表，按月份走。P：{ rain, temp, veg } */
function scene({ rain, jan, veg = .85, month = 1, play = true, marks = true, upto = 12, loop = true }) {
  const { stage, shell } = ctx; stage.base(); backdrop(); rig({ wide: 1.5, latMin: 10, latMax: 60 }); inset({ bottom: 10.8 + 47 }); stage.home({ lat: 19, lon: -90, fit: 1.36, offY: 1.5 }, 1); stage.rig.target.set(0, .04, 0);
  const m = valley(), c = hydro(), o = { m, c, rain, jan, veg, month, play, speed: 1.1, upto }; stage.overlay(h('div.low-panel', null, c)); note(SIGN).classList.add('above-hydro'); river = o;
  const big = stage.overlay(h('div.month-badge')); let lastB = '';
  o.update = () => {
    o.T = temps(o.jan); o.Q = flow(o.rain); c.set({ rain: o.rain, flow: o.Q, temp: o.T }); m.veg(o.veg); o.tick(); shell.redrawFlat();
  };
  o.tick = () => { const q = at(o.Q, o.month), t = at(o.T, o.month), s = sand(o.veg, q); m.state({ q, t, s, wet: at(o.rain, o.month) }); c.set({ month: o.month, upto: o.upto }); const b = `${Math.floor(o.month) % 12 + 1} 月`; if (b !== lastB) big.textContent = lastB = b; if (o.onTick) o.onTick(q, t, s); };
  stage.tick((dt) => { if (!o.play) return; o.month += dt * o.speed; if (o.month >= 12) { if (loop) o.month -= 12; else { o.month = 11.99; o.play = false; if (o.onEnd) o.onEnd(); } } if (o.upto < 12) o.upto = Math.max(o.upto, o.month); if (!loop && !o.play) o.upto = 12; o.tick(); });
  let id = null; const move = (e) => { o.play = false; o.upto = 12; o.month = c.monthAt(e.clientX); o.tick(); if (o.onStop) o.onStop(); };
  { c.addEventListener('pointerdown', (e) => { id = e.pointerId; c.setPointerCapture(id); move(e); }); c.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); }); ['pointerup', 'pointercancel'].forEach((k) => c.addEventListener(k, () => { id = null; })); }
  o.update(); return o;
}
const playBtn = (o) => { const b = button('', () => { o.play = !o.play; paint(); }), paint = () => b.set(o.play ? '停在这个月' : '继续走', o.play ? 'pause' : 'play'); o.onStop = paint; paint(); return b; };
/** 一次只调一个量的实验 */
function lab({ init, slide, say, tip }) {
  const { shell } = ctx, o = scene(init), box = h('div.verdict'), paint = () => { box.innerHTML = say(o); };
  const set = (v) => { slide.apply(o, v); o.update(); paint(); }, s = slider({ ...slide, onInput: set });
  shell.controls(box, s, playBtn(o), tip && h('p.tip', null, tip)); paint(); return shell.on('reset', () => { s.set(slide.value); set(slide.value); o.play = true; o.onStop(); });
}

/** 两条河并排 */
function compare() {
  const { stage, shell } = ctx, C = []; stage.base(); backdrop(); stage.overlay(h('div.duo-charts', null, ...[['甲', BEIJING, JAN.north, '北京'], ['乙', WUHAN, JAN.south, '武汉']].map(([k, r, t, city]) => { const c = hydro({ w: 620, h: 780, title: `${k}：${city}`, flowName: '流量（示意）' }); c.set({ rain: r, flow: flow(r), temp: temps(t), upto: 0 }); C.push(c); return c; })));
  note(`${SRC}。流量、汛期和结冰期为示意`); const go = () => stage.tween('grow', 6, (t) => C.forEach((c) => c.set({ upto: 12 * t })), { easing: (t) => t });
  shell.controls(h('p.why', null, '北京在秦岭—淮河以北，雨季短，冬季结冰。武汉在以南，雨季长，不结冰。'), table(), button('从 1 月再走一遍', go, { kind: 'primary', icon: 'play' })); go(); return shell.on('reset', go);
}
const ROWS = [['汛期', '短', '长'], ['流量', '较小', '大'], ['年际变化', '大', '小'], ['冬季', '结冰', '不结冰']];
const table = () => h('div.tbl', null, h('div', null, h('i', null, '秦岭—淮河'), h('b', { style: { color: '#8fd0ff' } }, '以北'), h('b', { style: { color: '#ffc27a' } }, '以南')), ...ROWS.map((r) => h('div', null, h('i', null, r[0]), h('b', null, r[1]), h('b', null, r[2]))));

/** 北京这样的地方，河水一年里的变化 */
function year() {
  const { shell } = ctx, o = scene({ rain: BEIJING, jan: JAN.north, month: 0, loop: false, upto: .01 }), box = h('div.verdict'); let last = ''; o.speed = 1;
  o.onTick = () => { const i = Math.floor(o.month) % 12, t = floodMonths(o.Q)[i] ? '雨多，河水上涨，水位高、流量大，是<b>汛期</b>。' : iceMonths(o.T)[i] ? '雨雪少，水位低，是<b>枯水期</b>，河面还结了冰。' : '雨不多，流量比较小。'; if (t !== last) box.innerHTML = last = t; };
  const b = playBtn(o), go = () => { o.upto = .01; o.month = 0; o.play = true; o.onStop(); }; o.onEnd = () => o.onStop(); b.addEventListener('click', () => { if (o.play && o.month > 11.9) go(); });
  shell.controls(box, grid(2, b, button('从 1 月开始', go)), h('p.tip', null, '在图上左右拖，可以看任何一个月的河。')); o.tick(); return shell.on('reset', go);
}

/** 三个量一起调 */
function free() {
  const { shell } = ctx, o = scene({ rain: season(4), jan: 2, veg: .25 }), box = h('div.verdict'), SETS = { start: [4, 2, .25, 170], north: [3, -8, .25, 110], south: [6, 4, .85, 170] }; let wet = 170; o.n = 4; // 最后一个数：雨季每月的降水量。北方雨季短，雨也少一些
  const say = () => { const f = count(floodMonths(o.Q)), i = count(iceMonths(o.T)); box.innerHTML = `汛期约 <b>${f} 个月</b>，${i ? `结冰期约 <b>${i} 个月</b>` : '冬季<b>不结冰</b>'}，含沙量<b>${word(Math.max(...o.Q.map((q) => sand(o.veg, q))))}</b>。`; }, up = () => { o.update(); say(); };
  const A = slider({ label: '雨季长短', min: 2, max: 7, step: 1, value: 4, color: '#5cb8ff', format: (v) => `${v} 个月`, onInput: (v) => { o.n = v; o.rain = season(v, wet); up(); } }), B = slider({ label: '1 月平均气温', min: -12, max: 8, step: 1, value: 2, color: '#ff9a6c', ticks: [0], format: (v) => `${v} ℃`.replace('-', '−'), onInput: (v) => { o.jan = v; up(); } }), C = slider({ label: '流域的植被', min: 0, max: 1, step: .05, value: .25, color: '#7fca62', format: (v) => (v < .3 ? '少' : v > .7 ? '多' : '中等'), onInput: (v) => { o.veg = v; up(); } });
  const use = ([n, t, v, w]) => { wet = w; o.n = n; o.rain = season(n, w); o.jan = t; o.veg = v; A.set(n); B.set(t); C.set(v); up(); }; shell.controls(box, A, B, C, grid(2, button('北方的河', () => use(SETS.north)), button('南方的河', () => use(SETS.south)))); say(); return shell.on('reset', () => use(SETS.start));
}

const muddy = (o) => `汛期含沙量${word(Math.max(...o.Q.map((q) => sand(o.veg, q))))}`;
const NAMES = { 1: (o) => `雨季 ${o.n || 3} 个月`, 2: (o) => `1 月平均气温 ${deg(o.jan)}`, 3: (o) => `植被${plant(o.veg)}，${muddy(o)}`, 5: (o) => `雨季 ${o.n} 个月，1 月 ${deg(o.jan)}，植被${plant(o.veg)}，${muddy(o)}` };
function flat(step) {
  const t = (x, y, s, o) => text(x, y, s, { size: 34, w: 700, ...o }), own = step && step !== 4 && river; // 可以调的几步：照滑块现在的位置画
  const D = step === 4 ? [['甲：北京', BEIJING, JAN.north], ['乙：武汉', WUHAN, JAN.south]] : own ? [[NAMES[step](river), river.rain, river.jan]] : [['北京', BEIJING, JAN.north]];
  const W = D.length > 1 ? 500 : 1060, one = (x0, [name, r, jan]) => { const q = flow(r), T = temps(jan), cw = W / 12, y1 = 400, y2 = 760, Y = (v) => y2 - 250 * v / 100, f = floodMonths(q), ice = iceMonths(T); let d = ''; for (let i = 0; i <= 96; i++) d += `${i ? 'L' : 'M'}${(x0 + W * i / 96).toFixed(1)} ${Y(at(q, i / 8)).toFixed(1)}`;
    return f.map((v, i) => (v ? `<rect x="${x0 + cw * i}" y="500" width="${cw + .5}" height="260" fill="#ffe2a8"/>` : '')).join('') + ice.map((v, i) => (v ? `<rect x="${x0 + cw * i}" y="500" width="${cw + .5}" height="260" fill="#cfe6f7"/>` : '')).join('') + [0, 100, 200, 300].map((v) => line(x0, y1 - 270 * v / 300, x0 + W, y1 - 270 * v / 300, v ? '#cdd8e4' : INK, v ? 2 : 3) + text(x0 - 10, y1 - 270 * v / 300, v, { size: 28, anchor: 'end' })).join('')
      + r.map((v, i) => `<rect x="${(x0 + cw * (i + .2)).toFixed(1)}" y="${(y1 - .9 * v).toFixed(1)}" width="${(cw * .6).toFixed(1)}" height="${(.9 * v).toFixed(1)}" fill="#2a86d1"/>`).join('') + `<path d="${d}" fill="none" stroke="#1566ad" stroke-width="6"/>` + line(x0, y2, x0 + W, y2, INK, 3) + Array.from({ length: 12 }, (_, i) => (D.length > 1 && i % 3 ? '' : text(x0 + cw * (i + .5), y2 + 28, i + 1, { size: 28 }))).join('')
      + t(x0 + W / 2, 60, name, { size: 38 }) + text(x0, 104, '降水量（毫米）', { size: 28, anchor: 'start', c: BLUE }) + text(x0, 468, '流量（示意）', { size: 28, anchor: 'start', c: BLUE }) + t(x0 + cw * (f.indexOf(true) + count(f) / 2), 726, '汛期', { size: 32, c: '#8a5a00' }) + (count(ice) ? text(x0 + cw * ice.indexOf(false) / 2, 620, '结冰', { size: 28, w: 700, c: '#23608f' }) : ''); };
  return svg(D.map((d, i) => one(100 + i * 600, d)).join('') + text(1190, 880, own ? '示意图：降水量、流量、汛期和结冰期都是示意；横轴是月份' : `${SRC}；流量、汛期和结冰期为示意；横轴是月份`, { size: 28, c: SOFT, anchor: 'end' }));
}

export default {
  title: '汛期、结冰期和含沙量', card: '汛期、结冰期<br>和含沙量', question: '看河水在一年里怎样上涨、结冰、变浑', flat,
  steps: [
    { title: '夏天水多是汛期，\n冬天水少是枯水期', text: '<p>上面是北京各月的降水量。</p>', enter: year },
    {
      title: '雨季越长，\n汛期就越长', text: '<p>只改雨季的长短，别的都不变。</p>',
      enter() { return lab({ init: { rain: season(3), jan: 3 }, slide: { label: '雨季长短', min: 3, max: 7, step: 1, value: 3, color: '#5cb8ff', format: (v) => `${v} 个月`, ends: ['短', '长'], apply: (o, v) => { o.n = v; o.rain = season(v); } }, say: (o) => { const n = count(floodMonths(o.Q)); return `汛期约 <b>${n} 个月</b>。${(o.n || 3) <= 3 ? '雨季短，汛期就短。' : (o.n || 3) >= 5 ? '雨季长，汛期就长。' : '雨季变了，汛期也跟着变。'}`; }, tip: '在图上左右拖，可以看任何一个月的河。' }); },
    },
    {
      title: '冬季低于 0 ℃，\n河水就会结冰', text: '<p>只改 1 月的平均气温。</p>',
      enter() { return lab({ init: { rain: season(3), jan: 4, month: .4, play: false }, slide: { label: '1 月平均气温', min: -12, max: 8, step: 1, value: 4, color: '#ff9a6c', ticks: [0], marks: [[0, '0 ℃']], format: (v) => `${v} ℃`.replace('-', '−'), apply: (o, v) => { o.jan = v; } }, say: (o) => { const n = count(iceMonths(o.T)); return n ? `冬季低于 0 ℃，河水结冰，<b>结冰期约 ${n} 个月</b>。` : '1 月平均气温不低于 0 ℃，河水<b>不结冰</b>。'; }, tip: '1 月 0 ℃ 等温线大致沿秦岭—淮河线。' }); },
    },
    {
      title: '植被越少，\n河水越浑', text: '<p>只改流域里的植被，看 7 月的河。</p>',
      enter() { return lab({ init: { rain: season(4), jan: 3, veg: .9, month: 6.6, play: false }, slide: { label: '流域的植被', min: 0, max: 1, step: .05, value: .9, color: '#7fca62', format: (v) => (v < .3 ? '少' : v > .7 ? '多' : '中等'), ends: ['少', '多'], apply: (o, v) => { o.veg = v; } }, say: (o) => `汛期的含沙量：<b>${word(Math.max(...o.Q.map((q) => sand(o.veg, q))))}</b>。${o.veg < .35 ? '植被少，雨水把泥土冲进河里。' : o.veg > .7 ? '植被多，泥土被留在坡上。' : '植被变了，河水的清浑也变了。'}`, tip: '土质疏松、暴雨多的地方，河水也更浑。' }); },
    },
    { title: '秦岭—淮河以北\n和以南的河', text: '<p>黄色是汛期，浅蓝是结冰期。</p>', enter: compare },
    { title: '自己调一条河，\n看它怎样变', text: '', enter: free },
  ],
};
