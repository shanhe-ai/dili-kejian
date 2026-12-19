import { h, button, slider, segmented, toggle, grid } from '../../../shared/shell/ui.js';
import { ctx, C, P, note, verdict, reflat, playback } from '../common.js';
import { world, view } from '../world.js';
import { ring, loop, sheets } from '../flow.js';
import { PAIR, anomaly, pressure } from '../calc.js';
import { svg, text, map, groundSvg, sheetLines, cell, hl, sign } from '../flat.js';

const { xa, xb, high } = PAIR, LO = .10, HI = .93, HOT = [30, 10];
const S = { heat: [1, -1], on: [0, 0, 0, 0], amt: 0, sheets: false, hl: 0, temp: true };
const path = (h) => (h[0] >= 0 ? loop({ hot: xa, cold: xb, lo: LO, hi: HI }) : loop({ hot: xb, cold: xa, lo: LO, hi: HI }));

/** 甲、乙两地和它们上空的空气 */
function lab({ t = HOT, on = [0, 0, 0, 0], amt = 0, sheet = false, hi = 0, temp = true } = {}) {
  const { stage } = ctx, w = world('pair'), heat = anomaly(...t); w.sun(.5, -.3, false); view({ lat: 10, lon: -81 }); note(); w.heat(...(temp ? heat : [0, 0]));
  const r = ring({ path: path(heat), on }), sh = sheets().heat(heat); if (sheet) sh.show(1, 0); sh.bend(amt, 0); Object.assign(S, { heat, on: [...on], amt, sheets: sheet, hl: hi, temp });
  const A = (x, y, o) => stage.label({ place: true, ...o, at: (v) => v.set(x, y, .56) }), big = (x, n) => A(x, -.12, { text: n, cls: 'big' }), a = big(xa, '甲'), b = big(xb, '乙');
  const name = () => { const q = S.heat[0], T = S.temp && Math.abs(q) > .04; a.set(T ? (q > 0 ? '甲：热' : '甲：冷') : '甲').color_(T ? (q > 0 ? C.hot : C.cold) : '#0b1529', T ? C.dark : '#fff'); b.set(T ? (q > 0 ? '乙：冷' : '乙：热') : '乙').color_(T ? (q > 0 ? C.cold : C.hot) : '#0b1529', T ? C.dark : '#fff'); };
  const PL = [[xa, .02, 0], [xb, .02, 0], [xa, high + .02, 1], [xb, high + .02, 1]].map(([x, y, up]) => ({ x, up, L: stage.label({ text: '', cls: 'tag', place: true, shown: false, at: (v) => v.set(x + (x < 0 ? -.40 : .40), y + (up ? .13 : .06), .5) }) }));
  const press = () => PL.forEach(({ x, up, L }) => { const hot = (x < 0 ? 1 : -1) * S.heat[0], hiP = up ? hot > 0 : hot < 0, show = S.hl > 0 && Math.abs(hot) > .04; L.show(show); if (show) L.set(hiP ? '高气压' : '低气压').color_(hiP ? C.high : C.low, C.dark); });
  const o = { w, r, sh, PL };
  o.part = (i, v = 1, d = .9, delay = 0) => { r.part(i, v, d, delay); S.on[i] = v; reflat(); return o; };
  o.press = (v) => { S.hl = v; press(); reflat(); return o; };
  o.sheets = (v) => { S.sheets = v; sh.show(v ? 1 : 0); reflat(); return o; }; o.bend = (v, d) => { S.amt = v; sh.bend(v, d); reflat(); return o; };
  o.temps = (ta, tb) => { const was = S.heat[0] >= 0, q = anomaly(ta, tb); S.heat = q; w.heat(...(S.temp ? q : [0, 0])); sh.heat(q); if (was !== q[0] >= 0) r.set(path(q)); r.u.uFade.value = Math.min(1, Math.abs(q[0]) * 5); r.speed(.35 + 1.1 * Math.abs(q[0])); name(); press(); reflat(); return o; };
  o.reveal = (v) => { S.temp = v; w.heat(...(v ? S.heat : [0, 0])); name(); reflat(); };
  o.wait = (s, f) => stage.tween(null, s, () => {}, { done: f }); name(); press(); return o;
}

