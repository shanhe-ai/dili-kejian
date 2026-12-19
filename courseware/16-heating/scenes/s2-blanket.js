import { h, grid, slider, segmented, readout } from '../../../shared/shell/ui.js';
import { chart, chartSvg, rule } from '../../../shared/charts/charts.js';
import { ctx, C, P, SIGN, note, verdict, reflat, playback } from '../common.js';
import { world, view } from '../world.js';
import { arrow } from '../flow.js';
import { svg, text, line, fat, sunSvg, moonSvg } from '../flat.js';
import { dayTemps, hourTemp, range, fluxes, sunAt, clamp } from '../calc.js';

// 横轴从正午到第二天正午，夜晚在中间。第 i 格是 (12 + i) 时
const hour = (i) => (12 + i) % 24, turn = (a) => Array.from({ length: 25 }, (_, i) => a[hour(i)]), num = (v) => v.toFixed(1).replace('-', '−').replace('−0.0', '0.0');
const AXIS = { values: Array.from({ length: 25 }, (_, i) => hour(i)), ticks: Array.from({ length: 13 }, (_, i) => [i * 2, hour(i * 2) === 0 ? 24 : hour(i * 2)]), name: '', line: true };
const BAND = [{ from: 6, to: 18, text: '夜晚', color: '#33435c' }], MILD = { min: 0, max: 30, step: 5 }, COOL = { min: -5, max: 20, step: 5 };
const CLEAR = '#d8362f', CLOUDY = '#1f78c1';
const S = { flat: null, night: false };

