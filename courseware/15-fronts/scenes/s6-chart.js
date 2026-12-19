import { h, button, slider, segmented, toggle } from '../../../shared/shell/ui.js';
import { ctx, verdict, note, chips, runner, grabPoint } from '../common.js';
import { MAPS, MX, MY, pressure, force, wind, weatherOf } from '../field.js';
import { chartBoard, chartFlat } from '../chart.js';
import { wxSvg } from '../wx.js';
import { clamp } from '../core.js';

let flatFn = null;
const flat = () => (flatFn ? flatFn() : '');
const FAKE = '虚构的示意图，不对应真实地点', FC = '#d8362f', WC = '#c96a00';
/** 画风向的三笔：水平气压梯度力 → 向右偏 → 读出风向 */
const strokes = (m, x, y, n, s = 0) => { const f = force(m, x, y, s), w = wind(m, x, y, s), o = []; if (n > 0) o.push({ at: [x, y], dir: f.dir, c: FC, t: n < 3 ? '水平气压梯度力' : '', beside: true, len: 1.5 }); if (n > 1) o.push({ at: [x, y], dir: w.dir, c: WC, t: n > 2 ? w.name : '风', len: 1.7 }); return o; };
const inside = (p) => [clamp(p[0], -MX + .25, MX - .25), clamp(p[1], -MY + .55, MY - .25)];
/** 图上一个可以点、可以拖的地点 */
function pin(B, get, go) {
  const { stage } = ctx; stage.rig.drag = false; stage.onTap((l, x, y) => { const p = B.pick(x, y); if (p) go(inside(p)); });
  grabPoint({ reach: 12, xy: () => stage.project(B.at(...get())), move(x, y) { const p = B.pick(x, y); if (p) go(inside(p)); } }); return () => { stage.rig.drag = true; };
}
/** 受什么天气系统影响、天气怎样 */
function situation(m, x, y, s = 0) {
  const w = weatherOf(m, x, y, s), near = m.c.map((c) => [c, Math.hypot((x - s - c[0]) / c[3], (y - c[1]) / c[4])]).sort((a, b) => a[1] - b[1])[0], N = { cold: '冷锋', warm: '暖锋', still: '准静止锋' };
  if (w.rain && w.rain !== 'low') return `位于<b>${N[w.rain]}${w.rain === 'cold' ? '锋后' : w.rain === 'warm' ? '锋前' : ''}的雨区</b>，阴雨`;
  if (w.rain === 'low' || (near[0][2] < -10 && near[1] < .6)) return '靠近<b>低压中心</b>，多阴雨'; if (near[0][2] > 8 && near[1] < .75) return '受<b>高压</b>控制，多晴朗'; return w.air ? `受<b>${w.air}</b>控制，${w.id === 'cloudy' ? '云较多' : '天气晴朗'}` : '在高压和低压之间';
}
const reading = (m, x, y, s) => { const w = wind(m, x, y, s), calm = w.k < 1.2; return `气压：约 ${Math.round(pressure(m, x, y, s))} 百帕<br>${calm ? '风：很小，等压线稀疏' : `风：<b>${w.name}</b>，${w.k > 11 ? '<b>风力大</b>，等压线密集' : w.k > 5 ? '风力中等' : '<b>风力小</b>，等压线稀疏'}`}<br>天气：${situation(m, x, y, s)}`; };

