import { h, button, slider, segmented, toggle, grid } from '../../../shared/shell/ui.js';
import { svg, text, arrow, line, INK, BLUE, SOFT } from '../../../shared/globe/diagram.js';
import { ctx, note, rig, clamp, lerp, SIGN } from '../common.js';
import { backdrop } from '../solid.js';
import { plot, table, PL } from '../plots.js';
import { erode, treat } from '../calc.js';

const A = '#5cb8ff', B = '#ffb35c', BASE = { slope: 20, veg: .05, rain: .9, loose: .95 };
const RAINWORD = (v) => (v < .35 ? '小雨' : v < .7 ? '大雨' : '暴雨'), VEGWORD = (v) => (v < .3 ? '少' : v > .7 ? '多' : '中等');
const VARS = {
  veg: { name: '植被', min: 0, max: 1, step: .05, a: 1, b: 0, word: VEGWORD, more: (v) => (v < .5 ? '植被少' : '植被多'), say: '植被越<b>少</b>，泥沙越多。', chip: '植被少' },
  slope: { name: '坡度', min: 5, max: 25, step: 1, a: 5, b: 25, word: (v) => `${v}°`, say: '坡越<b>陡</b>，泥沙越多。', chip: '坡度陡' },
  rain: { name: '雨', min: .1, max: 1, step: .05, a: .15, b: 1, word: RAINWORD, say: '雨越<b>大</b>，泥沙越多。', chip: '雨大' },
  loose: { name: '土质', min: 0, max: 1, step: .05, a: 0, b: 1, word: (v) => (v < .35 ? '紧实' : v > .65 ? '疏松' : '中等'), say: '土质越<b>疏松</b>，泥沙越多。', chip: '土质疏松' },
};
/** 两块坡和量杯。P[i]：{ slope, veg, rain, loose } */
function bench(names = ['甲', '乙']) {
  const { stage } = ctx; stage.base(); backdrop(); rig({ wide: 1.36, latMin: 10, latMax: 60 }); stage.home({ lat: 22, lon: -90, fit: .80, offY: 3.6 }, 1); stage.rig.target.set(0, .06, .15); table(); note(SIGN).classList.add('mid');
  const S = [plot(-1), plot(1)], o = { S, P: [{ ...BASE }, { ...BASE }], run: false, res: [null, null] };
  const top = (i) => [(i ? 1 : -1) * PL.gap, Math.tan(o.P[i].slope * Math.PI / 180) * 1.25 + .16, -.62], T = names.map((n, i) => stage.label({ text: n, cls: 'zone', color: i ? B : A, at: (v) => v.set(...top(i)) }));
  const read = names.map((n, i) => stage.label({ html: '', cls: `cupread ${i ? 'l' : 'r'}`, low: true, at: (v) => v.set((i ? 1 : -1) * (PL.gap - PL.cup.r * 1.2), PL.y + .22, PL.cup.z) }));
  const show = (i, w, g) => { read[i].el.firstChild.innerHTML = `<span>水</span><b style="color:#8fd0ff">${Math.round(w)}</b><span>泥沙</span><b style="color:#f2b56a">${Math.round(g)}</b>`; };
  o.name = (i, t) => T[i].set(t);
  o.look = () => S.forEach((s, i) => s.look(o.P[i]));
  o.clear = () => { o.run = false; stage.tween('pour', 0, () => {}); S.forEach((s, i) => { s.rain.amount(0); s.m.set({ uRun: 0, uErode: 0, uWet: 0 }); s.cup.put(0, 0, 0, 0); show(i, 0, 0); }); o.res = [null, null]; };
  o.calc = (i) => erode(o.P[i]);
  /** 下一场雨，dur 秒。完了调用 done(结果) */
  o.pour = (done, dur = 7) => {
    o.clear(); o.run = true; const R = [0, 1].map((i) => o.calc(i));
    stage.tween('pour', dur, (t) => { S.forEach((s, i) => { const r = R[i], on = clamp(t * 8, 0, 1) * clamp((1 - t) * 10, 0, 1), k = clamp((t - .08) / .92, 0, 1); s.rain.amount(on * clamp(.12 + .88 * o.P[i].rain, 0, 1)); s.m.set({ uRun: clamp((t - .06) * 8, 0, 1) * clamp((1 - t) * 8, .12, 1) * clamp(r.water / 70, .12, 1), uErode: k * clamp(r.sand / 62, 0, 1), uMud: clamp(r.muddy * 1.25, 0, 1), uWet: clamp(t * 4, 0, 1) }); s.cup.put(r.water * k, r.sand * k, r.muddy, on * clamp(r.water / 60, .1, 1)); show(i, r.water * k, r.sand * k); }); },
      { easing: (t) => t, done() { o.run = false; o.res = R; if (done) done(R); } });
  };
  o.look(); o.clear(); return o;
}