function diagram() {
  const M = map(385, 742, 600), q = S.heat[0], flow = Math.abs(q) > .04, hot = q >= 0 ? xa : xb, cold = -hot, T = S.temp && flow; let s = groundSvg('pair', M);
  if (T) s += [[hot, '#f2a58f'], [cold, '#a5cdec']].map(([x, c]) => `<rect x="${M.X(x) - 130}" y="${M.Y(0) + 2}" width="260" height="32" fill="${c}"/>`).join('');
  if (S.sheets) s += sheetLines(S.heat, S.amt, M);
  if (flow) s += cell({ hot, cold, lo: LO, hi: HI }, M, S.on.map((v) => v > .5));
  if (S.hl && flow) for (const x of [xa, xb]) { const w = x === hot, e = x < 0 ? -1 : 1; s += hl(M.X(x) + e * 92, M.Y(.055), !w) + hl(M.X(x) + e * 92, M.Y(high), w); }
  for (const [x, n] of [[xa, '甲'], [xb, '乙']]) s += text(M.X(x), 812, n + (T ? (x === hot ? '（热）' : '（冷）') : ''), { size: 36, w: 700, c: T ? (x === hot ? P.hot : P.cold) : P.ink });
  s += text(630, 64, S.sheets ? '虚线是等压面，数字是气压（百帕）' : '热力环流示意图', { size: 34, w: 700 }); return svg(s + sign(880));
}
const pTable = () => { const c = (k) => [h('b', null, ''), h('b', null, '')], a = c(), b = c(), el = h('div.press', null, h('span', null, '气压/百帕'), h('span', { style: { textAlign: 'right' } }, '甲'), h('span', { style: { textAlign: 'right' } }, '乙'), h('span', null, '高空'), ...a, h('span', null, '近地面'), ...b); el.put = (q) => { [[a, high], [b, 0]].forEach(([r, y]) => { const v = [xa, xb].map((x) => Math.round(pressure(x, y, q))); r.forEach((e, i) => { e.textContent = v[i]; e.className = v[0] === v[1] ? '' : v[i] > v[1 - i] ? 'hi' : 'lo'; }); }); }; el.put(S.heat); return el; };
const replay = (f) => button('再放一遍', f, { kind: 'primary', icon: 'play' });