// 会移动的天气系统。at：甲地一开始的位置
const MOVE = {
  cold: ['冷锋', [1.4, .9], '冷锋向东移动，经过甲地时降温、下雨，过后转晴。'], warm: ['暖锋', [2.0, -.4], '暖锋向东移动，雨先到，锋过以后升温、转晴。'], cyclone: ['锋面气旋', [2.7, -.1], ''],
};
/** 天气系统向东移动，下面一条显示甲地的天气先后怎样变。两步共用 */
function travel(keys, intro) {
  return function enter() {
    const { stage, shell } = ctx; stage.setInset({ bottom: 10.8 + 16 }); const B = chartBoard({ lat: 58, fit: 1.34 }), nt = note(FAKE); nt.classList.add('up'); let key = keys[0], m = MAPS[key], s = 0, at = MOVE[key][1].slice(), rain = true, air = true, field = false, now = '';
    const N = 13, row = h('div.trip-row'), head = h('b'), bar = h('div.trip-now'), strip = stage.overlay(h('div.trip', null, h('div.trip-head', null, h('span', null, '甲地的天气，从左到右是时间先后'), head), row)), say = verdict();
    const opt = () => ({ s, pts: [['甲', ...at]], rain, air, field }), paint = () => { B.show(m, opt()); if (shell.flat) shell.redrawFlat(); };
    const cells = () => { row.replaceChildren(...Array.from({ length: N }, (_, i) => { const w = weatherOf(m, ...at, m.v * (i + .5) / N); return h('i', { class: w.air === '暖气团' ? 'w' : 'c', html: wxSvg(w.id) }); }), bar); };
    const tell = () => { const w = weatherOf(m, ...at, s), t = `${w.air}控制，${w.rain ? '有雨' : w.id === 'cloudy' ? '多云' : w.air === '暖气团' ? '晴暖' : '晴冷'}`; bar.style.left = `${s / m.v * 100}%`; if (t !== now) { now = t; head.textContent = t; say.set(`${intro || MOVE[key][2]}<br>现在甲地：<b>${t}</b>`); } };
    const go = (v) => { s = v; sl.set(v); paint(); tell(); }, place = (p) => { at = p; now = ''; cells(); paint(); tell(); }, run = runner('播放', { from: 0, to: 1, rate: 1 / 13, get: () => s / m.v, set: (v) => go(v * m.v) });
    const sl = slider({ label: '时间', min: 0, max: 1, step: .01, value: 0, format: () => '', ends: ['现在', '以后'], onInput: (v) => { run.stop(); go(v * m.v); } }), raw = sl.set; sl.set = (v) => raw(v / m.v);
    const tg = h('div.grid.c3', null, toggle('雨区', true, (v) => { rain = v; B.sky(v ? .6 : 0, .5); paint(); }), toggle('冷和暖', true, (v) => { air = v; paint(); }), toggle('风', false, (v) => { field = v; paint(); })), off = pin(B, () => at, place);
    const use = (k) => { key = k; m = MAPS[k]; at = MOVE[k][1].slice(); s = 0; now = ''; cells(); paint(); run.play(0, 1.2); tell(); }; const sg = keys.length > 1 ? segmented(keys.map((k) => [k, MOVE[k][0]]), key, use) : null;
    shell.controls(say, sg, tg, sl, run); B.sky(.6, 0); use(key); flatFn = () => chartFlat(m, opt(), `${MOVE[key][0]}向东移动`); return () => { flatFn = null; off(); };
  };
}