function experiment() {
  const { stage, shell } = ctx, o = bench(); let key = 'veg'; const box = h('div.verdict'), chips = h('div.chips', null, ...Object.keys(VARS).map((k) => h('div', null, h('span', null, VARS[k].name), h('b', null, '还没试')))); stage.overlay(chips);
  const holder = h('div.grid'), ask = () => { box.className = 'verdict'; box.innerHTML = `这次只改<b>${VARS[key].name}</b>，别的条件两边一样。点“下雨”，比一比两杯水。`; };
  const setup = () => { o.clear(); o.P = [{ ...BASE }, { ...BASE }]; const V = VARS[key]; o.P[0][key] = V.a; o.P[1][key] = V.b; o.look();
    const s = [0, 1].map((i) => slider({ label: `${i ? '乙' : '甲'}的${V.name}`, min: V.min, max: V.max, step: V.step, value: o.P[i][key], color: i ? B : A, format: V.word, onInput: (v) => { if (o.run || o.res[0]) { o.clear(); ask(); } o.P[i][key] = v; o.look(); } })); holder.replaceChildren(...s); ask(); };
  const seg = segmented(Object.keys(VARS).map((k) => [k, VARS[k].name]), key, (k) => { key = k; setup(); });
  const go = button('下雨', () => { const k = key; box.className = 'verdict'; box.textContent = '同样的时间，看量杯里的水和泥沙。'; o.pour((r) => { const V = VARS[k], d = r[0].sand - r[1].sand; if (Math.abs(o.P[0][k] - o.P[1][k]) < V.step * .9) { box.innerHTML = '两边条件一样，结果也一样。把一边调一调再试。'; return; } if (Math.abs(d) < 1.5) { box.innerHTML = '两边差得不多。把差别调大一些再试。'; return; } box.className = 'verdict in'; box.innerHTML = `<b>${d > 0 ? '甲' : '乙'}</b>杯泥沙多。${V.say}`; const c = chips.children[Object.keys(VARS).indexOf(k)]; c.classList.add('done'); c.lastChild.textContent = `${V.chip}，更浑`; }); }, { kind: 'primary' });
  shell.controls(box, seg, holder, go); setup(); window.__bench = o; return shell.on('reset', () => { setup(); });
}

/** 光秃秃的坡和长满草木的坡，淋同一场雨 */
function first() {
  const { shell } = ctx, o = bench(), box = h('div.verdict'); o.P[0].veg = 1; o.P[1].veg = 0; o.look();
  const go = () => { box.innerHTML = '两个坡一样陡，土也一样。甲长满草木，乙光秃秃。'; o.pour(() => { box.innerHTML = '甲的草木挡住雨点、固定泥土，水慢慢渗进地里。乙流下来的<b>水多、泥沙也多</b>。'; }, 8); };
  shell.controls(box, button('再下一场雨', go, { kind: 'primary', icon: 'play' })); go(); return shell.on('reset', go);
}

// [名字, 说明, 左边的名字, 右边的名字, 左边的条件, 右边的条件]。每个原因都用一场雨演示
const CAUSES = [
  ['土质疏松', '黄土颗粒细小、结构<b>疏松</b>，容易被水冲走。', '紧实的土', '疏松的黄土', { loose: .05 }, {}], ['夏季多暴雨', '雨水又急又大，<b>冲刷力强</b>。', '小雨', '暴雨', { rain: .2 }, { rain: 1 }], ['坡陡沟深', '坡越<b>陡</b>，水流得越快，冲刷越强。', '缓坡', '陡坡', { slope: 6 }, { slope: 25 }],
  ['毁林开荒', '砍掉树木去种地，地面<b>没有了保护</b>。', '有树林', '砍掉树林', { veg: 1 }, { veg: .02 }], ['过度放牧', '草被吃光、踩坏，<b>泥土露了出来</b>。', '草地完好', '草被吃光', { veg: .46 }, { veg: .06 }], ['陡坡种地', '翻松的陡坡，一下雨<b>泥土就往下流</b>。', '没有开垦', '开垦以后', { slope: 25, veg: .46, loose: .6 }, { slope: 25, veg: .10, loose: 1 }]];
function causes() {
  const { shell } = ctx, o = bench(['', '']), box = h('div.verdict'), B = CAUSES.map((C, i) => button(C[0], () => show(i)));
  const show = (i) => { const [, why, a, b, A0, B0] = CAUSES[i]; B.forEach((x, k) => x.classList.toggle('on', k === i)); o.clear(); o.P = [{ ...BASE, ...A0 }, { ...BASE, ...B0 }]; o.look(); o.name(0, a); o.name(1, b); box.innerHTML = why; o.pour(null, 7); };
  shell.controls(box, h('div.causes', null, h('p', { style: { color: '#8fd0ff' } }, '自然原因'), h('p', { style: { color: '#ffc27a' } }, '人为原因'), ...[0, 3, 1, 4, 2, 5].map((i) => B[i]))); show(0); return shell.on('reset', () => show(0));
}