/** 上面是田野，下面是气温曲线；时间同时推动两边 */
function dayNight({ t = 9, cloud = 0, gas = 1, mean = 15, axis = MILD, lines = [], main = true, arrows = true } = {}) {
  const { stage, shell } = ctx, o = { t, cloud, gas, mean, smoke: 0 }; shell.app.classList.add('with-chart'); const inset = () => stage.setInset({ bottom: 10.8 + 53.6 }); inset(); stage.own({ remove() { shell.app.classList.remove('with-chart'); stage.setInset({}); } });
  const w = world('plain', { cloud, alt: .70 }); view({ lat: 7, lon: -86, fit: 1.72, target: [0, .37, 0], wide: 1, range: 20 }, 0); stage.rig.max = 1.9; note();
  const temps = () => turn(dayTemps(o)), c = chart({ x: AXIS, temp: temps(), tAxis: axis, w: 1260, h: 500, dots: false, lines }); c.bands(BAND); if (!main) c.hide(); stage.overlay(h('div.low-chart', null, c)); const bar = rule(t, ''); c.marks(bar); o.chart = c; o.w = w;
  const A = {}, L = {}; if (arrows) for (const [k, x, up, col, n, bg] of [['sun', -.92, 0, 'sun', '太阳辐射', '#ffe9ad'], ['up', -.12, 1, 'ground', '地面辐射', '#ffd2bf'], ['back', .62, 0, 'air', '大气逆辐射', '#eadcff']]) { A[k] = arrow({ pts: up ? [[x, .03, .4], [x, .62, .4]] : [[x - (k === 'sun' ? .12 : 0), k === 'sun' ? .90 : .62, .4], [x, .04, .4]], w: .1, color: C[col] }); L[k] = stage.label({ text: n, cls: 'tag sm r', color: bg, textColor: C.dark, place: true, at: (v) => v.set(x + .06, .34, .4) }); }
  o.set = (i) => {
    o.t = i; const H = hour(i), T = hourTemp(o.T, i), s = sunAt(H), alt = (H - 6) / 12; w.day(clamp(s * 2.6 + .04)); const d = s > 0; w.sun(d ? .06 + .88 * alt : .86, d ? .60 - .46 * s : .20, d, !d); w.sunDir = d ? [-Math.cos(alt * Math.PI), Math.max(.2, s), .45] : [.4, .8, .4];
    const f = fluxes(H, T, o); for (const [k, v] of [['sun', f.sun], ['up', f.up], ['back', f.back]]) if (A[k]) { A[k].set({ w: v * .0016 }); L[k].show(v > 4); } w.frost(axis === COOL ? clamp(-T * 1.1 + .1) * (hour(i) < 9 || hour(i) > 18 ? 1 : 0) : 0); bar.at = i; c.redraw(); if (o.on) o.on(i, T); stage.touch();
  };
  o.calc = (d = 0) => { o.T = temps(); w.cloud(o.cloud); c.set({ temp: o.T }, d); o.set(o.t); S.flat = { temp: o.T, axis, lines, mean }; reflat(); };
  /** 只换天空，不动曲线 */
  o.sky = (x) => { o.cloud = x; o.T = temps(); w.cloud(x); o.set(o.t); };
  // 手指在曲线图上左右拖，时间跟着走
  const box = c.parentNode, move = (e) => { const a = c.xAt(0), z = c.xAt(24); if (o.onDrag) o.onDrag(); o.set(clamp((e.clientX - a) / (z - a)) * 24); }; let pid = null; box.style.touchAction = 'none';
  box.addEventListener('pointerdown', (e) => { pid = e.pointerId; box.setPointerCapture(pid); move(e); }); box.addEventListener('pointermove', (e) => { if (e.pointerId === pid) move(e); }); for (const k of ['pointerup', 'pointercancel']) box.addEventListener(k, () => { pid = null; });
  o.T = temps();
  /** 从第 a 格放到第 b 格 */
  o.player = (a, b, sec, label = '播放一昼夜', draw, done) => { const p = playback({ label, sec, draw: (k) => { const i = a + (b - a) * k; o.set(i); if (draw) draw(i); }, done }); o.onDrag = () => { p.stop(); if (done) done(); }; return p; };
  S.flat = { temp: main ? o.T : null, axis, lines, mean }; o.set(t); return o;
}
const two = (mean = 15) => [turn(dayTemps({ mean, cloud: 0 })), turn(dayTemps({ mean, cloud: 1 }))];
/** 月球表面的温度：国内教材通用的一组数值 */
const MOON = { hot: '约 127 ℃', cold: '约 −183 ℃' };
/** 平面图：地球和月球的辐射途径对比。白天、夜晚跟着按钮变 */
function compare() {
  const n = S.night, r = range(two()[0]), G = 640, top = 250, L = { size: 32, w: 700, halo: true }, T = []; let s = '';
  const panel = (x, name, ground, fill, temps) => {
    s += `<rect x="${x}" y="84" width="590" height="${G - 84}" fill="${n ? '#dfe5ee' : '#f5f8fb'}"/>`; T.push(text(x + 295, 46, `${name} · ${n ? '夜晚' : '白天'}`, { size: 36, w: 700 }));
    return () => { s += `<rect x="${x}" y="${G}" width="590" height="50" fill="${fill}"/>` + line(x, G, x + 590, G, P.ink, 4); T.push(text(x + 295, G + 26, ground, { size: 30, w: 700 }));
      temps.forEach(([t, v, c, bg], i) => { const on = (i === 1) === n, X = x + i * 300; s += `<g opacity="${on ? 1 : .45}"><rect x="${X}" y="708" width="290" height="136" rx="16" fill="${bg}" stroke="${on ? c : P.soft}" stroke-width="${on ? 5 : 2}"/>` + text(X + 145, 740, t, { size: 30 }) + text(X + 145, 798, v, { size: 46, w: 700, c }) + '</g>'; }); };
  };
  const e = panel(30, '地球：有大气', '地面', '#dcbf93', [['白天（晴天最高）', `约 ${Math.round(r.max)} ℃`, P.hot, '#ffe9df'], ['夜晚（晴天最低）', `约 ${Math.round(r.min)} ℃`, P.cold, '#dcebfa']]);
  s += `<rect x="30" y="${top}" width="590" height="${G - top}" fill="${n ? '#c3d6e8' : '#d8eafa'}"/>` + line(30, top, 620, top, '#4f6f94', 3, '14 9'); T.push(text(610, top - 24, '大气上界', { size: 30, c: P.soft, anchor: 'end' }));
  if (n) s += moonSvg(560, 150, 30); else {
    s += sunSvg(82, 140, 28) + fat([[104, 184], [150, 312]], 46, P.sun) + fat([[178, 306], [262, 168]], 17, P.sun) + fat([[160, 322], [222, G - 3]], 24, P.sun);
    T.push(text(134, 122, '太阳辐射', { ...L, c: P.sun, anchor: 'start' }), text(276, 190, '反射和散射', { ...L, c: P.sun, anchor: 'start' }), text(192, 350, '被大气削弱', { ...L, c: P.sun, anchor: 'start' }), text(140, 560, '到达地面', { ...L, c: P.sun }));
  }
  s += fat([[390, G - 3], [390, 330]], n ? 40 : 46, P.ground) + fat([[530, 330], [530, G - 3]], n ? 30 : 34, P.air); T.push(text(390, 560, '地面辐射', { ...L, c: P.ground }), text(526, 440, '大气逆辐射', { ...L, c: P.air })); e();
  const m = panel(640, '月球：几乎没有大气', '月面', '#b9bdc6', [['白天', MOON.hot, P.hot, '#ffe9df'], ['夜晚', MOON.cold, P.cold, '#dcebfa']]);
  if (!n) { s += sunSvg(692, 140, 28) + fat([[714, 184], [846, G - 3]], 46, P.sun); T.push(text(744, 122, '太阳辐射', { ...L, c: P.sun, anchor: 'start' }), text(830, 420, '直达月面', { ...L, c: P.sun, anchor: 'start' })); } else T.push(text(800, 440, '没有大气逆辐射', { ...L, c: P.air }));
  s += fat([[1080, G - 3], [1080, 130]], n ? 20 : 46, P.ground); T.push(text(1080, 560, '月面辐射', { ...L, c: P.ground }), text(1044, 240, '直接射向宇宙空间', { ...L, c: P.ground, anchor: 'end' })); m();
  return svg(s + T.join('') + text(630, 882, `${SIGN}；地球为模型的晴天气温，月球为赤道附近的大致数值`, { size: 28, c: P.soft }));
}
/** 平面图：气温日变化曲线，和试卷上的样子一致 */
const diagram = (i) => { if (i === 4) return compare(); const [a, b] = two(i === 3 ? 4.5 : 15), L = (n, v, c, at, side) => ({ name: n, values: v, color: c, at, side, dots: false }); return chartSvg({ x: { ...AXIS, name: '时' }, temp: i === 1 && S.flat ? S.flat.temp : a, tAxis: i === 3 ? COOL : MILD, dots: false, bands: BAND, title: i === 1 ? '气温的日变化' : '晴天和阴天气温的日变化', note: '模型示意', lines: i === 1 ? [] : [L('晴天', a, CLEAR, 5, -1), L('阴天', b, CLOUDY, 4, 1)] }); };
let cur;
/** 晴天、阴天两条曲线。draw(i) 画到第 i 格；done() 画全并写上名字 */
function race(o) {
  const [a, b] = two(o.mean), ls = (p) => [{ name: '', values: a, color: CLEAR, dots: false, p }, { name: '', values: b, color: CLOUDY, dots: false, p }]; o.chart.hide();
  return { a, b, draw(i) { const q = ls(i < 24 ? i : undefined); if (i > 6) Object.assign(q[0], { name: '晴天', at: 5 }); if (i > 4) Object.assign(q[1], { name: '阴天', at: 3, side: 1 }); o.chart.lines(q); }, done() { this.draw(24); } };
}
/** 图例：哪条线是晴天，哪条是阴天 */
const keys = () => h('div.keys.row', null, [[CLEAR, '晴天'], [CLOUDY, '阴天']].map(([c, t]) => h('div.key', { style: { '--c': c } }, h('i'), t)));
/** 切换画面里的天空 */
const skySeg = (on = 0, names = ['晴天', '阴天']) => segmented([[0, names[0]], [1, names[1]]], on, (x) => cur.sky(x));

