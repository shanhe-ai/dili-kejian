import { h, button, slider, segmented, toggle, grid } from '../../../shared/shell/ui.js';
import { ctx, verdict, chips, note, backdrop } from '../common.js';
import { spin } from '../core.js';
import { vortex, vrig, VIEWS, R } from '../vortex.js';
import { vplan, vsect, vfig, svg, SIGN_T, text } from '../vflat.js';
import { board } from '../parts.js';

let flatFn = null;
const flat = () => (flatFn ? flatFn() : svg(''));
const NAME = { low: '气旋', high: '反气旋' }, HEMI = { N: '北半球', S: '南半球' }, TURN = { 1: '逆时针', '-1': '顺时针' };
const start = (o, rigo) => { const { stage } = ctx; backdrop(); vrig(rigo); const m = vortex(o); m.note = note(); return m; };
const look = (m, v, dur = 1.1) => { ctx.stage.view(VIEWS[v], dur); m.to({ cut: v === 'cut' ? 0 : R + .1, veil: v === 'top' ? m.topVeil || .3 : 1 }, dur, { key: 'cut' }); };
const north = (m) => ctx.stage.label({ html: '<b>北</b><i></i>', cls: 'north', place: true, at: (v) => m.at(-R * .74, .02, -R * .74, v) });
/** 视角按钮 */
const viewSeg = (m, v = 'd3', st = {}) => segmented([['d3', '立体'], ['top', '俯视'], ['cut', '剖面']], v, (x) => { st.v = x; look(m, x); });

/** 低压、高压各一步：水平气流、垂直气流、天气，一层一层放出来，也可以单独开关 */
function lab(type) {
  const low = type === 'low';
  return {
    title: low ? '低压中心：\n空气流入、上升，\n多阴雨' : '高压中心：\n空气下沉、流出，\n多晴朗', text: '',
    enter() {
      const { stage, shell } = ctx, m = start({ type, h: 0, v: 0, wx: 0 }), say = verdict(), on = { h: 0, v: 0, w: 0 }, K = ['h', 'v', 'w'], wx = board(low ? 'rain2' : 'sunny', low ? '低压中心' : '高压中心'); stage.home(VIEWS.d3, 0); north(m); wx.style.opacity = 0;
      const TXT = { h: low ? '<b>水平气流</b>：四周气压高，空气从四周流向中心，<b>辐合</b>。北半球呈逆时针旋转。' : '<b>水平气流</b>：中心气压高，空气从中心流向四周，<b>辐散</b>。北半球呈顺时针旋转。', v: low ? '<b>垂直气流</b>：空气在中心聚集，被迫<b>上升</b>。' : '<b>垂直气流</b>：近地面空气向外流走，上空的空气<b>下沉</b>补充。', w: low ? '<b>天气</b>：上升的空气降温，水汽凝结，多<b>阴雨</b>。这样的天气系统叫<b>气旋</b>。' : '<b>天气</b>：下沉的空气增温，水汽不易凝结，多<b>晴朗</b>。这样的天气系统叫<b>反气旋</b>。' };
      const put = (k, v) => { on[k] = v ? 1 : 0; bs[k].put(v); if (k === 'w') { m.weather(v ? 1 : 0, 1.8); wx.style.opacity = v ? 1 : 0; } else m.to({ [k]: on[k] }, 1, { key: 'on' + k }); if (v) say.set(TXT[k]); if (shell.flat) shell.redrawFlat(); };
      const bs = { h: toggle('水平气流', false, (v) => { stop(); put('h', v); }), v: toggle('垂直气流', false, (v) => { stop(); put('v', v); }), w: toggle('天气', false, (v) => { stop(); put('w', v); }) }, stop = () => stage.tween('auto', 0, () => {});
      const step = (i) => { put(K[i], true); if (i < 2) stage.tween('auto', 4, () => {}, { done: () => step(i + 1) }); }, play = () => { stop(); K.forEach((k) => put(k, false)); say.set(`地面上的线是等压线，单位是百帕。中心气压${low ? '低' : '高'}，四周气压${low ? '高' : '低'}。`); stage.tween('auto', 1.8, () => {}, { done: () => step(0) }); };
      shell.controls(say, h('div.grid.c3', null, bs.h, bs.v, bs.w), viewSeg(m), button('从头播放', play, { kind: 'primary', icon: 'play' })); play(); flatFn = () => vfig(type, 'N', on); return () => { flatFn = null; };
    },
  };
}