function cure() {
  const { stage, shell } = ctx, o = bench(['治理前', '治理后']), on = { grass: false, terrace: false, dam: false }, box = h('div.verdict'); o.P = [{ ...BASE, veg: 0 }, { ...BASE, veg: 0 }]; o.look();
  o.calc = (i) => { const r = erode(o.P[0]); return i ? treat(r, on) : r; };
  const u = o.S[1].m.u, go = (k, name, uni) => toggle(name, false, (v) => { on[k] = v; const a = u[uni] ? u[uni].value : o.P[1].veg; o.clear(); stage.tween(`cure${k}`, .9, (t) => { const x = lerp(a, v ? 1 : 0, t); if (k === 'grass') { o.P[1].veg = x * .95; o.look(); } else u[uni].value = x; }, { done: pour }); });
  const pour = () => { box.className = 'verdict'; box.textContent = '下雨了，比一比两个量杯。'; u.uSiltUp.value = 0; if (on.dam) stage.tween('siltup', 6, (t) => { u.uSiltUp.value = t * .999; }, { delay: .6 }); o.pour((r) => { const n = Object.values(on).filter(Boolean).length, cut = Math.round((1 - r[1].sand / r[0].sand) * 10); box.className = 'verdict'; box.innerHTML = !n ? '还没有治理，两杯一样浑。点下面的办法看变化。' : cut >= 10 ? '泥沙几乎都留在了坡上和沟里。' : `泥沙减少了<b>大约${'一二三四五六七八九'[cut - 1]}成</b>（示意）。`; }, 6); };
  shell.controls(box, go('grass', '植树种草', null), go('terrace', '修梯田', 'uTerr'), go('dam', '打坝淤地', 'uDam'), button('再下一场雨', pour, { kind: 'primary' })); pour();
}

function flat(step) {
  const t = (x, y, s, o) => text(x, y, s, { size: 34, w: 700, ...o });
  const one = (x0, green, name, sub, terr) => { const y0 = 560, pts = terr ? `M${x0} 240H${x0 + 70}V304H${x0 + 170}V368H${x0 + 270}V432H${x0 + 370}V496H${x0 + 470}V${y0}` : `M${x0} 240L${x0 + 470} ${y0}`; let d = `<path d="${pts}V620H${x0}Z" fill="#dcbf93" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
    for (let i = 0; i < 12; i++) d += line(x0 + 20 + i * 38, 112 + (i % 3) * 20, x0 + 10 + i * 38, 156 + (i % 3) * 20, '#4b9bd6', 4); const at = (k) => [x0 + 470 * k, 240 + (y0 - 240) * k];
    if (green) for (const k of [.1, .28, .46, .64, .82]) { const [x, y] = at(k); d += `<path d="M${x} ${y + 4}V${y - 36}" stroke="#6b4a2f" stroke-width="7"/><circle cx="${x}" cy="${y - 54}" r="28" fill="#5c9a3e"/>`; } else if (!terr) d += arrow([[x0 + 110, 280], [x0 + 400, 478]], { c: '#a86a1c', w: 9, head: 32 });
    const w = terr ? 52 : green ? 50 : 104, s = terr ? 10 : green ? 4 : 40; return d + `<path d="M${x0 + 340} 660V800H${x0 + 460}V660" fill="none" stroke="${INK}" stroke-width="4"/><rect x="${x0 + 343}" y="${798 - w}" width="114" height="${w - s}" fill="${green || terr ? '#a9d4ec' : '#c99a58'}"/><rect x="${x0 + 343}" y="${798 - s}" width="114" height="${s}" fill="#8a5a2c"/>${t(x0 + 190, 700, name)}${text(x0 + 190, 750, sub, { size: 30 })}`; };
  const c = step === 3; return svg(one(90, !c, c ? '坡地' : '植被多', c ? '水和泥沙多' : '水少，泥沙少') + one(700, false, c ? '梯田' : '植被少', c ? '水和泥沙少' : '水多，泥沙多', c) + t(630, 60, c ? '修梯田前后对比' : '同样的坡、同样的雨，只有植被不同', { size: 38 }) + text(1190, 880, SIGN, { size: 28, c: SOFT, anchor: 'end' }));
}

export default {
  title: '水土流失对照实验', card: '水土流失<br>对照实验', question: '改一改坡、雨、土和植被，比较流走的泥沙', flat,
  steps: [
    { title: '同样一场雨，\n光秃秃的坡水更浑', text: '', enter: first },
    { title: '一次只改一个条件，\n比较两杯水', text: '', enter: experiment },
    { title: '黄土高原\n水土流失的原因', text: '<p>点一个原因，看它的演示。</p>', enter: causes },
    { title: '种树、修梯田、打坝，\n把水和土留住', text: '<p>左边是治理前。给右边加上办法。</p>', enter: cure },
  ],
};
