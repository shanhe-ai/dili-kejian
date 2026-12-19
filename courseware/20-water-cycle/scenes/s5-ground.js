import { h, button, slider, player, toggle } from '../../../shared/shell/ui.js';
import { svg, text, arrow, INK, SOFT, BLUE, RED } from '../../../shared/globe/diagram.js';
import { ctx, note, noView, tag, verdict, inset, lerp, C, SIGN } from '../common.js';
import { valley, valleyRig, VALLEY_VIEW, yRiver, yLake, BOX, RX, LX } from '../valley.js';
import { exchange, pass } from '../calc.js';
import { graph, days } from '../graph.js';

const F = BOX.z + .02;
function scene(o = {}) { const { stage } = ctx, v = valley(o); valleyRig(); stage.home(VALLEY_VIEW, 1); note(); return v; }
const tags = (v) => { tag('河流', () => [RX, yRiver(v.r) + .10, .5], { color: C.river }); tag('湖泊', () => [LX, yLake(v.r) + .08, .40], { color: C.lake }); tag('地下水面', [-.02, -.13, F], { color: '#dff3ff' }); };
const word = (r) => (r > .55 ? '洪水期' : r < -.55 ? '枯水期' : r > .06 ? '偏高' : r < -.06 ? '偏低' : '与地下水一样高');

function lab() {
  const { shell, stage } = ctx, v = scene({ r: 0 }), box = verdict(); tags(v);
  const put = (r) => { v.set(r); const e = exchange(r); v.show(e.ground, e.lake); box.set(e.ground > 0 ? '河水位高于地下水位和湖水位：<b>河水补给地下水和湖泊</b>，一部分洪水存了起来。' : e.ground < 0 ? '河水位低于地下水位和湖水位：<b>地下水和湖水补给河流</b>，河水才不会断。' : '水位一样高，几乎没有补给。'); };
  const s = slider({ label: '河流的水位', min: -1, max: 1, step: .05, value: 0, color: C.river, ticks: [0], format: word, ends: ['枯水期', '洪水期'], onInput: (r) => { stage.tween('lv', 0, () => {}); put(r); } });
  const go = (b, done) => { const a = v.r; stage.tween('lv', 3.2, (t) => { const r = lerp(a, b, t); s.set(r); put(r); }, { done }); }, demo = () => go(1, () => stage.tween('lv', 3, () => {}, { done: () => go(-1) }));
  shell.controls(box, s, h('div.grid.c2', null, button('到枯水期', () => go(-1)), button('到洪水期', () => go(1)))); put(0); demo(); return shell.on('reset', demo);
}
function lakeLab() { // 湖泊削减洪峰
  const { shell, stage } = ctx, v = valley({ r: -.6 }); valleyRig({ wide: 1.6 }); inset({ bottom: 10.8 + 43 }); stage.home({ ...VALLEY_VIEW, lat: 27, fit: 1.40, offY: 1.5 }, 1); note(SIGN, 'over'); const T = tag('湖泊', () => [LX, yLake(v.r) + .08, .40], { color: C.lake }); tag('河流', () => [RX, yRiver(v.r) + .10, .5], { color: C.river });
  const g = graph({ w: 1260, h: 420, x: days(30), yMax: 108, flow: '河流流量（示意）' }), box = verdict(); stage.overlay(h('div.low-panel', null, g)); let size = .5, P, t = 1, play = false;
  const draw = () => { const i = Math.min(240, Math.round(t * 240)), q = P.inn[i] / 100; v.set(-.85 + 1.85 * q); const out = P.out[i], d = P.inn[i] - out; v.m.u.uLake.value = yLake(0) - .05 + .10 * P.out[i] / 100 * (size > .02 ? 1 : 0); v.show(0, size < .03 || Math.abs(d) < 2 ? 0 : d > 0 ? 1 : -1); v.m.u.uLakeK.value = size > .02 ? 1 : 0; T.show(size > .02); g.set({ lines: [{ v: P.inn, c: RED, w: 6, name: '没有湖泊', at: [.36, -20, 'start'] }, ...(size > .02 ? [{ v: P.out, c: BLUE, w: 7, fill: '#7cc0ee', name: '有湖泊', at: [.62, -26, 'start'] }] : [])], cursor: t < 1 ? t : null }); };
  const put = (x) => { size = x; P = pass(x); box.set(x < .03 ? '没有湖泊，洪峰全部涌向下游。' : `洪峰降低了约 <b>${Math.round(P.cut * 100)}%</b>，推迟了约 <b>${P.late.toFixed(0)} 天</b>。洪水过后，湖水再慢慢流回河里。`); draw(); };
  const s = slider({ label: '湖泊的大小', min: 0, max: 1, step: .05, value: .5, color: C.lake, format: (x) => (x < .03 ? '没有' : x < .35 ? '小' : x < .7 ? '中等' : '大'), ends: ['没有', '大'], onInput: put });
  stage.tick((dt) => { if (!play) return; t += dt / 11; if (t >= 1) { t = 1; play = false; } draw(); });
  shell.controls(box, s, button('来一场洪水', () => { t = 0; play = true; }, { kind: 'primary', icon: 'play' }), h('p.tip', null, '水库是人工的湖泊，也能这样调节河水。')); const start = () => { t = 0; play = true; s.set(.5); put(.5); }; start(); return shell.on('reset', start);
}