export default {
  title: '大气的保温作用', question: '晴夜冷得快，阴天的夜晚冷得慢', flat: diagram,
  steps: [
    {
      title: '晴夜冷得快，\n阴天的夜晚冷得慢', text: '<p>云像一床被子。阴天时<b>大气逆辐射</b>强，地面散失的热量少。晴夜大气逆辐射弱，地面冷得快。</p>',
      enter() {
        cur = dayNight({ t: 6, main: false }); S.flat = null; const r = race(cur), p = cur.player(6, 18, 8, '播放这一夜', r.draw, () => r.done()), seg = skySeg(0, ['晴夜', '阴天的夜晚']);
        ctx.shell.controls(h('p.tip', null, '切换天空，比较紫色箭头的粗细。在曲线图上左右拖，可以改变时间。'), keys(), seg, p.el); p.play(0); return ctx.shell.on('reset', () => { seg.put(0); cur.sky(0); p.play(0); });
      },
    },
    {
      title: '调一调：\n云和温室气体', text: '',
      enter() {
        const { shell } = ctx; cur = dayNight({ t: 10 }); const a = readout('最高', '', { unit: '℃' }), b = readout('最低', '', { unit: '℃' }), d = readout('日较差', '', { unit: '℃' }), v = verdict();
        const put = (dur = 0) => { cur.calc(dur); const r = range(cur.T); a.set(num(r.max)); b.set(num(r.min)); d.set(num(r.diff)); v.say(cur.gas > 1.15 ? '温室气体多，大气吸收的地面辐射多，逆辐射强，气温升高。' : cur.gas < .85 ? '温室气体少，大气逆辐射弱，夜里更冷。' : cur.cloud > .6 ? '云多：白天不太热，夜里不太冷，气温日较差小。' : cur.cloud < .25 ? '云少：白天热，夜里冷，气温日较差大。' : '云量居中，日较差也居中。'); };
        const s1 = slider({ label: '云量', min: 0, max: 1, step: .01, value: 0, marks: [[0, '晴'], [.5, '多云'], [1, '阴']], format: (x) => `${Math.round(x * 100)}%`, onInput: (x) => { cur.cloud = x; put(); } });
        const s2 = slider({ label: '温室气体', min: .5, max: 1.5, step: .01, value: 1, color: C.air, ticks: [1], marks: [[.5, '较少'], [1, '现在'], [1.5, '较多']], format: (x) => (x > 1.02 ? '增多' : x < .98 ? '减少' : '现在'), onInput: (x) => { cur.gas = x; put(); } });
        const p = cur.player(0, 24, 10); shell.controls(v, h('div.grid.c3.trio', null, a, b, d), s1, s2, p.el); put(); p.play(0);
        return shell.on('reset', () => { cur.cloud = 0; cur.gas = 1; s1.set(0); s2.set(1); put(.4); p.play(0); });
      },
    },
    {
      title: '晴天日较差大，\n阴天日较差小', text: '<p>白天，云把一部分太阳辐射反射回去，地面得到的热量少，所以阴天不太热。</p><p>夜里，云又减少散热，所以阴天不太冷。</p>',
      enter() {
        cur = dayNight({ t: 0, main: false, cloud: 1 }); const r = race(cur), p = cur.player(0, 24, 9, '播放一昼夜', r.draw, () => r.done()), seg = skySeg(1), R = (n, v) => readout(n, num(range(v).diff), { unit: '℃' });
        ctx.shell.controls(keys(), grid(2, R('晴天日较差', r.a), R('阴天日较差', r.b)), seg, p.el); p.play(0); return ctx.shell.on('reset', () => { seg.put(1); cur.sky(1); p.play(0); });
      },
    },
    {
      title: '霜冻多在\n晴朗的夜晚', text: '<p>深秋的晴夜，大气逆辐射弱，地面迅速冷却，近地面气温降到 0 ℃ 以下，就容易出现霜冻。</p>',
      enter() {
        const { shell } = ctx; cur = dayNight({ t: 17.4, mean: 4.5, axis: COOL }); const a = readout('夜里最低气温', '', { unit: '℃' }), v = verdict(); let smoke = []; const { stage } = ctx;
        const SET = { clear: [0, 0, '晴夜：地面散热快，出现霜冻。'], cloud: [1, 0, '阴天的夜晚：大气逆辐射强，没有霜冻。'], smoke: [0, 1, '农民点燃柴草放烟雾，烟雾增强大气逆辐射，减少霜冻。'] };
        const go = (k) => { [cur.cloud, cur.smoke] = SET[k]; v.say(SET[k][2], k === 'clear' ? 'bad' : 'ok'); cur.calc(.6); a.set(num(range(cur.T).min)); smoke.forEach((m) => { m.visible = k === 'smoke'; }); p.play(0); }, p = cur.player(5, 18, 7, '播放这一夜');
        smoke = puffs(stage); const seg = segmented([['clear', '晴朗'], ['cloud', '阴天'], ['smoke', '放烟雾']], 'clear', go); shell.controls(a, v, seg, p.el); go('clear'); return shell.on('reset', () => { seg.put('clear'); go('clear'); });
      },
    },
    {
      title: '没有大气的月球，\n昼夜温差极大', text: '<p>月球和地球到太阳的距离差不多，但月球几乎没有大气。</p>',
      enter() {
        const { stage, shell } = ctx, w = world('moon', { space: 2 }); w.sunDir = [-.75, .5, .35]; view({ lat: 14, lon: -84, fit: 1.12, target: [0, .34, 0] }); note('示意图，未按真实比例；温度为月球赤道附近的大致数值');
        const sun = arrow({ pts: [[-1.2, 1.15, .3], [-.65, .04, .3]], w: .20, color: C.sun }), up = arrow({ pts: [[.02, .04, .3], [.02, 1.12, .3]], w: .18, color: C.ground }), tag = (t, x, y, c, s = true) => stage.label({ text: t, cls: 'tag r', color: c, textColor: C.dark, place: true, shown: s, at: (v) => v.set(x, y, .32) });
        const a = tag('太阳辐射不被削弱', -.80, .70, '#ffe9ad'), b = tag('热量直接散失，没有大气逆辐射', .14, .62, '#ffd2bf', false), cold = h('div.cold', null, '夜晚', h('b', null, MOON.cold)), hot = h('div.hot', null, '白天', h('b', null, MOON.hot)), v = verdict(); stage.overlay(h('div.moon-card', null, hot, cold)); let on = null; up.show(0, 0);
        const go = (n, dur = 2) => { if (n === on) return; on = S.night = n; reflat(); w.sun(.16, .12, !n); w.day(n ? 0 : 1, dur); a.show(!n); b.show(n); if (n) { sun.show(0, .6); up.grow(1.4); } else { up.show(0, .6); sun.grow(1.2); } cold.classList.toggle('off', !n); hot.classList.toggle('off', n); v.say(n ? '夜里，没有大气逆辐射，热量直接散失到宇宙空间，极冷。月球的一昼夜约有 29.5 个地球日，也使温差更大。' : '白天，没有大气削弱太阳辐射，极热。'); };
        const seg = segmented([[false, '白天'], [true, '夜晚']], false, (n) => { p.stop(); go(n); }), p = playback({ label: '播放一昼夜', sec: 9, draw: (t) => { const n = t > .42; seg.put(n); go(n); } }); shell.controls(v, seg, p.el); go(false, 0); p.play(0); return shell.on('reset', () => p.play(0));
      },
    },
  ],
};
/** 田里的烟雾：几团贴着地面的半透明雾 */
function puffs(stage) {
  const { THREE } = stage, out = []; for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.62, .24), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { s: { value: i } }, vertexShader: 'varying vec2 q; void main(){ q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'precision highp float; varying vec2 q; uniform float s; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); } void main(){ float a = smoothstep(1., .1, length(q) + (n(q * 2.5 + s * 7.) - .5) * .9); gl_FragColor = vec4(.78, .80, .84, a * .34); }' })); m.position.set(-1.25 + (i % 8) * .36, .15 + .05 * (i % 3), i < 8 ? .12 : -.28); m.visible = false; m.renderOrder = 7; stage.add(m); stage.own({ remove() { m.geometry.dispose(); m.material.dispose(); } }); const x0 = m.position.x; stage.tick((dt) => { m.position.x = x0 + .08 * Math.sin((m.userData.t = (m.userData.t || i) + dt * .4)); }); out.push(m); }
  return out;
}