const EX = [
  ['台风', 'low', '<b>台风</b>：热带海洋上强烈发展的气旋。中心气压很低，带来狂风、暴雨。', { arm: 1, eye: 1, cloud: 1, rain: 1, dark: .35, sea: 1 }, 'rain4', '台风影响时', { title: '台风：强烈发展的热带气旋', nums: [960, 980, 1000], sky: '狂风暴雨' }],
  ['伏旱', 'high', '<b>长江流域的伏旱</b>：七八月受副热带高压控制，盛行下沉气流，天气炎热干燥。', { dry: 1 }, 'sunny', '炎热干燥', { nums: null }],
  ['秋高气爽', 'high', '<b>北方的秋高气爽</b>：秋季受高压控制，空气下沉，天空晴朗。', { gold: 1 }, 'sunny', '晴朗凉爽'],
  ['冬季干冷', 'high', '<b>冬季的干冷天气</b>：亚洲高压（蒙古、西伯利亚一带）强盛，受它控制的地方寒冷干燥。', { snow: 1 }, 'sunny', '寒冷干燥'],
];

export default {
  title: '气旋和反气旋', question: '低压中心多阴雨，高压中心多晴朗；南北半球旋转方向相反', flat,
  steps: [
    {
      title: '低压中心多阴雨，\n高压中心多晴朗', text: '<p>地面上的线是等压线，单位是百帕。</p>',
      enter() {
        const { stage, shell } = ctx, a = start({ type: 'low', x: -1.1, h: 0, v: 0, wx: 0 }, { wide: 2.16, y: .2 }), b = vortex({ type: 'high', x: 1.1, h: 0, v: 0, wx: 0 }), say = verdict(); stage.home({ ...VIEWS.d3, lat: 30, fit: .98, offY: 6 }, 0); let on = false;
        const wx = [['rain2', '低压中心', 'l'], ['sunny', '高压中心', 'r']].map(([w, t, c]) => { const e = board(w, t); e.classList.add('small', c); return e; }); flatFn = () => two(on);
        const play = () => { on = false; wx.forEach((e) => { e.style.opacity = 0; }); [a, b].forEach((m) => { m.to({ h: 0, v: 0 }, .3, { key: 'f' + m.type }); m.weather(0, .3); }); say.set('左边中心气压低，右边中心气压高。'); if (shell.flat) shell.redrawFlat(); stage.tween('auto', 1.8, () => {}, { done: () => { on = true; [a, b].forEach((m) => { m.to({ h: 1, v: 1 }, 1.6, { key: 'f' + m.type }); m.weather(1, 3); }); wx.forEach((e) => { e.style.opacity = 1; }); say.set('<b>低压中心</b>空气上升，水汽凝结，多阴雨。<b>高压中心</b>空气下沉，水汽不易凝结，多晴朗。'); if (shell.flat) shell.redrawFlat(); } }); };
        shell.controls(say, button('从头播放', play, { kind: 'primary', icon: 'play' })); play(); return () => { flatFn = null; };
      },
    },
    lab('low'), lab('high'),
    {
      title: '地转偏向力\n让气流旋转', text: '',
      enter() {
        const { stage, shell } = ctx, st = { type: 'low', hemi: 'N', k: 0 }, m = start({ type: 'low', wx: 0, v: 0, def: 0 }, { y: 0 }), say = verdict(); stage.home(VIEWS.top, 0); north(m); const turn = stage.label({ text: '', cls: 'turn', at: (v) => m.at(0, .02, R * .52, v) });
        const put = () => { const d = spin(st.type, st.hemi), no = st.k < .05; say.set(no ? '没有地转偏向力，空气直接从高压流向低压，<b>不旋转</b>。' : `<b>${HEMI[st.hemi]}的${NAME[st.type]}</b>：气流向${st.hemi === 'N' ? '右' : '左'}偏，呈<b>${TURN[d]}</b>旋转。`); turn.set(no ? '不旋转' : TURN[d]); if (shell.flat) shell.redrawFlat(); };
        const setK = (v) => { st.k = v; m.u.uDef.value = v; stage.touch(); put(); }, sl = slider({ label: '地转偏向力', min: 0, max: 1, step: .02, value: 0, format: (v) => (v < .05 ? '没有' : v > .97 ? '实际情况' : '减弱'), ends: ['没有', '实际情况'], onInput: (v) => { stage.tween('auto', 0, () => {}); setK(v); } });
        const s1 = segmented([['N', '北半球'], ['S', '南半球']], 'N', (v) => { st.hemi = v; m.set(st.type, v); put(); }), s2 = segmented([['low', '气旋'], ['high', '反气旋']], 'low', (v) => { st.type = v; m.set(v, st.hemi); put(); });
        shell.controls(say, s1, s2, sl, h('p.tip', null, '北半球用右手，南半球用左手：拇指指向中心垂直气流的方向（气旋向上，反气旋向下），四指弯曲的方向就是水平气流旋转的方向。')); put(); stage.tween('auto', 3.5, (t) => { setK(t); sl.set(t); }, { delay: 2.2 });
        flatFn = () => svg(vplan(st.type, st.hemi, { cx: 630, cy: 478, r: 350, k: st.k }) + SIGN_T(), st.k < .05 ? `${NAME[st.type]}：没有地转偏向力时` : `${HEMI[st.hemi]}的${NAME[st.type]}（俯视）`); return () => { flatFn = null; };
      },
    },
    {
      title: '南北半球，\n旋转方向相反', text: '<p>四种情况放在一起，从上往下看。</p>',
      enter() {
        const { stage, shell } = ctx; const Q = [['low', 'N', -1.08, -1.06], ['high', 'N', 1.08, -1.06], ['low', 'S', -1.08, 1.06], ['high', 'S', 1.08, 1.06]], ms = Q.map(([t, e, x, z], i) => (i ? vortex : start)({ type: t, hemi: e, x, z, k: .94, wx: 0, v: 0 }, { y: 0, wide: 1.08 })); ms.forEach((m) => m.tags.slice(0, 3).forEach((l) => l.show(false))); stage.home({ ...VIEWS.top, fit: .47 }, 0);
        const say = verdict(), tag = ms.map((m, i) => stage.label({ html: `${HEMI[Q[i][1]]}${NAME[Q[i][0]]}<b>${TURN[spin(Q[i][0], Q[i][1])]}</b>`, cls: 'four', at: (v) => m.at(0, .02, R * .60, v) }));
        const go = (i) => { const [t, e] = Q[i]; tag.forEach((l, k) => l.el.classList.toggle('on', k === i)); say.set(`<b>${HEMI[e]}的${NAME[t]}</b>：空气${t === 'low' ? '从四周流向中心' : '从中心流向四周'}，向${e === 'N' ? '右' : '左'}偏，呈<b>${TURN[spin(t, e)]}</b>旋转。中心空气${t === 'low' ? '上升，多阴雨' : '下沉，多晴朗'}。`); if (shell.flat) shell.redrawFlat(); };
        const bs = chips(Q.map(([t, e], i) => [HEMI[e] + NAME[t], i]), go); stage.onTap((l, x, y) => { let b = 0, d = 1e9; ms.forEach((m, i) => { const p = stage.project(m.at(0, 0, 0)), q = Math.hypot(p.x - x, p.y - y); if (q < d) { d = q; b = i; } }); bs.pick(b); });
        shell.controls(say, bs, h('p.tip', null, '也可以直接点图。同一半球，气旋和反气旋方向相反；同是气旋，南北半球方向相反。')); go(0);
        flatFn = () => svg(Q.map(([t, e], i) => `<g transform="translate(${i % 2 ? 640 : 60} ${i > 1 ? 480 : 86}) scale(.56)">${vplan(t, e, { cx: 500, cy: 300, r: 290, fs: 0, cs: 1.35 })}</g>` + text(i % 2 ? 1158 : 110, i > 1 ? 560 : 166, HEMI[e], { size: 32, w: 700 }) + text(i % 2 ? 1158 : 110, i > 1 ? 606 : 212, NAME[t], { size: 32, w: 700 }) + text(i % 2 ? 1158 : 110, i > 1 ? 652 : 258, TURN[spin(t, e)], { size: 32, w: 700, c: t === 'low' ? '#d8362f' : '#1f78c1' })).join('') + SIGN_T(), '气旋和反气旋的旋转方向'); return () => { flatFn = null; };
      },
    },
    {
      title: '气旋和反气旋\n带来的天气：例子', text: '',
      enter() {
        const { stage, shell } = ctx, m = start({ type: 'low', wx: 0 }), say = verdict(), w = board('rain4', ''); stage.home({ ...VIEWS.d3, lat: 34, offY: 4 }, 0); let cur = 0; const seg = { v: 'd3' }, X = (i) => EX[i][6] || {};
        const go = (i) => { cur = i; const [, t, s, l, id, n] = EX[i]; bs.forEach((b, k) => b.classList.toggle('on', k === i)); say.set(s); m.nums = X(i).nums === null ? [null, null, null] : X(i).nums || null; m.set(t); m.topVeil = i ? 0 : .85; m.weather(1, 1.6, l); look(m, seg.v, .9); w.put(id, n); if (shell.flat) shell.redrawFlat(); };
        const bs = EX.map(([n], i) => button(n, () => go(i))); shell.controls(say, grid(2, ...bs), viewSeg(m, 'd3', seg)); go(0); flatFn = () => vfig(EX[cur][1], 'N', { h: 1, v: 1, w: 1 }, X(cur).title || `${EX[cur][0]}：受${NAME[EX[cur][1]]}影响`, X(cur)); return () => { flatFn = null; };
      },
    },
  ],
};
const two = (w) => svg(`<g transform="translate(0 60) scale(.5)">${vplan('low', 'N', { cx: 640, cy: 500, r: 440, flow: w, fs: 58 })}</g><g transform="translate(630 60) scale(.5)">${vplan('high', 'N', { cx: 620, cy: 500, r: 440, flow: w, fs: 58 })}</g>${w ? vsect('low', { x: 40, y: 560, w: 570, h: 270 }) + vsect('high', { x: 650, y: 560, w: 570, h: 270 }) : ''}` + SIGN_T(892), '低压中心和高压中心（北半球）');