/** 剖面图。r：河水位 −1—1；perch：地上河；still：不画箭头 */
export function section({ r = 1, perch = false, still = false, w = 600, h: H = 400, lake = false, title = '' }) {
  const yg = 218, yr = perch ? 112 - 6 * r : yg - 46 * r, cx = w * (lake ? .72 : .5), g0 = 150, bed = perch ? 138 : 292, half = 92, T = (x, y, t, o) => text(x, y, t, { size: 30, w: 600, ...o });
  const lx = w * .20, yl = yg - 18 * r, top = perch ? `M0 ${g0}H${cx - 190}L${cx - 120} 84H${cx - 96}L${cx - 62} ${bed}H${cx + 62}L${cx + 96} 84H${cx + 120}L${cx + 190} ${g0}H${w}` : `M0 ${g0}${lake ? `H${lx - 100}L${lx - 60} 296H${lx + 60}L${lx + 100} ${g0}` : ''}H${cx - half}L${cx - 44} ${bed}H${cx + 44}L${cx + half} ${g0}H${w}`;
  const edge = perch ? 62 + 34 * (bed - yr) / (bed - 84) : 44 + (half - 44) * (bed - yr) / (bed - g0), wl = `M${cx - edge} ${yr}L${cx - (perch ? 62 : 44)} ${bed}H${cx + (perch ? 62 : 44)}L${cx + edge} ${yr}Z`, e = lake ? 60 + 40 * (296 - yl) / (296 - g0) : 0;
  const y0 = perch ? bed + 20 : yr, k = perch ? 62 : edge, left = lake ? `M${cx - k} ${y0}C${cx - k - 50} ${yg} ${lx + e + 50} ${yg} ${lx + e} ${yl}` : `M${cx - k} ${y0}C${cx - k - 70} ${yg} ${cx - k - 110} ${yg} 0 ${yg}`, line = `${left}M${cx + k} ${y0}C${cx + k + 70} ${yg} ${cx + k + 110} ${yg} ${w} ${yg}${lake ? `M${lx - e} ${yl}L0 ${yg}` : ''}`;
  const dir = perch || r > 0 ? 1 : -1, ar = (x0, x1, y = yg + 62) => arrow(dir > 0 ? [[x0, y], [x1, y]] : [[x1, y], [x0, y]], { c: RED, w: 9, head: 28 });
  return `<rect width="${w}" height="${H}" fill="#f5f8fb"/><path d="${top}V${H - 40}H0Z" fill="#ead9b8"/>${`<path d="${line}" fill="none" stroke="#2f7fc0" stroke-width="5" stroke-dasharray="14 9"/>`}<path d="${wl}" fill="#8cc6ee"/>${lake ? `<path d="M${lx - e} ${yl}L${lx - 60} 296H${lx + 60}L${lx + e} ${yl}Z" fill="#8cc6ee"/>` : ''}<path d="M${cx - edge} ${yr}H${cx + edge}" stroke="#1f78c1" stroke-width="4"/><path d="${top}" fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M0 ${H - 40}H${w}V${H}H0Z" fill="#a08c70"/>`
    + T(cx, perch ? 50 : 116, '河流') + (lake ? T(lx, 116, '湖泊') : '') + T(w - 12, yg + 32, '地下水面', { anchor: 'end', size: 28, c: '#1b5d8c' }) + (title ? T(w / 2, 36, title, { size: 32, w: 700 }) : '') + (still ? '' : ar(cx + 70, cx + (lake ? 140 : 190), yg + 96) + ar(cx - 70, cx - (lake ? 150 : 190), yg + 96));
}
const flat = () => { const put = (o, x, y) => `<svg x="${x}" y="${y}" width="${o.w}" height="${o.h}" viewBox="0 0 ${o.w} ${o.h}">${section(o)}</svg>`; return svg(put({ r: 1, w: 1180, h: 390, lake: true, title: '洪水期：河水补给湖泊和地下水' }, 40, 20) + put({ r: -1, w: 1180, h: 390, lake: true, title: '枯水期：湖水和地下水补给河水' }, 40, 450) + text(1220, 880, SIGN, { size: 28, c: SOFT, anchor: 'end' })); };
/** 来回升降的河水位，拖动滑块就停下。word3：水位在正中时的读数，“平水期”只用在河水位和地下水位持平、没有补给的时候；地上河一直在补给，不用这个词 */
function sweep(v0, put, word3, label = '河流的水位') {
  const { stage } = ctx; let a = 0, on = true; const s = slider({ label, min: -1, max: 1, step: .05, value: v0, color: C.river, format: (r) => (r > .55 ? '洪水期' : r < -.55 ? '枯水期' : Math.abs(r) < .06 ? word3() : r > 0 ? '水位偏高' : '水位偏低'), ends: ['枯水期', '洪水期'], onInput: (r) => { on = false; b.put(false); a = Math.asin(Math.min(1, Math.max(-1, r))); put(r); } }), b = player('播放', true, (v) => { on = v; });
  stage.tick((dt) => { if (!on) return; a += dt * .6; const r = Math.sin(a); s.set(r); put(r); }); return { s, b, start() { a = 0; on = true; b.put(true); } };
}
function perched() { // 地上河
  const { shell } = ctx, v = scene({ perch: 1, lake: 0, r: 0 }), box = verdict('黄河下游有些河段，河床比两岸地面还高。河水位总比地下水位高，所以<b>一直是河水补给地下水</b>。'); tag('河流', [RX, .30, .5], { color: C.river }); tag('地下水面', [-.45, -.13, F], { color: '#dff3ff' }); v.show(1, 0, .8);
  const w = sweep(0, (r) => v.set(r), () => '水位中等'); shell.controls(box, w.s, w.b); return shell.on('reset', () => w.start());
}
function paper() { // 剖面图跟着水位变
  noView(); const { shell, stage } = ctx, board = stage.overlay(h('div.paper-board')), box = verdict(); let up = false, r = 0, key = '';
  const put = (x) => { r = x; const q = Math.abs(r) < .06 && !up ? 0 : r; board.innerHTML = svg(`<svg x="30" y="130" width="1200" height="640" viewBox="0 0 750 400">${section({ r: q, perch: up, w: 750, h: 400, lake: !up, still: !q && !up })}</svg>` + text(1230, 872, SIGN, { size: 28, c: SOFT, anchor: 'end' }), up ? '地上河' : q > 0 ? '河水位高于地下水位' : q < 0 ? '河水位低于地下水位' : '河水位和地下水位一样高'); const k = up ? 'up' : Math.sign(q); if (k !== key) { key = k; box.set(up ? '河床高出地面，<b>只有河水补给地下水</b>。' : q > 0 ? '河水位高，<b>河水补给湖泊和地下水</b>。' : q < 0 ? '地下水位和湖水位高，<b>湖水和地下水补给河水</b>。' : '水位一样高，几乎没有补给。'); } };
  const w = sweep(0, put, () => (up ? '水位中等' : '平水期')), t = toggle('换成地上河', false, (v) => { up = v; w.s.set(r); put(r); }); shell.controls(box, w.s, h('div.grid.c2', null, t, w.b)); put(0); return shell.on('reset', () => { t.put(false); up = false; w.start(); });
}
export default {
  title: '河流、湖泊和地下水', card: '河流、湖泊<br>和地下水', question: '洪水期河水补给地下水，枯水期地下水补给河水。', flat,
  steps: [
    { title: '洪水期和枯水期，\n补给方向相反', text: '', enter: lab },
    { title: '湖泊削减洪峰，\n推迟洪峰', text: '', enter: lakeLab },
    { title: '地上河一直\n补给地下水', text: '', enter: perched },
    { title: '剖面图：水从高处\n流向低处', text: '', enter: paper },
  ],
};