let cur;
export default {
  title: '热力环流的形成', question: '地面一处热、一处冷，空气就连成一圈流动', flat: diagram,
  steps: [
    {
      title: '热力环流：\n冷热不均引起的环流', text: '<p>地面冷热不均，引起空气的环流，叫<b>热力环流</b>。它是大气运动最简单的形式。</p><p>后面几步看它怎样一步步形成。</p>',
      enter() { cur = lab(); const go = () => { cur.r.u.uK.value.set(0, 0, 0, 0); [0, 2, 1, 3].forEach((i, n) => cur.part(i, 1, 1, .3 + n * 1.1)); }; go(); ctx.shell.controls(replay(go)); },
    },
    {
      title: '第一步：\n热的上升，冷的下沉', text: '<p>甲地空气受热，膨胀<b>上升</b>。</p><p>乙地空气冷却，收缩<b>下沉</b>。</p>',
      enter() { cur = lab(); const go = () => { cur.r.u.uK.value.set(0, 0, 0, 0); cur.part(0, 1, 1.4, .2); cur.part(2, 1, 1.4, 1.6); }; go(); ctx.shell.controls(replay(go)); },
    },
    {
      title: '第二步：\n高低气压出现了', text: '<p>甲地：空气上升，近地面空气减少，形成<b>低气压</b>；高空空气聚积，形成<b>高气压</b>。</p><p>乙地正好相反。</p><p>比较气压高低，要在<b>同一高度</b>上比。</p>',
      enter() { cur = lab({ on: [1, 0, 1, 0] }); cur.wait(1.2, () => cur.press(1)); },
    },
    {
      title: '第三步：\n从高压流向低压', text: '<p>高空，空气从甲地上空流向乙地上空。</p><p>近地面，空气从乙地流回甲地。</p><p>一圈<b>热力环流</b>就连成了。</p>',
      enter() { cur = lab({ on: [1, 0, 1, 0], hi: 1 }); const go = () => { cur.part(1, 0, 0); cur.part(3, 0, 0); cur.part(1, 1, 1.2, .5); cur.part(3, 1, 1.2, 2); }; go(); ctx.shell.controls(replay(go)); },
    },
    {
      title: '等压面的弯曲：\n高压上凸，低压下凹', text: '<p>同一个<b>等压面</b>上气压处处相等。越往高处，气压越低。</p><p>甲地受热：近地面气压变低，等压面下凹；高空气压变高，等压面上凸。乙地相反。</p>',
      enter() {
        cur = lab({ sheet: true, temp: false }); const s = slider({ label: '冷热差别', min: 0, max: 1, step: .01, value: 0, marks: [[.08, '没有'], [1, '明显']], format: (x) => (x < .05 ? '没有' : x < .6 ? '较小' : '明显'), onInput: (x) => { p.stop(); put(x); } }), put = (x) => { cur.bend(x, 0); const warm = x >= .05; if (warm !== S.temp) cur.reveal(warm); cur.w.heat(S.heat[0] * x, S.heat[1] * x); const on = x > .5 ? 1 : 0; if (on !== S.hl) cur.press(on); };
        const p = playback({ label: '播放', sec: 4, draw: (t) => { s.set(t); put(t); } }); ctx.shell.controls(s, p.el); p.play(0); return ctx.shell.on('reset', () => p.play(0));
      },
    },
    {
      title: '调一调：\n改变两地的冷热', text: '',
      enter() {
        const { shell } = ctx; cur = lab({ on: [1, 1, 1, 1], sheet: true, amt: 1, hi: 1 }); let ta = 30, tb = 10; const t = pTable(), v = verdict(), f = (x) => `${x} ℃`;
        const put = () => { cur.temps(ta, tb); t.put(S.heat); const d = Math.abs(ta - tb); v.say(d < 1 ? '冷热相同：等压面是平的，没有环流。' : `温差 ${d} ℃：近地面的风从${ta > tb ? '乙地吹向甲地' : '甲地吹向乙地'}。${d > 12 ? '温差大，环流强。' : d < 7 ? '温差小，环流弱。' : ''}`); };
        const mk = (n, c, val, on) => slider({ label: n, min: 5, max: 35, step: 1, value: val, color: c, format: f, onInput: on }), s1 = mk('甲地气温', C.hot, ta, (x) => { ta = x; put(); }), s2 = mk('乙地气温', C.cold, tb, (x) => { tb = x; put(); });
        shell.controls(v, t, s1, s2, grid(2, toggle('等压面', true, (x) => cur.sheets(x)), toggle('高低压', true, (x) => cur.press(x ? 1 : 0)))); put();
        return shell.on('reset', () => { ta = 30; tb = 10; s1.set(30); s2.set(10); put(); });
      },
    },
    {
      title: '读图方法：\n从等压面看冷热', text: '',
      enter() {
        cur = lab({ sheet: true, amt: 1, temp: false }); let hot = '乙', k = 1; const v = verdict(), names = ['一 看弯曲', '二 定气压', '三 定冷热', '四 定风向'], B = names.map((n, i) => button(n, () => { p.stop(); put(i + 1); }));
        const SAY = () => { const c = hot === '乙' ? '甲' : '乙'; return [`近地面，${hot}地的等压面向下凹，${c}地向上凸。高空正好相反。`, `同一高度比较：向上凸的地方气压高，向下凹的地方气压低。近地面${hot}地气压低。`, `近地面气压低，说明${hot}地受热，空气上升；${c}地较冷，空气下沉。`, `近地面的风由高压吹向低压，从${c}地吹向${hot}地。高空的风相反。`][k - 1]; };
        const put = (n, force) => { if (n === k && !force) return; k = n; cur.press(k > 1 ? 1 : 0); cur.reveal(k > 2); [0, 1, 2, 3].forEach((i) => cur.part(i, k > 3 ? 1 : 0, .5)); B.forEach((b, i) => b.classList.toggle('on', i === k - 1)); v.say(SAY()); };
        const pic = (x) => { hot = x; cur.temps(...(x === '乙' ? [12, 28] : [28, 12])); cur.r.speed(1); cur.r.u.uFade.value = 1; }, seg = segmented([['乙', '图一'], ['甲', '图二']], hot, (x) => { pic(x); p.play(0); }), p = playback({ label: '一步一步播放', sec: 14, draw: (t) => put(Math.min(4, 1 + Math.floor(t * 4))) });
        ctx.shell.controls(v, seg, grid(2, B), p.el); pic(hot); put(1, true); p.play(0); return ctx.shell.on('reset', () => { seg.put('乙'); pic('乙'); p.play(0); });
      },
    },
  ],
};