export default {
  title: '读天气图', question: '点等压线图上的任意一处，看气压、风向和天气', flat,
  steps: [
    {
      title: '从等压线\n画出风向：三步', text: '<p>北半球的一幅海平面等压线图。甲地可以拖动。</p>',
      enter() {
        const { stage, shell } = ctx, B = chartBoard(), m = MAPS.pair, say = verdict(); note(FAKE); let n = 0, at = [0, 0];
        const T = () => { const w = wind(m, ...at); return ['甲地在高压和低压之间。', '<b>第一步</b>：画水平气压梯度力。垂直于等压线，从高压指向低压。', '<b>第二步</b>：北半球向右偏。近地面的风受地转偏向力和摩擦力影响，斜穿等压线。', `<b>第三步</b>：看风从哪里来。从${w.name.slice(0, -1)}方吹来，是<b>${w.name}</b>。`]; }, o = () => ({ pts: [['甲', ...at]], arrows: strokes(m, ...at, n) });
        const go = (k) => { n = k; say.set(T()[k]); B.show(m, o()); if (k) bs.pick(k - 1, true); if (shell.flat) shell.redrawFlat(); }, auto = (k) => stage.tween('auto', k === 1 ? 1.6 : 3.6, () => {}, { done: () => { go(k); if (k < 3) auto(k + 1); } });
        const bs = chips([['① 画水平气压梯度力', 1], ['② 向右偏', 2], ['③ 读出风向', 3]], (k) => { stage.tween('auto', 0, () => {}); go(k); }, { cols: 1, first: -1 }), off = pin(B, () => at, (p) => { at = p; stage.tween('auto', 0, () => {}); go(n || 3); });
        shell.controls(say, bs, button('从头播放', () => { go(0); auto(1); }, { kind: 'primary', icon: 'play' })); go(0); auto(1); flatFn = () => chartFlat(m, o(), '海平面等压线图'); return () => { flatFn = null; off(); };
      },
    },
    {
      title: '点图上任意一处，\n读出气压、风和天气', text: '',
      enter() {
        const { stage, shell } = ctx, B = chartBoard(); note(FAKE); let key = 'dense', at = [-2.2, .2], all = false; const say = verdict(), START = { dense: [-2.2, .2], still: [1.6, .9] }; let m = MAPS[key];
        const o = () => ({ pts: [['', ...at]], arrows: wind(m, ...at).k < 1.2 ? [] : strokes(m, ...at, 3), field: all, rain: key === 'still' && sky.state }), go = (p) => { at = p; say.set(reading(m, ...at)); B.show(m, o()); if (shell.flat) shell.redrawFlat(); }, off = pin(B, () => at, (p) => { stage.tween('tour', 0, () => {}); go(p); });
        const sky = toggle('云和雨', false, (v) => { B.sky(v ? 1 : 0); go(at); }), sg = segmented([['dense', '高压和低压'], ['still', '准静止锋']], key, (k) => { stage.tween('tour', 0, () => {}); key = k; m = MAPS[k]; go(START[k]); });
        shell.controls(say, sg, h('div.grid.c2', null, toggle('各地的风', false, (v) => { all = v; go(at); }), sky), h('p.tip', null, '可以点，也可以按住圆点拖动。红色箭头是水平气压梯度力，橙色箭头是风。')); go(at);
        const P = [[-2.2, .2], [1.8, .4], [4.2, -2.6], [-4.0, .9], [-2.2, .2]]; stage.tween('tour', 12, (t) => { const q = t * 4, i = Math.min(3, Math.floor(q)), k = Math.min(1, Math.max(0, (q - i - .55) / .45)), e = k * k * (3 - 2 * k); go([P[i][0] + (P[i + 1][0] - P[i][0]) * e, P[i][1] + (P[i + 1][1] - P[i][1]) * e]); }, { easing: (t) => t, delay: 2 });
        flatFn = () => chartFlat(m, o(), '海平面等压线图'); return () => { flatFn = null; off(); };
      },
    },
    {
      title: '锋面出现在\n低压槽里', text: '',
      enter() {
        const { stage, shell } = ctx, B = chartBoard(), m = MAPS.cold, say = verdict(); note(FAKE); let k = 0;
        const T = ['<b>低压槽</b>：等压线从低压中心向外弯曲突出的地方。槽里的气压比两侧低。', '<b>气流</b>：槽线两侧的空气都向槽线流动，冷暖空气在这里相遇。', '<b>锋</b>：锋线就画在槽线上。三角形是冷锋的符号，指向锋前进的方向；斜线是雨区。'], O = () => [{ sym: false, trough: true }, { sym: false, trough: true, field: true }, { rain: true, air: true, field: true }][k];
        const go = (i) => { k = i; bs.pick(i, true); say.set(T[i]); B.show(m, O()); B.sky(i > 1 ? .7 : 0, 1.6); if (shell.flat) shell.redrawFlat(); }, auto = (i) => stage.tween('auto', 4.2, () => {}, { done: () => { go(i); if (i < 2) auto(i + 1); } });
        const bs = chips([['① 找到低压槽', 0], ['② 看两侧的气流', 1], ['③ 画出锋线', 2]], (i) => { stage.tween('auto', 0, () => {}); go(i); }, { cols: 1 }); shell.controls(say, bs, button('从头播放', () => { go(0); auto(1); }, { kind: 'primary', icon: 'play' })); go(0); auto(1); flatFn = () => chartFlat(m, O(), ['低压槽', '两侧的空气流向槽线', '锋面出现在低压槽里'][k]); return () => { flatFn = null; };
      },
    },
    { title: '锋向东移动，\n甲地的天气跟着变', text: '<p>可以换一种锋，也可以拖动甲地。</p>', enter: travel(['cold', 'warm']) },
    { title: '锋面气旋：\n暖锋、冷锋\n先后经过甲地', text: '<p>低压中心东侧是暖锋，西侧是冷锋，中间是暖气团。</p>', enter: travel(['cyclone'], '北半球的气旋逆时针旋转，带着两条锋一起移动。') },
  ],
};
